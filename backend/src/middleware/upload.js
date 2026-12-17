import multer from 'multer'

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) return cb(null, true)
    cb(Object.assign(new Error('Choose a JPG, PNG or WebP image up to 8 MB.'), { status: 400 }))
  },
})
