import { useState } from 'react'
import { previewImage } from '@/components/common/ImageUpload'

export function useProfilePhoto(initial = '') {
  const [photo, setPhoto] = useState(initial)
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function upload(event) {
    const selected = event.target.files[0]
    if (!selected) return
    event.target.value = ''
    setBusy(true)
    setError('')
    try {
      const preview = await previewImage(selected, 320)
      // Keep multipart requests below the default Vercel Function payload limit.
      let file = selected
      if (selected.size > 4_000_000) {
        const blob = await (await fetch(preview)).blob()
        file = new File([blob], 'profile.' + blob.type.split('/')[1], { type: blob.type })
      }
      setPhoto(preview)
      setFile(file)
    } catch {
      setError('Choose a valid JPG, PNG or WebP image up to 8 MB.')
    } finally {
      setBusy(false)
    }
  }

  function remove() {
    setPhoto('')
    setFile(null)
    setError('')
  }
  return { photo, file, busy, error, upload, remove }
}
