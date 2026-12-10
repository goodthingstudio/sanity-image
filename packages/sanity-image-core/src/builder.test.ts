import { describe, expect, it } from 'vite-plus/test'
import { buildImage, buildImageUrl } from './builder.ts'
import type { BuildImageInput } from './builder.ts'
import { parseAssetId } from './image.ts'

const options = {
  baseUrl: 'https://cdn.sanity.io/images/p/d/',
  widths: [320, 480, 640, 960, 1280, 1600, 1920, 2560],
}

/** A landscape image, twice as wide as it is tall. */
const landscape = 'image-abc123-2000x1000-jpg'

const build = ({ id = landscape, ...input }: Omit<BuildImageInput, 'asset'> & { id?: string }) =>
  buildImage({ asset: parseAssetId(id)!, ...input }, options)

const buildUrl = ({ id = landscape, ...input }: Omit<BuildImageInput, 'asset'> & { id?: string }) =>
  buildImageUrl({ asset: parseAssetId(id)!, ...input }, options)

const params = (url: string) => Object.fromEntries(new URL(url).searchParams)

/** The URL and width of each srcset entry. */
const entriesOf = (srcset: string) =>
  srcset
    ? srcset.split(', ').map((entry) => {
        const [url, width] = entry.split(' ') as [string, string]
        return { url, width: Number.parseInt(width) }
      })
    : []

const widthsOf = (srcset: string) => entriesOf(srcset).map(({ width }) => width)

describe('size', () => {
  it('uses the whole image without a width or height', () => {
    const image = build({})
    expect(image).toMatchObject({ width: 2000, height: 1000 })
    expect(image.src).toBe(
      'https://cdn.sanity.io/images/p/d/abc123-2000x1000.jpg?auto=format&w=2000',
    )
  })

  it('keeps the aspect ratio with only a width or a height', () => {
    expect(build({ width: 800 })).toMatchObject({ width: 800, height: 400 })
    expect(build({ height: 300 })).toMatchObject({ width: 600, height: 300 })
  })

  it('crops the image when both width and height are set', () => {
    const image = build({ width: 400, height: 400 })
    expect(image).toMatchObject({ width: 400, height: 400 })
    expect(params(image.src)).toEqual({
      auto: 'format',
      fit: 'crop',
      rect: '500,0,1000,1000',
      w: '400',
      h: '400',
    })
  })

  it("doesn't crop when the aspect ratio is the same", () => {
    expect(build({ width: 800, height: 400 }).src).toBe(build({ width: 800 }).src)
  })

  it("doesn't crop when the aspect ratio only differs by rounding", () => {
    const id = 'image-abc123-6000x4000-jpg'
    // The exact height is 533.33px.
    expect(params(build({ id, width: 800, height: 533 }).src)).toEqual({ auto: 'format', w: '800' })
    expect(params(build({ id, width: 800, height: 530 }).src)).toHaveProperty('rect')

    // The exact width is 800.67px. From the width, the height would be 1202px.
    const portrait = 'image-abc123-5152x7728-jpg'
    const image = build({ id: portrait, width: 801, height: 1201 })
    expect(params(image.src)).not.toHaveProperty('rect')
    expect(params(build({ id: portrait, width: 500, height: 751 }).src)).toHaveProperty('rect')

    // The exact height is 166.67px. From the height, the width would be 501px.
    const wide = build({ id: 'image-abc123-1200x400-jpg', width: 500, height: 167 })
    expect(params(wide.src)).not.toHaveProperty('rect')
  })

  it("keeps the editor's crop when the aspect ratio only differs by rounding", () => {
    // The crop leaves 1500×1000px.
    const crop = { top: 0, bottom: 0, left: 0.25, right: 0 }
    expect(params(build({ crop, width: 800, height: 533 }).src).rect).toBe('500,0,1500,1000')
  })

  it.each([0, -100, Number.NaN, Infinity])('ignores a size of %d', (size) => {
    expect(build({ width: size, height: size })).toEqual(build({}))
  })

  it('is at least 1px wide and high', () => {
    expect(build({ id: 'image-abc123-3000x1-png', width: 100 })).toMatchObject({ height: 1 })
    expect(build({ id: 'image-abc123-1x3000-png', height: 100 })).toMatchObject({ width: 1 })
    expect(build({ width: 0.2 })).toMatchObject({ width: 1, height: 1 })
  })

  it.each(['jpg', 'JPG', 'jpeg', 'png', 'webp', 'tif', 'tiff', 'avif', 'heif', 'gif'])(
    'resizes %s',
    (format) => {
      expect(build({ id: `image-abc123-800x600-${format}` }).srcset).not.toBe('')
    },
  )

  it('never enlarges the image, and keeps the requested aspect ratio', () => {
    expect(build({ width: 3000 })).toMatchObject({ width: 2000, height: 1000 })
    expect(build({ width: 3200, height: 1800 })).toMatchObject({ width: 1778, height: 1000 })
    // The width fits, but the height is 1px too much.
    const tall = build({ id: 'image-abc123-600x2000-jpg', width: 600, height: 2001 })
    expect(tall).toMatchObject({ width: 600, height: 2000 })
  })

  it('never asks for more than the CDN can make', () => {
    // It scales a side over 8192px down to that, or cuts it off if the image is cropped.
    const tall = 'image-abc123-1290x12000-png'
    const wide = 'image-abc123-12000x6000-jpg'
    expect(widthsOf(build({ id: tall }).srcset).at(-1)).toBe(880)
    expect(widthsOf(build({ id: wide, width: 5000 }).srcset).at(-1)).toBe(8192)

    // The height fits, but it’s scaled down with the width.
    const huge = build({ id: 'image-abc123-16000x16000-jpg', width: 10_000, height: 2000 })
    expect(huge).toMatchObject({ width: 8192, height: 1638 })

    // The crop leaves 2880×15360px.
    const crop = { top: 0.02, bottom: 0.02 }
    const image = build({ id: 'image-abc123-2880x16000-png', crop, width: 1440 })
    expect(params(entriesOf(image.srcset).at(-1)!.url)).toMatchObject({ w: '1536', h: '8192' })
    expect(build({ id: 'image-abc123-1290x12000-png' })).toMatchObject({ width: 880, height: 8186 })
  })

  it('returns the exact height requested', () => {
    // The exact width is 66.67px. Scaling from the rounded 67px would give a height of 101px.
    const image = build({ id: 'image-abc123-2000x3000-jpg', height: 100 })
    expect(image).toMatchObject({ width: 67, height: 100 })
    expect(params(image.src)).toEqual({ auto: 'format', fit: 'crop', w: '67', h: '100' })
    // The srcset has the same URL, so the image is cached once.
    expect(entriesOf(image.srcset)).toContainEqual({ url: image.src, width: 67 })
  })
})

describe('crop and hotspot', () => {
  const square = { width: 1000, height: 1000 }

  it('crops around the hotspot, or the centre without one', () => {
    expect(params(build({ ...square, hotspot: { x: 0.4, y: 0.5 } }).src).rect).toBe(
      '300,0,1000,1000',
    )
    expect(params(build({ ...square, hotspot: null }).src).rect).toBe('500,0,1000,1000')
  })

  it('crops the top and bottom around the hotspot', () => {
    const image = build({ width: 2000, height: 500, hotspot: { x: 0.5, y: 0.6 } })
    expect(params(image.src).rect).toBe('0,350,2000,500')
  })

  it('stays inside the image when the hotspot is near an edge', () => {
    expect(params(build({ ...square, hotspot: { x: 0.1, y: 0.5 } }).src).rect).toBe('0,0,1000,1000')
    expect(params(build({ ...square, hotspot: { x: 0.9, y: 0.5 } }).src).rect).toBe(
      '1000,0,1000,1000',
    )
  })

  it('stays inside the crop when the hotspot is near its edge', () => {
    // The crop starts at x = 500. Centred on the hotspot, the square would start at 350.
    const crop = { top: 0.1, bottom: 0.1, left: 0.25, right: 0.25 }
    const image = build({ ...square, crop, hotspot: { x: 0.375, y: 0.5 } })
    expect(params(image.src).rect).toBe('500,100,800,800')
    expect(image).toMatchObject({ width: 800, height: 800 })
  })

  it('stays inside the crop on every side', () => {
    // The crop leaves 1000×800px, from 500, 100 to 1500, 900.
    const crop = { top: 0.1, bottom: 0.1, left: 0.25, right: 0.25 }
    const rect = (width: number, height: number, x: number, y: number) =>
      params(build({ width, height, crop, hotspot: { x, y } }).src).rect
    expect(rect(400, 400, 0, 0.5)).toBe('500,100,800,800')
    expect(rect(400, 400, 1, 0.5)).toBe('700,100,800,800')
    expect(rect(1000, 400, 0.5, 0)).toBe('500,100,1000,400')
    expect(rect(1000, 400, 0.5, 1)).toBe('500,500,1000,400')
  })

  it('uses the centre of the crop without a hotspot', () => {
    // The crop leaves 1200×800px, from 800, 200.
    const crop = { top: 0.2, bottom: 0, left: 0.4, right: 0 }
    expect(params(build({ width: 400, height: 400, crop }).src).rect).toBe('1000,200,800,800')
    expect(params(build({ width: 1200, height: 400, crop }).src).rect).toBe('800,400,1200,400')
  })

  it('ignores the hotspot with only a width', () => {
    const crop = { top: 0, bottom: 0, left: 0.25, right: 0.25 }
    const image = build({ width: 500, crop, hotspot: { x: 0.3, y: 0.3 } })
    expect(image).toMatchObject({ width: 500, height: 500 })
    expect(params(image.src).rect).toBe('500,0,1000,1000')
  })

  it('ignores a crop that removes nothing', () => {
    const crop = { top: 0, bottom: 0, left: 0, right: 0 }
    expect(build({ crop }).src).toBe(build({}).src)
  })

  it('ignores a crop that removes everything', () => {
    const crop = { top: 0, bottom: 0, left: 0.6, right: 0.4 }
    expect(build({ crop })).toEqual(build({}))
  })

  it('limits crop values to the image', () => {
    const crop = { top: -1, bottom: null, left: 0.5, right: -0.5 }
    expect(params(build({ crop }).src).rect).toBe('1000,0,1000,1000')
  })

  it('never rounds the crop to outside the image', () => {
    // Rounding the left side and the width separately would give 251 + 752 = 1003, 1px too wide.
    const crop = { top: 0, bottom: 0, left: 0.25, right: 0 }
    const image = build({ id: 'image-abc123-1002x600-jpg', crop })
    expect(params(image.src).rect).toBe('251,0,751,600')
  })

  it('sets the exact height in every URL of a cropped image', () => {
    // Without `h`, the CDN returns a 250×299 image instead of 250×300.
    const crop = { top: 0, bottom: 0, left: 0, right: 0.5 }
    const image = build({ id: 'image-abc123-1002x601-png', crop, width: 250 })
    expect(image).toMatchObject({ width: 250, height: 300 })
    expect(params(image.src)).toMatchObject({ w: '250', h: '300', fit: 'crop' })
    for (const { url } of entriesOf(image.srcset)) {
      expect(params(url)).toMatchObject({ h: expect.any(String), fit: 'crop' })
    }
  })
})

describe('params', () => {
  it('adds the quality, format and modifiers to the URL', () => {
    const image = build({
      width: 400,
      quality: 60,
      format: 'webp',
      modifiers: { bg: '#ffffff', sat: -100, flip: 'h', blur: 20, sharp: 10 },
    })
    // Always in the same order, so the same image has the same URL.
    expect(new URL(image.src).search).toBe(
      '?bg=ffffff&blur=20&flip=h&fm=webp&q=60&sat=-100&sharp=10&w=400',
    )
  })

  it('validates bg hex colours and strips an optional #', () => {
    for (const [bg, expected] of [
      ['fff', 'fff'],
      ['#fff', 'fff'],
      ['ffff', 'ffff'],
      ['#ffffff', 'ffffff'],
      ['80ffffff', '80ffffff'],
      [' #1A2b3C ', '1A2b3C'],
    ] as const) {
      expect(params(build({ width: 400, modifiers: { bg } }).src).bg).toBe(expected)
    }
    for (const invalid of ['', '#', 'ff', 'fffff', 'fffffff', 'gggggg', 'white', 'rgb(0,0,0)']) {
      expect(params(build({ width: 400, modifiers: { bg: invalid } }).src)).not.toHaveProperty('bg')
    }
  })

  it('only emits sat when it is -100', () => {
    expect(params(build({ width: 400, modifiers: { sat: -100 } }).src).sat).toBe('-100')
    for (const invalid of [0, 50, -50, Number.NaN]) {
      expect(
        params(build({ width: 400, modifiers: { sat: invalid as -100 } }).src),
      ).not.toHaveProperty('sat')
    }
  })

  it('returns the same URLs for any order of options', () => {
    const a = build({ width: 400, quality: 60, modifiers: { sharp: 10, blur: 20 } })
    const b = build({ modifiers: { blur: 20, sharp: 10 }, quality: 60, width: 400 })
    expect(a).toEqual(b)
  })

  it('rounds the width to whole pixels', () => {
    expect(params(build({ width: 1000 / 3 }).src)).toEqual({ auto: 'format', w: '333' })
  })

  it('keeps a quality of 0, and leaves out an empty one', () => {
    expect(params(build({ width: 400, quality: 0 }).src).q).toBe('0')
    for (const quality of [null, undefined, '']) {
      const image = build({ width: 400, quality: quality as undefined })
      expect(params(image.src)).not.toHaveProperty('q')
    }
  })

  it('only sends whole numbers the CDN accepts', () => {
    // It returns a 400 error for any other.
    const sent = (quality: number, amount: number) => {
      const modifiers = { blur: amount, sharp: amount }
      const { q, blur, sharp } = params(build({ width: 400, quality, modifiers }).src)
      return [q, blur, sharp]
    }
    expect(sent(80.5, 2.4)).toEqual(['81', '2', '2'])
    expect(sent(120, 9999)).toEqual(['100', '2000', '100'])
    expect(sent(-1, 0.2)).toEqual(['0', '1', '1'])
    // 0 turns a modifier off.
    expect(sent(0, 0)).toEqual(['0', undefined, undefined])
    expect(sent(Number.NaN, -5)).toEqual([undefined, undefined, undefined])
  })

  it("leaves out empty modifiers, and the ones it doesn't know", () => {
    // Queries return `null` for empty fields. A `rect` or a `w` here would break the crop.
    const modifiers = { bg: null, blur: null, flip: undefined, sharp: null, rect: '0,0,1,1', w: 1 }
    const image = build({ width: 400, format: null as never, modifiers: modifiers as object })
    expect(new URL(image.src).search).toBe('?auto=format&w=400')
  })

  it('blurs every srcset file by the same share of its width', () => {
    // The CDN blurs the scaled image, so the same amount would look stronger on a smaller one.
    const image = build({ width: 800, modifiers: { blur: 50 } })
    const blurs = entriesOf(image.srcset).map(({ url, width }) => [width, params(url).blur])
    expect(blurs).toEqual([
      [320, '20'],
      [480, '30'],
      [640, '40'],
      [800, '50'],
      [960, '60'],
      [1280, '80'],
      [1600, '100'],
    ])
  })

  it('passes other values on to the CDN, encoded', () => {
    // A space or a comma would add another URL to the srcset.
    const flip = 'h, https://example.com/x.jpg 9999w' as 'h'
    const image = build({ width: 400, format: 'avif' as 'webp', modifiers: { flip } })
    expect(new URL(image.src).search).toBe(
      '?flip=h%2C%20https%3A%2F%2Fexample.com%2Fx.jpg%209999w&fm=avif&w=400',
    )
    expect(widthsOf(image.srcset)).toEqual([320, 400, 480, 640, 800])
  })
})

describe('buildImageUrl', () => {
  it('matches buildImage().src for bitmaps, crops and SVGs', () => {
    const cases: Array<Omit<BuildImageInput, 'asset'> & { id?: string }> = [
      {},
      { width: 1200, height: 630, format: 'jpg', modifiers: { bg: '#fff' } },
      { crop: { left: 0.2 }, hotspot: { x: 0.7, y: 0.4 }, width: 400, height: 400 },
      { id: 'image-abc123-1200x800-svg', width: 60 },
      { id: 'image-abc123-1200x800-svg', width: 2400, height: 1200, format: 'png' },
    ]
    for (const input of cases) {
      expect(buildUrl(input)).toBe(build(input).src)
    }
  })
})

describe('SVG', () => {
  const svg = 'image-abc123-1200x800-svg'

  it('keeps the original file and uses the requested size', () => {
    expect(build({ id: svg, width: 60 })).toEqual({
      src: 'https://cdn.sanity.io/images/p/d/abc123-1200x800.svg',
      srcset: '',
      width: 60,
      height: 40,
    })
    expect(build({ id: svg })).toMatchObject({ width: 1200, height: 800 })
    expect(build({ id: svg, height: 40 })).toMatchObject({ width: 60, height: 40 })
    expect(build({ id: svg, width: 100, height: 100 })).toMatchObject({ width: 100, height: 100 })
  })

  it('ignores the crop, hotspot and modifiers', () => {
    const crop = { top: 0, bottom: 0, left: 0.5, right: 0 }
    const extra = { crop, hotspot: { x: 0.9, y: 0.5 }, modifiers: { flip: 'h', blur: 5 } } as const
    expect(build({ id: svg, width: 60, ...extra })).toEqual(build({ id: svg, width: 60 }))
  })

  it('can be larger than the original', () => {
    expect(build({ id: svg, width: 2400 })).toMatchObject({ width: 2400, height: 1600 })
  })

  it('is converted to another format, at any size', () => {
    const crop = { left: 0.5 }
    const image = build({ id: svg, crop, width: 2400, height: 1200, format: 'png' })
    expect(image).toMatchObject({ width: 2400, height: 1200 })
    expect(params(image.src)).toEqual({
      fit: 'crop',
      fm: 'png',
      h: '1200',
      w: '2400',
    })
    expect(widthsOf(image.srcset).at(-1)).toBe(4800)
    // Without a size, it’s as large as the original.
    expect(build({ id: svg, format: 'png' })).toMatchObject({ width: 1200, height: 800 })
    expect(build({ id: svg, width: 60, format: 'auto' })).toEqual(build({ id: svg, width: 60 }))
  })
})

describe('srcset', () => {
  it('includes the requested width and goes up to twice that', () => {
    expect(widthsOf(build({ width: 600 }).srcset)).toEqual([320, 480, 600, 640, 960, 1200])
    expect(widthsOf(build({ width: 640 }).srcset)).toEqual([320, 480, 640, 960, 1280])
  })

  it('is never wider than the original', () => {
    expect(widthsOf(build({}).srcset)).toEqual([320, 480, 640, 960, 1280, 1600, 1920, 2000])
    expect(widthsOf(build({ width: 1500 }).srcset).at(-1)).toBe(2000)
  })

  it('stops at the largest srcset width for a huge image', () => {
    const image = build({ id: 'image-abc123-6000x4000-jpg' })
    expect(widthsOf(image.srcset)).toEqual(options.widths)
    expect(image).toMatchObject({ width: 2560, height: 1707 })
  })

  it('omits srcset for a very small image with only one width', () => {
    const image = build({ id: 'image-abc123-120x120-png' })
    expect(image.srcset).toBe('')
    expect(image).toMatchObject({ width: 120, height: 120 })
  })
})

describe('common image sizes and crops', () => {
  const uploads = [
    [6000, 4000],
    [4032, 3024],
    [1080, 1920],
    [1002, 601],
  ] as const
  const crops = [
    null,
    { top: 0.0873, bottom: 0.1241, left: 0.2035, right: 0.0612 },
    { top: 0, bottom: 0.3333, left: 0.125, right: 0 },
  ]
  const sizes = [
    {},
    { width: 800 },
    { height: 450 },
    { width: 600, height: 600 },
    { width: 1600, height: 900 },
    { width: 400, height: 500 },
  ]
  const hotspot = { x: 0.37, y: 0.81 }

  it.each(uploads)('returns valid URLs for a %i×%i image', (width, height) => {
    for (const crop of crops) {
      for (const size of sizes) {
        const image = build({ id: `image-abc123-${width}x${height}-jpg`, crop, hotspot, ...size })
        const entries = entriesOf(image.srcset)
        const context = JSON.stringify({ crop, size, image })

        // `src` is also in the srcset, with the same size.
        const src = entries.find(({ url }) => url === image.src)
        expect(src?.width, context).toBe(image.width)

        for (const entry of entries) {
          const { rect, w, h } = params(entry.url)
          const [x, y, rw, rh] = (rect ?? `0,0,${width},${height}`).split(',').map(Number) as [
            number,
            number,
            number,
            number,
          ]
          // The CDN returns a 400 error if the rect goes outside the image.
          expect(x, context).toBeGreaterThanOrEqual(0)
          expect(y, context).toBeGreaterThanOrEqual(0)
          expect(x + rw, context).toBeLessThanOrEqual(width)
          expect(y + rh, context).toBeLessThanOrEqual(height)
          // Never enlarged, and only stretched by rounding.
          expect(Number(w), context).toBe(entry.width)
          expect(entry.width, context).toBeLessThanOrEqual(rw)
          if (h) {
            expect(Number(h), context).toBeLessThanOrEqual(rh)
            expect(Math.abs(Number(h) - (entry.width * rh) / rw), context).toBeLessThanOrEqual(1)
          }
          if (entry === src && h) expect(Number(h), context).toBe(image.height)
        }
      }
    }
  })
})
