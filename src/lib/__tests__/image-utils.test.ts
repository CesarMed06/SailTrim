import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  dataUrlBytes,
  isImageFile,
  isValidDataUrl,
  getMaxImages,
  fileToDataUrl,
  resizeDataUrl,
  MAX_IMAGE_BYTES,
  MAX_IMAGE_HEIGHT,
  MAX_IMAGE_WIDTH,
} from '../image-utils'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function mockImage(width: number, height: number) {
  let onloadCb: (() => void) | null = null
  vi.stubGlobal(
    'Image',
    vi.fn(function () {
      return {
        width,
        height,
        set onload(fn: (() => void) | null) {
          onloadCb = fn
        },
        get onload() {
          return onloadCb
        },
        set src(_url: string) {
          queueMicrotask(() => {
            onloadCb?.()
          })
        },
      }
    }),
  )
}

function mockCanvas(encode: (canvas: HTMLCanvasElement, type?: string, quality?: number) => string) {
  const drawImage = vi.fn()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage,
  } as unknown as CanvasRenderingContext2D)
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(function (
    this: HTMLCanvasElement,
    type?: string,
    quality?: number,
  ) {
    return encode(this, type, quality)
  })
  return drawImage
}

function bigDataUrl(mime: string, bytes: number): string {
  const payload = 'A'.repeat(Math.ceil((bytes * 4) / 3))
  return `data:${mime};base64,${payload}`
}

const smallJpeg = 'data:image/jpeg;base64,AAAA'

describe('isImageFile', () => {
  it('accepts JPEG files', () => {
    expect(isImageFile(new File([], 'test.jpg', { type: 'image/jpeg' }))).toBe(true)
  })

  it('accepts PNG files', () => {
    expect(isImageFile(new File([], 'test.png', { type: 'image/png' }))).toBe(true)
  })

  it('accepts WebP files', () => {
    expect(isImageFile(new File([], 'test.webp', { type: 'image/webp' }))).toBe(true)
  })

  it('rejects GIF files', () => {
    expect(isImageFile(new File([], 'test.gif', { type: 'image/gif' }))).toBe(false)
  })

  it('rejects non-image files', () => {
    expect(isImageFile(new File([], 'test.pdf', { type: 'application/pdf' }))).toBe(false)
  })
})

describe('isValidDataUrl', () => {
  it('accepts valid JPEG data URL', () => {
    expect(isValidDataUrl('data:image/jpeg;base64,AAAA')).toBe(true)
  })

  it('accepts valid PNG data URL', () => {
    expect(isValidDataUrl('data:image/png;base64,AAAA')).toBe(true)
  })

  it('rejects invalid prefix', () => {
    expect(isValidDataUrl('https://example.com/image.png')).toBe(false)
  })

  it('rejects GIF data URL', () => {
    expect(isValidDataUrl('data:image/gif;base64,AAAA')).toBe(false)
  })
})

describe('dataUrlBytes', () => {
  it('measures the decoded size of a base64 payload', () => {
    expect(dataUrlBytes('data:image/jpeg;base64,AAAA')).toBe(3)
    expect(dataUrlBytes('data:image/jpeg;base64,AA==')).toBe(1)
  })

  it('falls back to the string length without a comma', () => {
    expect(dataUrlBytes('not-a-data-url')).toBe(14)
  })
})

describe('getMaxImages', () => {
  it('returns 3', () => {
    expect(getMaxImages()).toBe(3)
  })
})

describe('fileToDataUrl', () => {
  it('converts a File to a data URL', async () => {
    const file = new File(['hello'], 'test.txt', { type: 'text/plain' })
    const result = await fileToDataUrl(file)
    expect(result).toMatch(/^data:text\/plain;base64,/)
  })
})

describe('resizeDataUrl', () => {
  it('returns original data URL when image width is within limits', async () => {
    mockImage(300, 200)
    const result = await resizeDataUrl(smallJpeg)
    expect(result).toBe(smallJpeg)
  })

  it('scales a wide image down to the max width', async () => {
    mockImage(1600, 900)
    const drawImage = mockCanvas(() => smallJpeg)
    const result = await resizeDataUrl(smallJpeg)
    expect(result).toBe(smallJpeg)
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, MAX_IMAGE_WIDTH, 450)
  })

  it('scales a tall image down to the max height', async () => {
    mockImage(600, 2400)
    const drawImage = mockCanvas(() => smallJpeg)
    await resizeDataUrl(smallJpeg)
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 300, MAX_IMAGE_HEIGHT)
  })

  it('turns a heavy PNG into a JPEG', async () => {
    mockImage(800, 600)
    const heavyPng = bigDataUrl('image/png', MAX_IMAGE_BYTES + 3)
    const toDataURL = vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL')
    mockCanvas((_canvas, type) => (type === 'image/png' ? heavyPng : smallJpeg))
    const result = await resizeDataUrl(heavyPng)
    expect(result).toBe(smallJpeg)
    expect(toDataURL).toHaveBeenCalledWith('image/png')
    expect(toDataURL).toHaveBeenCalledWith('image/jpeg', 0.7)
  })

  it('lowers the JPEG quality when the first encode is too heavy', async () => {
    mockImage(800, 600)
    const heavyJpeg = bigDataUrl('image/jpeg', MAX_IMAGE_BYTES + 3)
    mockCanvas((_canvas, _type, quality) => (quality === 0.5 ? smallJpeg : heavyJpeg))
    const result = await resizeDataUrl(heavyJpeg)
    expect(result).toBe(smallJpeg)
  })

  it('shrinks the canvas when even the lowest quality is too heavy', async () => {
    mockImage(800, 600)
    const heavyJpeg = bigDataUrl('image/jpeg', MAX_IMAGE_BYTES + 3)
    const drawImage = mockCanvas(() => heavyJpeg)
    const result = await resizeDataUrl(heavyJpeg)
    expect(result).toBe(heavyJpeg)
    expect(drawImage).toHaveBeenLastCalledWith(expect.anything(), 0, 0, 480, 360)
  })
})
