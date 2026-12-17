// Only record edits use this workflow. Commands such as order approval have their own input.
export const editors = {
  updateUser: { resource: 'user', schema: 'UpdateUser' },
  updateCategory: { resource: 'category', schema: 'CategoryPatch' },
  updateProduct: { resource: 'product', schema: 'ProductPatch', read: '/api/admin/products/{id}' },
  updateSupplier: { resource: 'supplier', schema: 'SupplierPatch', read: '/api/admin/suppliers/{id}' },
  replaceAddress: { resource: 'address', schema: 'AddressInput' },
}

// Use the write schema as the allowlist. Never copy IDs, hashes, relations or audit data.
export function editValues(record, properties, multipart = false) {
  const values = {}
  for (const [key, field] of Object.entries(properties)) {
    if (field.readOnly || field.format === 'binary' || field.items?.format === 'binary') continue
    let value = record[key]
    if (key === 'password') value = ''
    if (key === 'removePhoto') value = false
    if (key === 'expectedStock') value = record.stock
    if (key === 'expires' && value == null && !multipart) continue
    if (value == null) value = field.nullable && !multipart ? null : ''
    values[key] = multipart ? String(value) : value
  }
  return values
}

export function editorPlugin(notify) {
  return ({ React }) => {
    const {
      createElement: h,
      useContext,
      useEffect,
      useMemo,
      useRef,
      useState,
      useSyncExternalStore,
    } = React
    const Edit = React.createContext(null)

    function Editor({ system, config, original, props }) {
      const { path, method } = props.operation.toObject()
      const { resource, schema, read = path } = config
      const { subscribe } = system.getStore()
      const id = useSyncExternalStore(
        subscribe,
        () => system.specSelectors.parameterValues([path, method]).get('path.id') || '',
      )
      const token = useSyncExternalStore(subscribe, () =>
        system.authSelectors.authorized().getIn(['bearerAuth', 'value']),
      )
      const type = useSyncExternalStore(
        subscribe,
        () => system.oas3Selectors.requestContentType(path, method) || 'application/json',
      )
      const [revision, setRevision] = useState(0)
      const reload = () => setRevision((value) => value + 1)
      const [result, setResult] = useState(null)
      const selection = useMemo(() => ({}), [id, token, type, revision])
      const current = result?.selection === selection ? result : null
      const previousResponse = useRef(props.response)

      // After a save, reflect server normalization and clear any new password or file.
      useEffect(() => {
        const status = props.response?.get('status')
        if (props.response !== previousResponse.current && status >= 200 && status < 300) reload()
        previousResponse.current = props.response
      }, [props.response])

      useEffect(() => {
        system.specActions.clearRequest(path, method)
        system.specActions.clearResponse(path, method)
      }, [id, token, path, method])

      useEffect(() => {
        const pathMethod = [path, method]
        const { oas3Actions } = system
        const controller = new AbortController()
        const { signal } = controller
        const clear = () => oas3Actions.clearRequestBodyValue({ pathMethod })
        clear()
        oas3Actions.clearRequestBodyValidateError({ path, method })
        setResult(null)
        if (!id) return
        async function load() {
          let status
          try {
            if (!id.trim() || id !== id.trim() || id === '.' || id === '..') {
              throw new Error('Enter a valid ID without surrounding spaces.')
            }
            const response = await fetch(read.replace('{id}', encodeURIComponent(id)), {
              signal,
              cache: 'no-store',
              credentials: 'same-origin',
              headers: token ? { Authorization: 'Bearer ' + token } : {},
            })
            status = response.status
            const data = await response.json()
            if (signal.aborted) return
            if (!response.ok) {
              if (response.headers.get('www-authenticate')?.includes('invalid_token')) {
                system.authActions.logout(['bearerAuth'])
              }
              throw new Error(
                status === 401
                  ? 'Sign in or enter a valid Bearer token.'
                  : data.message || 'Could not load this record.',
              )
            }
            const record = data[resource]
            if (record?.id !== id) throw new Error('The returned record did not match this ID.')
            const multipart = type === 'multipart/form-data'
            const name = multipart ? schema + 'Form' : schema
            const fields = system.specSelectors
              .specJson()
              .getIn(['components', 'schemas', name, 'properties'])
            const values = editValues(record, fields.toJS(), multipart)
            oas3Actions.setRequestBodyValue({
              pathMethod,
              value: multipart ? system.Im.Map(values) : JSON.stringify(values, null, 2),
            })
            setResult({ selection, record })
          } catch (error) {
            if (signal.aborted) return
            const message =
              error instanceof TypeError || error instanceof SyntaxError
                ? 'Could not load the record. Check your connection and try again.'
                : error.message
            setResult({ selection, error: message })
            notify({ method: 'get', path: read, status, message })
          }
        }
        load()
        return () => {
          controller.abort()
          clear()
        }
      }, [id, token, type, selection, path, method, read, resource, schema])

      const value = { id, resource, reload, record: current?.record, error: current?.error }
      return h(Edit.Provider, { value }, h(original, { ...props, onResetClick: reload }))
    }

    return {
      wrapComponents: {
        operation: (Original, system) => (props) => {
          const op = props.operation
          const config = editors[op.get('operationId')]
          return config && op.get('tryItOutEnabled') && props.isShown
            ? h(Editor, { system, config, original: Original, props })
            : h(Original, props)
        },
        execute: (Original) => (props) => {
          const edit = useContext(Edit)
          return h(Original, { ...props, disabled: props.disabled || (edit && !edit.record) })
        },
        RequestBody: (Original) => (props) => {
          const edit = useContext(Edit)
          if (!edit || !props.isExecute) return h(Original, props)
          const { id, record, error, reload, resource } = edit
          const message =
            error ||
            (!id
              ? 'Enter the ' + resource + ' ID above to load its editable fields.'
              : !record
                ? 'Loading ' + resource + '…'
                : 'Editing ' + (record.name || record.address || id))
          const photo = record?.photo
          return h(
            React.Fragment,
            null,
            h(
              'div',
              { className: 'edit-status', role: error ? 'alert' : 'status' },
              h('span', null, message),
              photo &&
                /^https:\/\//i.test(photo) &&
                h('a', { href: photo, target: '_blank', rel: 'noopener noreferrer' }, 'Current photo'),
              (record || error) &&
                h(
                  'button',
                  { type: 'button', className: 'btn', onClick: reload },
                  error ? 'Retry' : 'Reload',
                ),
            ),
            record && h(Original, props),
          )
        },
      },
    }
  }
}
