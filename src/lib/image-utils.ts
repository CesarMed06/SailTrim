const MAX_WIDTH = 800
const MAX_HEIGHT = 1200
const MAX_BYTES = 300 * 1024
const JPEG_QUALITY = 0.7
const FALLBACK_QUALITY = 0.5
const SHRINK_FACTOR = 0.6
const MAX_IMAGES_PER_MESSAGE = 3
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export const MAX_IMAGE_WIDTH = MAX_WIDTH
export const MAX_IMAGE_HEIGHT = MAX_HEIGHT
export const MAX_IMAGE_BYTES = MAX_BYTES

export function isImageFile(file: File): boolean {
  return ALLOWED_TYPES.includes(file.type)
}

export function isValidDataUrl(url: string): boolean {
  return /^data:image\/(jpeg|png|webp);base64,/.test(url)
}

export function dataUrlBytes(url: string): number {
  const comma = url.indexOf(',')
  if (comma === -1) return url.length
  const payload = url.slice(comma + 1)
  const padding = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0
  return Math.max(0, Math.floor((payload.length * 3) / 4) - padding)
}

export function getMaxImages(): number {
  return MAX_IMAGES_PER_MESSAGE
}

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new Error('Error reading file'))
    reader.readAsDataURL(file)
  })
}

export async function resizeImage(file: File): Promise<string> {
  const dataUrl = await fileToDataUrl(file)
  if (file.type === 'image/webp' || file.type === 'image/png') {
    return await compressViaCanvas(dataUrl, file.type)
  }
  return await compressViaCanvas(dataUrl, 'image/jpeg')
}

export async function resizeDataUrl(dataUrl: string): Promise<string> {
  const mime = dataUrl.match(/^data:(image\/\w+);/)?.at(1) ?? 'image/jpeg'
  return await compressViaCanvas(dataUrl, mime)
}

function fitSize(width: number, height: number, scale = 1): { width: number; height: number } {
  const ratio = Math.min(1, MAX_WIDTH / width, MAX_HEIGHT / height) * scale
  return {
    width: Math.max(1, Math.round(width * ratio)),
    height: Math.max(1, Math.round(height * ratio)),
  }
}

function compressViaCanvas(dataUrl: string, mimeType: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const { width, height } = img
      const fits = width <= MAX_WIDTH && height <= MAX_HEIGHT
      if (fits && dataUrlBytes(dataUrl) <= MAX_BYTES) {
        resolve(dataUrl)
        return
      }
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        resolve(dataUrl)
        return
      }
      const size = fitSize(width, height)
      canvas.width = size.width
      canvas.height = size.height
      ctx.drawImage(img, 0, 0, size.width, size.height)
      const keepFormat = mimeType === 'image/png' || mimeType === 'image/webp'
      if (keepFormat) {
        const original = canvas.toDataURL(mimeType)
        if (dataUrlBytes(original) <= MAX_BYTES) {
          resolve(original)
          return
        }
      }
      const jpeg = canvas.toDataURL('image/jpeg', JPEG_QUALITY)
      if (dataUrlBytes(jpeg) <= MAX_BYTES) {
        resolve(jpeg)
        return
      }
      const lighter = canvas.toDataURL('image/jpeg', FALLBACK_QUALITY)
      if (dataUrlBytes(lighter) <= MAX_BYTES) {
        resolve(lighter)
        return
      }
      const smaller = fitSize(width, height, SHRINK_FACTOR)
      canvas.width = smaller.width
      canvas.height = smaller.height
      ctx.drawImage(img, 0, 0, smaller.width, smaller.height)
      resolve(canvas.toDataURL('image/jpeg', FALLBACK_QUALITY))
    }
    img.onerror = () => reject(new Error('Error loading image'))
    img.src = dataUrl
  })
}
