import express from 'express'
import { upload } from '../middleware/upload.js'
import { uploadBufferToCloudinary, uploadDataUrlToCloudinary } from '../lib/cloudinary.js'
import { requireAuth } from '../middleware/auth.js'

const router = express.Router()

const allowedFolders = new Set([
  'tumafresh/profiles',
  'tumafresh/receipts',
  'tumafresh/products',
  'tumafresh/categories',
  'tumafresh/uploads',
])

router.post('/image', requireAuth, upload.single('image'), async (req, res, next) => {
  try {
    const requestedFolder = req.body?.folder
    const folder = allowedFolders.has(requestedFolder) ? requestedFolder : 'tumafresh/uploads'

    if (req.file) {
      const uploaded = await uploadBufferToCloudinary(req.file.buffer, folder)
      return res.status(201).json(uploaded)
    }

    const dataUrl = req.body?.dataUrl
    if (typeof dataUrl === 'string' && /^data:image\/(png|jpeg|webp);base64,/.test(dataUrl)) {
      const uploaded = await uploadDataUrlToCloudinary(dataUrl, folder)
      return res.status(201).json(uploaded)
    }

    return res.status(400).json({ message: 'Provide an image file or dataUrl.' })
  } catch (error) {
    next(error)
  }
})

export default router
