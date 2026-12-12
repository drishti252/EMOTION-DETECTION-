export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const ACCEPT_ATTR = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp'
export const DEFAULT_MAX_UPLOAD = 5 * 1024 * 1024

const EXT_OK = /\.(jpe?g|png|webp)$/i

/** Returns a user-facing error message, or null when the file is acceptable. */
export function validateImageFile(file: File, maxBytes: number): string | null {
  const typeOk = ACCEPTED_IMAGE_TYPES.includes(file.type) || (!file.type && EXT_OK.test(file.name))
  if (!typeOk) {
    return `“${file.name}” is not a supported image. Please choose a JPG, PNG or WebP file.`
  }
  if (file.size > maxBytes) {
    return `“${file.name}” is ${(file.size / (1024 * 1024)).toFixed(1)} MB. The maximum size is ${Math.round(maxBytes / (1024 * 1024))} MB.`
  }
  if (file.size === 0) return `“${file.name}” is empty.`
  return null
}

/** True when the browser can actually decode the file as an image (catches renamed non-images). */
export async function canDecode(blob: Blob): Promise<boolean> {
  try {
    const bmp = await createImageBitmap(blob)
    bmp.close()
    return true
  } catch {
    return false
  }
}

/** Small JPEG data-URL thumbnail for the in-memory session history (never stored or uploaded). */
export async function makeThumbnail(blob: Blob, maxSide = 96): Promise<string | undefined> {
  try {
    const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' })
    const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bmp.width * scale))
    canvas.height = Math.max(1, Math.round(bmp.height * scale))
    canvas.getContext('2d')?.drawImage(bmp, 0, 0, canvas.width, canvas.height)
    bmp.close()
    return canvas.toDataURL('image/jpeg', 0.8)
  } catch {
    return undefined
  }
}

export interface SelectedImage {
  blob: Blob
  url: string // object URL for previews; revoked when the image is replaced
  name: string
  source: 'upload' | 'webcam' | 'sample'
}
