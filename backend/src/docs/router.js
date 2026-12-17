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
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0f172a; color: #f8fafc; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; padding: 24px; }
    main { max-width: 720px; width: 100%; background: #1e293b; border: 1px solid #334155; border-radius: 14px; padding: 28px; box-shadow: 0 20px 50px rgba(0,0,0,0.4); }
    .status-row { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; }
    .spinner { width: 18px; height: 18px; border-radius: 50%; border: 2.5px solid #334155; border-top-color: #4ade80; animation: spin 0.9s linear infinite; flex-shrink: 0; }
    .spinner.ready { border-color: #4ade80; background: #4ade80; box-shadow: 0 0 12px rgba(74, 222, 128, 0.75); animation: pulse 1.8s ease-in-out infinite; }
    .state-label { font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: #94a3b8; }
    pre { margin: 0 0 16px; font-size: clamp(13px, 2.2vw, 18px); color: #4ade80; white-space: pre-wrap; font-weight: 700; text-shadow: 0 0 14px rgba(74, 222, 128, 0.25); }
    .bar-track { width: 100%; height: 8px; border-radius: 999px; background: #0f172a; border: 1px solid #334155; overflow: hidden; margin-bottom: 22px; }
    .bar-fill { width: 100%; height: 100%; border-radius: 999px; background: linear-gradient(90deg, #16a34a, #4ade80, #86efac, #4ade80); background-size: 200% 100%; transform-origin: left center; animation: loadBar 1.2s cubic-bezier(0.22, 1, 0.36, 1) forwards, shimmer 2s linear infinite; }
    .links { display: flex; flex-wrap: wrap; gap: 12px; font-family: system-ui, -apple-system, sans-serif; }
    a { color: #e2e8f0; background: #0f172a; border: 1px solid #334155; padding: 10px 14px; border-radius: 8px; text-decoration: none; font-size: 14px; font-weight: 600; transition: border-color 0.2s, color 0.2s, transform 0.2s; }
    a:hover { border-color: #4ade80; color: #4ade80; transform: translateY(-1px); }
    @keyframes spin { to { transform: rotate(360deg); } }
    @keyframes pulse { 0%, 100% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.15); opacity: 0.72; } }
    @keyframes loadBar { from { transform: scaleX(0.05); } to { transform: scaleX(1); } }
    @keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
  </style>
</head>
<body>
  <main>
    <div class="status-row">
      <span id="dot" class="spinner" aria-hidden="true"></span>
      <span id="label" class="state-label">Initializing server status…</span>
    </div>
    <pre id="banner">======== TUMAFRESH BACKEND IS RUNNING   100%    =====</pre>
    <div class="bar-track" aria-hidden="true"><div class="bar-fill"></div></div>
    <div class="links">
      <a href="/api-docs">Swagger UI</a>
      <a href="/api/health">Health Check</a>
      <a href="/api/openapi.json">OpenAPI JSON</a>
      <a href="https://tumafresh.vercel.app/" target="_blank" rel="noopener">Open Storefront</a>
    </div>
  </main>
  <script>
    (function () {
      var banner = document.getElementById('banner');
      var dot = document.getElementById('dot');
      var label = document.getElementById('label');
      var frames = ['|', '/', '-', '\\\\'];
      var pct = 0;
      var step = 0;
      var timer = setInterval(function () {
        pct = Math.min(100, pct + 5);
        var pad = pct < 10 ? '  ' + pct : pct < 100 ? ' ' + pct : String(pct);
        var eq = '='.repeat(Math.max(1, Math.round((pct / 100) * 8)));
        banner.textContent = eq + ' TUMAFRESH BACKEND IS RUNNING  ' + pad + '% ' + frames[step % 4] + '  ' + eq.slice(0, 5);
        step++;
        if (pct >= 100) {
          clearInterval(timer);
          banner.textContent = '======== TUMAFRESH BACKEND IS RUNNING   100%    =====';
          dot.classList.add('ready');
          label.textContent = 'Live & ready · TumaFresh API';
        }
      }, 45);
    })();
  </script>
</body>
</html>`)
})
documentation.get(['/api/openapi.json', '/openapi.json'], (_req, res) =>
  res.type('application/json').send(spec),
)
for (const file of ['swagger-ui.css', 'swagger-ui-bundle.js']) {
  documentation.get('/api/docs/' + file, (_req, res) => res.sendFile(file, { root: dist, maxAge: '1d' }))
}
for (const file of ['mark.svg', 'theme.css', 'start.js', 'feedback.js', 'editor.js']) {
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
  <script type="module" src="/api/docs/start.js"></script>
</head>
<body>
  <header class="mast">
    <div>
      <a href="/api/docs" class="brand"><img src="/api/docs/mark.svg" alt="" width="32" height="34">Tuma<span>Fresh</span></a>
      <span class="eyeline">API reference</span>
      <nav aria-label="API resources">
        <a href="/api/health" target="_blank" rel="noopener">Health check</a>
        <button id="bearer" type="button" aria-haspopup="dialog" disabled>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <rect x="4" y="10" width="16" height="12" rx="3"/>
            <path d="M7 10V7a5 5 0 0 1 10 0v3M12 14v4"/>
          </svg>
          <span aria-live="polite">Bearer auth</span>
        </button>
        <a href="/api/openapi.json" download="tumafresh.openapi.json" aria-label="Download OpenAPI JSON"><span>OpenAPI </span>JSON <span aria-hidden="true">↓</span></a>
      </nav>
    </div>
  </header>
  <div id="notifications"></div>
  <template id="notification">
    <div class="notice">
      <div>
        <strong></strong>
        <p></p>
        <small></small>
      </div>
      <button type="button" aria-label="Dismiss notification">×</button>
    </div>
  </template>
  <main>
    <div class="context">Swagger UI <span>·</span> ${count} operations <span>·</span> ${openapi.tags.length} groups</div>
    <div id="swagger-ui"><p role="status">Loading the API reference…</p></div>
    <noscript>Enable JavaScript to try the operations or download the OpenAPI JSON above.</noscript>
  </main>
</body>
</html>`)
})
