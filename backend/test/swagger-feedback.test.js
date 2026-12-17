import test from 'node:test'
import assert from 'node:assert/strict'
import { openapi } from '../src/docs/openapi.js'
import { feedbackPlugin } from '../src/docs/feedback.js'

function swagger() {
  const tokens = new Map()
  const notices = []
  // Swagger exposes the OpenAPI document through Immutable.js selectors.
  const spec = {
    getIn([, path, method]) {
      const op = openapi.paths[path][method]
      return { get: (key) => op[key], getIn: (keys) => keys.reduce((value, key) => value?.[key], op) }
    },
  }
  const system = {
    specSelectors: { specJson: () => spec, validateBeforeExecute: () => false },
    preauthorizeApiKey: (name, token) => tokens.set(name, token),
    authActions: { logout: (names) => names.forEach((name) => tokens.delete(name)) },
  }
  const { statePlugins } = feedbackPlugin((notice) => notices.push(notice))()
  const respond = statePlugins.spec.wrapActions.setResponse((path, method, response) => response, system)
  return { tokens, notices, respond, statePlugins, system }
}

test('all operations show a specific success message without changing the Swagger response', () => {
  const { respond, notices } = swagger()
  for (const [path, methods] of Object.entries(openapi.paths)) {
    for (const [method, operation] of Object.entries(methods)) {
      const code = Object.keys(operation.responses).find((key) => key.startsWith('2'))
      const status = Number(code)
      const response = { status, body: { token: 'test-token' } }
      assert.equal(respond(path, method, response), response)
      const notice = notices.pop()
      assert.equal(notice.success, true)
      assert.equal(notice.status, status)
      assert.equal(notice.path, path)
      assert.equal(notice.method, method)
      assert.ok(notice.message)
      assert.doesNotMatch(notice.message, /Request completed|test-token/)
    }
  }
})

test('only successful sign-in and registration set Bearer auth, and sign-out clears it', () => {
  const { respond, tokens, notices } = swagger()
  assert.deepEqual(openapi.paths['/api/auth/signin'].post.security, [])
  assert.ok(openapi.paths['/api/users'].get.security.some((entry) => entry.bearerAuth))
  respond('/api/auth/signup', 'post', { status: 201, body: { token: 'first' } })
  assert.equal(tokens.get('bearerAuth'), 'first')
  respond('/api/auth/signin', 'post', { status: 200, body: { token: 'second' } })
  assert.equal(tokens.get('bearerAuth'), 'second')
  respond('/api/auth/me', 'get', { status: 200, body: { token: 'ignored' } })
  respond('/api/auth/signin', 'post', {
    status: 401,
    body: { message: 'Invalid username or password.' },
  })
  respond('/api/auth/password', 'patch', {
    status: 401,
    body: { message: 'Current password is incorrect.' },
  })
  assert.equal(tokens.get('bearerAuth'), 'second')
  respond('/api/auth/signout', 'post', { status: 200, body: { ok: true } })
  assert.equal(tokens.size, 0)
  respond('/api/auth/signin', 'post', { status: 200, body: {} })
  assert.equal(notices.at(-1).success, false)
  assert.equal(tokens.size, 0)
})

test('Swagger shows validation, HTTP and connection failures and clears an invalid token', () => {
  const { respond, notices, tokens, statePlugins, system } = swagger()
  const validate = statePlugins.spec.wrapActions.validateParams(() => {}, system)
  validate(['/api/products/{id}', 'get'])
  assert.match(notices.pop().message, /parameters/)
  const missing = statePlugins.oas3.wrapActions.setRequestBodyValidateError(() => {})
  missing({
    path: '/api/auth/signin',
    method: 'post',
    validationErrors: { missingRequiredKeys: ['username'] },
  })
  assert.match(notices.pop().message, /username/)
  for (const status of [400, 401, 403, 404, 409, 413, 500]) {
    const response = { status, body: { message: 'API error' } }
    respond('/api/users', 'get', { error: true, err: { response } })
    assert.deepEqual(notices.pop(), {
      path: '/api/users',
      method: 'get',
      status,
      success: false,
      message: 'API error',
    })
  }
  respond('/api/users', 'get', { error: true, err: new TypeError('Failed to fetch') })
  assert.match(notices.pop().message, /connection/)
  tokens.set('bearerAuth', 'expired')
  respond('/api/users', 'get', {
    status: 401,
    headers: { 'www-authenticate': 'Bearer error="invalid_token"' },
  })
  assert.match(notices.pop().message, /Sign in again/)
  assert.equal(tokens.size, 0)
})
