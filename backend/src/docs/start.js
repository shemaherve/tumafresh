import { feedbackPlugin } from './feedback.js'
import { editorPlugin } from './editor.js'

const notifications = document.querySelector('#notifications')
const template = document.querySelector('#notification')
const bearer = document.querySelector('#bearer')

function notify({ success, message, path, method, status }) {
  const operation = method.toUpperCase() + ' ' + path
  // Repeated execution (and Swagger's repeated validation) replaces the previous result.
  for (const item of [...notifications.children]) {
    if (item.dataset.operation === operation) item.remove()
  }
  const notice = template.content.firstElementChild.cloneNode(true)
  notice.dataset.operation = operation
  notice.setAttribute('role', success ? 'status' : 'alert')
  notice.querySelector('strong').textContent = success ? 'Request successful' : 'Request failed'
  notice.querySelector('p').textContent = message
  notice.querySelector('small').textContent = status ? status + ' · ' + operation : operation
  const dismiss = () => notice.remove()
  notice.querySelector('button').addEventListener('click', dismiss)
  notifications.prepend(notice)
  if (notifications.childElementCount > 3) notifications.lastElementChild.remove()
  setTimeout(dismiss, success ? 5000 : 8500)
}

bearer.addEventListener('click', () => {
  const { authActions, authSelectors } = window.ui
  const schemes = authSelectors.definitionsToAuthorize()
  authActions.showDefinitions(schemes.filter((entry) => entry.has('bearerAuth')))
})

window.ui = window.SwaggerUIBundle({
  dom_id: '#swagger-ui',
  url: '/api/openapi.json',
  deepLinking: true,
  filter: true,
  docExpansion: 'list',
  defaultModelsExpandDepth: -1,
  defaultModelExpandDepth: 1,
  displayRequestDuration: true,
  persistAuthorization: false,
  validatorUrl: null,
  queryConfigEnabled: false,
  plugins: [feedbackPlugin(notify), editorPlugin(notify)],
  onComplete: () => {
    bearer.disabled = false
  },
  presets: [window.SwaggerUIBundle.presets.apis],
  layout: 'BaseLayout',
})

// Read the same state for Swagger's manual Authorize dialog and automatic sign-in.
window.ui.getStore().subscribe(() => {
  const active = window.ui.authSelectors.authorized().has('bearerAuth')
  if (bearer.classList.contains('active') === active) return
  bearer.classList.toggle('active', active)
  bearer.querySelector('span').textContent = active ? 'Bearer active' : 'Bearer auth'
})
