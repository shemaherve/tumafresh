import express from 'express'
import multer from 'multer'
import { uploadBufferToCloudinary, uploadDataUrlToCloudinary } from '../lib/cloudinary.js'
import { requireAuth } from '../middleware/auth.js'

const router = express.Router()

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) return cb(null, true)
    cb(new Error('Choose a JPG, PNG or WebP image up to 8 MB.'))
  },
})

const allowedFolders = new Set(['tumafresh/profiles', 'tumafresh/receipts', 'tumafresh/products'])

router.post('/image', requireAuth, upload.single('image'), async (req, res, next) => {
  try {
    const requestedFolder = req.body?.folder
    const folder = allowedFolders.has(requestedFolder) ? requestedFolder : 'tumafresh/uploads'

    if (req.file) {
      const uploaded = await uploadBufferToCloudinary(req.file.buffer, folder)
      return res.status(201).json(uploaded)
    }

    const dataUrl = req.body?.dataUrl
    if (typeof dataUrl === 'string' && dataUrl.startsWith('data:image/')) {
      const uploaded = await uploadDataUrlToCloudinary(dataUrl, folder)
      return res.status(201).json(uploaded)
    }

    return res.status(400).json({ message: 'Provide an image file or dataUrl.' })
  } catch (error) {
    next(error)
  }
})

export default router
