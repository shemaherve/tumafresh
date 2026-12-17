let client
export async function getCloudinary() {
  if (!client) {
    const { v2 } = await import('cloudinary')
    v2.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    })
    client = v2
  }
  return client
}

export async function uploadBufferToCloudinary(buffer, folder = 'tumafresh/profiles') {
  const cloudinary = await getCloudinary()
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        transformation: [{ quality: 'auto', fetch_format: 'auto' }],
      },
      (error, result) => {
        if (error) return reject(error)
        resolve({ url: result.secure_url, publicId: result.public_id })
      },
    )
    stream.end(buffer)
  })
}

export async function uploadDataUrlToCloudinary(dataUrl, folder = 'tumafresh/profiles') {
  const cloudinary = await getCloudinary()
  const result = await cloudinary.uploader.upload(dataUrl, {
    folder,
    resource_type: 'image',
    transformation: [{ quality: 'auto', fetch_format: 'auto' }],
  })
  return { url: result.secure_url, publicId: result.public_id }
}

export async function deleteFromCloudinary(publicId) {
  if (!publicId) return
  try {
    const cloudinary = await getCloudinary()
    await cloudinary.uploader.destroy(publicId)
  } catch {
    // Non-blocking cleanup failure should not fail user updates.
  }
}
