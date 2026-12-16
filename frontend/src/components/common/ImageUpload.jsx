import { useState } from 'react'
import { toast } from 'sonner'
import { Field } from './Shared'
export async function previewImage(file, size = 600) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 8000000)
    throw Error('Choose a JPG, PNG or WebP up to 8 MB.')
  const source = await createImageBitmap(file)
  const canvas = document.createElement('canvas'),
    ratio = Math.min(1, size / Math.max(source.width, source.height))
  canvas.width = source.width * ratio
  canvas.height = source.height * ratio
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height)
  source.close()
  return canvas.toDataURL('image/webp', 0.78)
}
export default function ImageUpload({ images, setImages, max = 4 }) {
  const [busy, setBusy] = useState(false)
  async function change(e) {
    const files = Array.from(e.target.files)
    e.target.value = ''
    if (files.length + images.length > max)
      return toast.error('Remove an image first. Maximum ' + max + '.')
    setBusy(true)
    try {
      setImages([...images, ...(await Promise.all(files.map((file) => previewImage(file))))])
    } catch (e) {
      toast.error(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="sm:col-span-2 stack">
      <Field
        type="file"
        label={busy ? 'Preparing images…' : 'Images (JPG, PNG or WebP)'}
        multiple={max > 1}
        accept="image/png,image/jpeg,image/webp"
        disabled={busy}
        onChange={change}
      />
      <div className="flex gap-3 flex-wrap">
        {images.map((src, i) => (
          <div className="text-center" key={i}>
            <img
              className="size-20 object-contain border rounded"
              src={src}
              alt={'Preview ' + (i + 1)}
            />
            <button
              type="button"
              className="text-xs text-red-700"
              onClick={() => setImages(images.filter((_, n) => n !== i))}
            >
              Remove
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
