import { useState } from 'react'
import { previewImage } from '@/components/common/ImageUpload'

export function useProfilePhoto(initial = '') {
  const [photo, setPhoto] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function upload(event) {
    const file = event.target.files[0]
    if (!file) return
    event.target.value = ''
    setBusy(true)
    setError('')
    try {
      setPhoto(await previewImage(file, 320))
    } catch {
      setError('Choose a valid JPG, PNG or WebP image up to 8 MB.')
    } finally {
      setBusy(false)
    }
  }

  function remove() {
    setPhoto('')
    setError('')
  }
  return { photo, busy, error, upload, remove }
}
