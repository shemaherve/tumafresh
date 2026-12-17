// Swagger sends plain responses on success and wraps HTTP and network errors in err.
function handleResponse(system, path, method, result, notify) {
  const response = result.err?.response ?? result
  const { status, body } = response
  const operation = system.specSelectors.specJson().getIn(['paths', path, method])
  const id = operation?.get('operationId')
  const report = (success, message) => notify({ success, message, path, method, status })

  if (result.error || !(status >= 200 && status < 300) || body?.ok === false) {
    const message = typeof body?.message === 'string' && body.message.trim()
    const challenge = response.headers?.['www-authenticate']
    if (status === 401 && challenge?.includes('error="invalid_token"')) {
      system.authActions.logout(['bearerAuth'])
      return report(false, (message || 'Invalid session.') + ' Sign in again.')
    }
    if (!status) return report(false, 'Could not reach the API. Check your connection and try again.')
    if (status === 401 && challenge === 'Bearer') {
      return report(false, 'Authentication required. Sign in or select Bearer auth to enter your token.')
    }
    if (message) return report(false, body.field ? body.field + ' · ' + message : message)
    return report(false, response.statusText || 'The API could not complete this request.')
  }

  if (response.parseError && status !== 204)
    return report(false, 'The API returned an unreadable response.')
  if (id === 'signIn' || id === 'signUp') {
    if (typeof body?.token !== 'string' || !body.token.trim()) {
      return report(false, 'No token was returned. Check the response and sign in again.')
    }
    system.preauthorizeApiKey('bearerAuth', body.token.trim())
    const action = id === 'signUp' ? 'Account created.' : 'Signed in.'
    return report(true, action + ' Bearer authorization is active.')
  }
  if (id === 'signOut') system.authActions.logout(['bearerAuth'])
  const description = operation?.getIn(['responses', String(status), 'description'])
  report(
    true,
    (typeof body?.message === 'string' && body.message.trim()) || description || 'Request completed.',
  )
}

export function feedbackPlugin(notify) {
  return () => ({
    statePlugins: {
      spec: {
        wrapActions: {
          // Only executed operations reach setResponse, never the initial OpenAPI download.
          setResponse: (original, system) => (path, method, response) => {
            const result = original(path, method, response)
            handleResponse(system, path, method, response, notify)
            return result
          },
          validateParams: (original, system) => (key) => {
            const result = original(key)
            if (!system.specSelectors.validateBeforeExecute(key)) {
              const [path, method] = key
              notify({ path, method, message: 'Check the highlighted parameters and try again.' })
            }
            return result
          },
        },
      },
      oas3: {
        wrapActions: {
          setRequestBodyValidateError: (original) => (input) => {
            const { path, method, validationErrors } = input
            const keys = validationErrors.missingRequiredKeys
            const message = keys?.length
              ? 'Required fields · ' + keys.join(', ')
              : 'Enter the required request body.'
            notify({ path, method, message })
            return original(input)
          },
        },
      },
    },
  })
}
