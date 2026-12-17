import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import Parser from '@apidevtools/swagger-parser'
import Ajv from 'ajv-draft-04'
import addFormats from 'ajv-formats'
import { app, mounts } from '../src/app.js'
import { openapi } from '../src/docs/openapi.js'
import { editors, editValues } from '../src/docs/editor.js'

const operations = Object.entries(openapi.paths).flatMap(([url, methods]) =>
  Object.entries(methods).map(([method, op]) => ({ url, method, op })),
)

test('every Express operation has exactly one OpenAPI operation and the spec is valid', async () => {
  const routes = []
  function collect(prefix, stack) {
    for (const { route } of stack) {
      if (!route) continue
      const path = (prefix + route.path).replace(/\/$/, '').replace(/:([a-zA-Z]+)/g, '{$1}')
      for (const method of Object.keys(route.methods)) routes.push(method + ' ' + path)
    }
  }
  collect('', app.router.stack)
  for (const [prefix, router] of mounts) collect(prefix, router.stack)
  assert.deepEqual(operations.map(({ method, url }) => method + ' ' + url).sort(), routes.sort())
  assert.equal(new Set(operations.map(({ op }) => op.operationId)).size, routes.length)
  await Parser.validate(structuredClone(openapi))
})

test('all request and response examples conform to the published schemas', async () => {
  const spec = await Parser.dereference(structuredClone(openapi))
  const ajv = new Ajv({
    strict: false,
    allErrors: true,
    formats: { binary: true, password: true, int64: true },
  })
  addFormats(ajv)
  for (const { url, method } of operations) {
    const op = spec.paths[url][method]
    assert.ok(op.description && op.summary && op.security && op.tags.length)
    const bodies = [op.requestBody, ...Object.values(op.responses)].filter(Boolean)
    for (const body of bodies)
      for (const [mime, media] of Object.entries(body.content)) {
        if (mime.startsWith('image/')) {
          assert.equal(media.schema.format, 'binary')
          continue
        }
        const cases = media.examples
          ? Object.values(media.examples).map((e) => e.value)
          : [media.example]
        assert.ok(cases.length > 0)
        const validate = ajv.compile(media.schema)
        for (const value of cases) {
          assert.notEqual(value, undefined, op.operationId)
          assert.ok(validate(value), op.operationId + ' ' + ajv.errorsText(validate.errors))
        }
      }
  }
})

test('ID editors load the right single-record route and produce valid editable requests', async () => {
  const spec = await Parser.dereference(structuredClone(openapi))
  const ajv = new Ajv({ strict: false, formats: { password: true } })
  addFormats(ajv)
  for (const [id, editor] of Object.entries(editors)) {
    const { url, method } = operations.find(({ op }) => op.operationId === id)
    const lookup = spec.paths[editor.read || url].get
    const row = lookup.responses[200].content['application/json'].example[editor.resource]
    assert.ok(row.id)
    const input = spec.paths[url][method].requestBody.content['application/json'].schema
    assert.deepEqual(input, spec.components.schemas[editor.schema])
    const values = editValues(row, input.properties)
    const validate = ajv.compile(input)
    assert.ok(validate(values), id + ' ' + ajv.errorsText(validate.errors))
    assert.ok(!('id' in values) && !('createdAt' in values))
    if (id === 'updateUser') {
      for (const key of [
        'username',
        'name',
        'firstName',
        'lastName',
        'role',
        'email',
        'country',
        'phone',
        'emergencyName',
        'relationship',
        'emergencyPhone',
      ]) {
        assert.equal(values[key], row[key], key)
      }
      assert.equal(values.password, '')
      assert.equal(values.removePhoto, false)
      assert.ok(!('adminRoleId' in values) && !('addresses' in values))
    }
    if (id === 'updateProduct') {
      assert.equal(values.expectedStock, row.stock)
      assert.equal(values.seasonal, false)
      assert.deepEqual(values.images, row.images)
    }
    if (id === 'updateSupplier') {
      assert.equal(values.phone, row.phone)
      assert.ok(lookup.security.some((entry) => entry.bearerAuth))
    }
  }
})

test('docs, session state, validation and anonymous access checks work without a database', async (t) => {
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const base = 'http://127.0.0.1:' + server.address().port
  const docs = await fetch(base + '/api-docs')
  assert.match(await docs.text(), /swagger-ui-bundle.js/)
  for (const asset of ['start.js', 'feedback.js', 'editor.js']) {
    const script = await fetch(base + '/api/docs/' + asset)
    assert.equal(script.status, 200)
    assert.match(script.headers.get('content-type'), /javascript/)
  }
  assert.deepEqual(
    await (await fetch(base + '/api/openapi.json')).json(),
    JSON.parse(JSON.stringify(openapi)),
  )
  assert.deepEqual(await (await fetch(base + '/api/auth/me')).json(), { user: null })
  const expired = await fetch(base + '/api/auth/me', { headers: { Authorization: 'Bearer invalid' } })
  assert.equal(expired.status, 401)
  assert.equal(expired.headers.get('www-authenticate'), 'Bearer error="invalid_token"')
  assert.equal((await fetch(base + '/api/missing-endpoint')).status, 404)
  for (const { url, method, op } of operations) {
    const required =
      op.security.length && !op.security.some((key) => !Object.keys(key).length || key.checkoutCookie)
    if (!required) continue
    const response = await fetch(base + url.replace('{id}', 'example'), { method: method.toUpperCase() })
    assert.equal(response.status, 401, op.operationId)
    assert.equal(response.headers.get('www-authenticate'), 'Bearer', op.operationId)
    assert.ok((await response.json()).message)
  }
  for (const path of [
    '/auth/signin',
    '/auth/signup',
    '/orders',
    '/orders/test/payment',
    '/orders/test/delivery',
  ]) {
    const response = await fetch(base + '/api' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    })
    assert.equal(response.status, 400, path)
    assert.ok((await response.json()).message)
  }
})
