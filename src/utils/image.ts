/** Downscale a photo in the browser. Throws when the file cannot be displayed as an image. */
export async function compressImage(
  file: File,
  { maxSize = 1600, quality = 0.82, type = 'image/jpeg' }: { maxSize?: number; quality?: number; type?: 'image/jpeg' | 'image/png' } = {}
): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    // SVGs without intrinsic size report 0
    const w = img.naturalWidth || maxSize
    const h = img.naturalHeight || maxSize
    const scale = Math.min(1, maxSize / Math.max(w, h))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(w * scale))
    canvas.height = Math.max(1, Math.round(h * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas is not available')
    if (type === 'image/jpeg') {
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL(type, quality)
  } finally {
    URL.revokeObjectURL(url)
  }
}
