import { Router } from 'express'
import { fileURLToPath } from 'node:url'
import swagger from 'swagger-ui-dist'
import { openapi } from './openapi.js'

export const documentation = Router()
const root = fileURLToPath(new URL('.', import.meta.url))
const dist = swagger.getAbsoluteFSPath()
const count = Object.values(openapi.paths).reduce((n, methods) => n + Object.keys(methods).length, 0)
const spec = JSON.stringify(openapi, null, 2)

documentation.get(['/', '/api'], (_req, res) => {
  res.status(200).type('html').send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>TumaFresh Backend</title>
  <link rel="icon" href="/api/docs/mark.svg" type="image/svg+xml">
  <style>
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0f172a; color: #f8fafc; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; padding: 24px; }
    main { max-width: 720px; width: 100%; background: #1e293b; border: 1px solid #334155; border-radius: 12px; padding: 28px; box-shadow: 0 20px 50px rgba(0,0,0,0.35); }
    pre { margin: 0 0 20px; font-size: clamp(14px, 2.2vw, 18px); color: #4ade80; white-space: pre-wrap; font-weight: 700; }
    .links { display: flex; flex-wrap: wrap; gap: 12px; font-family: system-ui, -apple-system, sans-serif; }
    a { color: #e2e8f0; background: #0f172a; border: 1px solid #334155; padding: 10px 14px; border-radius: 8px; text-decoration: none; font-size: 14px; font-weight: 600; }
    a:hover { border-color: #4ade80; color: #4ade80; }
  </style>
</head>
<body>
  <main>
    <pre>======== TUMAFRESH BACKEND IS RUNNING   100%    =====</pre>
    <div class="links">
      <a href="/api-docs">Swagger UI</a>
      <a href="/api/health">Health Check</a>
      <a href="/api/openapi.json">OpenAPI JSON</a>
      <a href="https://tumafresh.vercel.app/" target="_blank" rel="noopener">Open Storefront</a>
    </div>
  </main>
</body>
</html>`)
})
documentation.get(['/api/openapi.json', '/openapi.json'], (_req, res) =>
  res.type('application/json').send(spec),
)
for (const file of ['swagger-ui.css', 'swagger-ui-bundle.js']) {
  documentation.get('/api/docs/' + file, (_req, res) => res.sendFile(file, { root: dist, maxAge: '1d' }))
}
for (const file of ['mark.svg', 'theme.css', 'start.js']) {
  documentation.get('/api/docs/' + file, (_req, res) => res.sendFile(file, { root }))
}
documentation.get(['/api-docs', '/api/docs'], (_req, res) => {
  res.type('html').send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>TumaFresh API · Swagger UI</title>
  <link rel="icon" href="/api/docs/mark.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/api/docs/swagger-ui.css">
  <link rel="stylesheet" href="/api/docs/theme.css">
  <script defer src="/api/docs/swagger-ui-bundle.js"></script>
  <script defer src="/api/docs/start.js"></script>
</head>
<body>
  <header class="mast">
    <div>
      <a href="/api/docs" class="brand"><img src="/api/docs/mark.svg" alt="" width="32" height="34">Tuma<span>Fresh</span></a>
      <span class="eyeline">API reference</span>
      <nav aria-label="API resources">
        <a href="/api/health" target="_blank" rel="noopener">Health check</a>
        <a href="/api/openapi.json" download="tumafresh.openapi.json">OpenAPI JSON <span aria-hidden="true">↓</span></a>
      </nav>
    </div>
  </header>
  <main>
    <div class="context">Swagger UI <span>·</span> ${count} operations <span>·</span> ${openapi.tags.length} groups</div>
    <div id="swagger-ui"><p role="status">Loading the API reference…</p></div>
    <noscript>Enable JavaScript to try the operations or download the OpenAPI JSON above.</noscript>
  </main>
</body>
</html>`)
})
