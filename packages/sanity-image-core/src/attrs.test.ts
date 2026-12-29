import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import type { MockInstance } from 'vite-plus/test'
import type { SanityImage } from './attrs.ts'
import { imageOptionNames } from './options.ts'

/** A landscape image, twice as wide as it is tall. */
const id = 'image-abc123-2000x1000-jpg'
const photo = { asset: { _ref: id } }
const svg = { asset: { _ref: 'image-abc123-200x100-svg' } }
const tiny = { asset: { _ref: 'image-abc123-120x120-png' } }
const url = 'https://cdn.sanity.io/images/p/d/abc123-2000x1000.jpg'

// Each warning only shows once, so load a new copy of the module for each test.
let attrsModule: typeof import('./attrs.ts')
let getImageAttrs: SanityImage['getImageAttrs']
let getSourceAttrs: SanityImage['getSourceAttrs']
let getImageUrl: SanityImage['getImageUrl']
let warn: MockInstance<typeof console.warn>

beforeEach(async () => {
  vi.resetModules()
  attrsModule = await import('./attrs.ts')
  ;({ getImageAttrs, getSourceAttrs, getImageUrl } = attrsModule.createSanityImage({
    projectId: 'p',
    dataset: 'd',
  }))
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  warn.mockRestore()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

const messages = () => warn.mock.calls.map(([message]) => String(message))

describe('createSanityImage', () => {
  it('uses the project for every image', () => {
    const expected = /^https:\/\/cdn\.sanity\.io\/images\/p\/d\/abc123-2000x1000\.jpg\?/
    for (const src of [photo, { asset: { _id: id } }]) {
      expect(getImageAttrs({ src })?.src).toMatch(expected)
      expect(getSourceAttrs({ src })?.srcset).toMatch(expected)
      expect(getImageUrl(src)).toMatch(expected)
    }
  })

  it('keeps projects apart', () => {
    const other = attrsModule.createSanityImage({ projectId: 'other', dataset: 'staging' })
    expect(other.getImageAttrs({ src: photo })?.src).toContain('/images/other/staging/')
    expect(getImageAttrs({ src: photo })?.src).toContain('/images/p/d/')
  })

  it('throws an error without a project', () => {
    const missing = undefined as unknown as string
    for (const options of [
      { projectId: missing, dataset: 'd' },
      { projectId: 'p', dataset: missing },
      { projectId: '', dataset: 'd' },
    ]) {
      expect(() => attrsModule.createSanityImage(options)).toThrow(
        'needs a `projectId` and a `dataset`',
      )
    }
  })

  describe('widths', () => {
    const create = (widths?: readonly number[]) =>
      attrsModule.createSanityImage({ projectId: 'p', dataset: 'd', widths })
    const widthsOf = (srcset?: string) => srcset?.match(/\d+(?=w(,|$))/g)?.map(Number)

    it('replaces the default srcset widths', () => {
      const images = create([400, 800, 1200])
      expect(widthsOf(images.getImageAttrs({ src: photo })?.srcset)).toEqual([400, 800, 1200])
      expect(widthsOf(images.getSourceAttrs({ src: photo })?.srcset)).toEqual([400, 800, 1200])
    })

    it('limits images without a size to the largest width', () => {
      expect(create([400, 800]).getImageAttrs({ src: photo })?.width).toBe(800)
      // Never larger than the original.
      expect(create([400, 4000]).getImageAttrs({ src: photo })?.width).toBe(2000)
    })

    it('keeps the width of an image, and twice that', () => {
      const attrs = create([400, 800]).getImageAttrs({ src: photo, width: 900 })
      expect(attrs?.width).toBe(900)
      expect(widthsOf(attrs?.srcset)).toEqual([400, 800, 900, 1800])
    })

    it('accepts any order, deduplicates, and does not mutate the input list', () => {
      const widths = [1200, 400, 800, 400]
      const attrs = create(widths).getImageAttrs({ src: photo })
      expect(attrs?.width).toBe(1200)
      expect(widthsOf(attrs?.srcset)).toEqual([400, 800, 1200])
      expect(widths).toEqual([1200, 400, 800, 400])
    })

    it('rounds decimals, and skips what isn’t a width', () => {
      const attrs = create([400.4, 0, -5, NaN, 800]).getImageAttrs({ src: photo })
      expect(widthsOf(attrs?.srcset)).toEqual([400, 800])
    })

    it('uses the defaults when undefined', () => {
      expect(create(undefined).getImageAttrs({ src: photo })).toEqual(getImageAttrs({ src: photo }))
    })

    it('throws when widths has no positive numbers', () => {
      for (const widths of [[], [0, -5, Number.NaN]]) {
        expect(() => create(widths)).toThrow('`widths` needs at least one positive number')
      }
    })
  })

  describe('quality', () => {
    const create = () =>
      attrsModule.createSanityImage({ projectId: 'p', dataset: 'd', quality: 80 })

    it('applies to every file of images that don’t set their own', () => {
      const attrs = create().getImageAttrs({ src: photo, width: 400 })
      expect(attrs?.src).toContain('&q=80&')
      expect(attrs?.srcset?.match(/&q=80&/g)).toHaveLength(attrs?.srcset?.split(', ').length ?? 0)
      expect(create().getSourceAttrs({ src: photo })?.srcset).toContain('&q=80&')
      expect(create().getImageUrl(photo, { width: 400 })).toContain('&q=80&')
    })

    it('is overridden by modifiers.q on an image, even 0', () => {
      expect(create().getImageAttrs({ src: photo, modifiers: { q: 60 } })?.src).toContain('&q=60&')
      expect(create().getImageAttrs({ src: photo, modifiers: { q: 0 } })?.src).toContain('&q=1&')
      expect(create().getSourceAttrs({ src: photo, modifiers: { q: 60 } })?.srcset).not.toContain(
        'q=80',
      )
      expect(create().getImageUrl(photo, { modifiers: { q: 60 } })).toContain('&q=60&')
    })

    it('is left to the CDN when neither is set', () => {
      expect(getImageAttrs({ src: photo })?.srcset).not.toContain('q=')
    })
  })
})

it('only reads its own options', () => {
  // Solid passes all its props, and tracks every prop that’s read.
  const read = new Set<string | symbol>()
  const props = new Proxy(
    { src: { asset: { _ref: id }, hotspot: { x: 0.2, y: 0.5 } }, class: 'x', id: 'y' },
    { get: (target, key, receiver) => (read.add(key), Reflect.get(target, key, receiver)) },
  )
  expect(getImageAttrs(props)).toBeDefined()
  expect(getSourceAttrs(props)).toBeDefined()
  expect(imageOptionNames).toEqual(expect.arrayContaining([...read]))
  expect(read).toContain('modifiers')
})

describe('getImageAttrs', () => {
  it('uses the crop, hotspot and alt of an image field', () => {
    const image = {
      _type: 'image',
      asset: { _ref: id, _type: 'reference' },
      crop: { _type: 'sanity.imageCrop', top: 0, bottom: 0, left: 0.25, right: 0 },
      hotspot: { _type: 'sanity.imageHotspot', x: 0.6, y: 0.5, width: 0.3, height: 0.3 },
      alt: 'From the field',
    }
    const attrs = getImageAttrs({ src: image, width: 500, height: 500 })
    // A 1000px square centred on x = 1200, inside the crop.
    expect(attrs).toMatchObject({
      src: 'https://cdn.sanity.io/images/p/d/abc123-2000x1000.jpg?auto=format&fit=crop&h=500&rect=700,0,1000,1000&w=500',
      width: 500,
      height: 500,
      alt: 'From the field',
    })
    expect(warn).not.toHaveBeenCalled()
  })

  it('is lazy and async by default, with auto sizes when sizes is omitted', () => {
    expect(getImageAttrs({ src: photo, alt: 'A' })).toMatchObject({
      alt: 'A',
      sizes: 'auto, 100vw',
      loading: 'lazy',
      decoding: 'async',
      fetchpriority: undefined,
      width: 2000,
      height: 1000,
    })
  })

  it('uses explicit sizes as-is', () => {
    expect(getImageAttrs({ src: photo, alt: 'A', sizes: '400px' })?.sizes).toBe('400px')
    expect(getImageAttrs({ src: photo, alt: 'A', sizes: 'auto, 400px' })?.sizes).toBe('auto, 400px')
    expect(getImageAttrs({ src: photo, alt: 'A', sizes: '50vw', loading: 'eager' })?.sizes).toBe(
      '50vw',
    )
  })

  it('returns only img attributes, with src last', () => {
    const attrs = getImageAttrs({
      src: photo,
      alt: '',
      modifiers: { q: 50 },
      width: 800,
      height: 800,
    })!
    expect(Object.keys(attrs)).toEqual([
      'loading',
      'decoding',
      'fetchpriority',
      'sizes',
      'srcset',
      'width',
      'height',
      'alt',
      'src',
    ])
  })

  it('uses the alt option, then image.alt, then asset.altText, then an empty string', () => {
    const withField = { asset: { _id: id, altText: 'From asset' }, alt: 'From field' }
    const withAsset = { asset: { _id: id, altText: 'From asset' } }
    expect(getImageAttrs({ src: withField })?.alt).toBe('From field')
    expect(getImageAttrs({ src: withAsset })?.alt).toBe('From asset')
    expect(getImageAttrs({ src: withField, alt: 'Given' })?.alt).toBe('Given')
    expect(getImageAttrs({ src: withField, alt: null })?.alt).toBe('From field')
    expect(getImageAttrs({ src: withAsset, alt: null })?.alt).toBe('From asset')
    expect(getImageAttrs({ src: photo, alt: null })?.alt).toBe('')
    expect(getImageAttrs({ src: withField, alt: '' })?.alt).toBe('')
    expect(getImageAttrs({ src: withAsset, alt: '' })?.alt).toBe('')
    expect(getImageAttrs({ src: photo })?.alt).toBe('')
    expect(warn).not.toHaveBeenCalled()
  })

  it("ignores an image's alt that isn't text, such as translations", () => {
    for (const alt of [{ en: 'A', nl: 'B' }, [{ _key: 'en', value: 'A' }], null]) {
      expect(getImageAttrs({ src: { ...photo, alt }, alt: 'Given' })?.alt).toBe('Given')
      expect(getImageAttrs({ src: { ...photo, alt } })?.alt).toBe('')
    }
  })

  it("doesn't add auto to default sizes on eager images", () => {
    expect(getImageAttrs({ src: photo, loading: 'eager' })?.sizes).toBe('100vw')
    expect(getImageAttrs({ src: photo, width: 300, loading: 'eager' })?.sizes).toBe(
      'min(100vw, 300px)',
    )
  })

  it("sets default sizes from the image's width", () => {
    const sizes = (options: object) => getImageAttrs({ src: photo, ...options })?.sizes
    expect(sizes({ width: 300 })).toBe('auto, min(100vw, 300px)')
    expect(sizes({ height: 300 })).toBe('auto, min(100vw, 600px)')
    // The original is smaller than the requested size.
    expect(sizes({ width: 5000 })).toBe('auto, min(100vw, 2000px)')
    expect(sizes({})).toBe('auto, 100vw')
    expect(sizes({ sizes: '' })).toBe('auto, 100vw')
    expect(sizes({ sizes: '   ' })).toBe('auto, 100vw')
  })

  it('accepts numbers as strings', () => {
    const image = { src: photo }
    const fromNumbers = getImageAttrs({ ...image, width: 400, height: 300 })
    const fromStrings = getImageAttrs({ ...image, width: '400', height: '300' })
    expect(fromStrings).toEqual(fromNumbers)
    expect(fromStrings).toMatchObject({ width: 400, height: 300 })
  })

  it('ignores null options', () => {
    const empty = { width: null, height: null, sizes: null, modifiers: null }
    const attrs = getImageAttrs({ src: photo, ...(empty as object) })
    expect(attrs).toEqual(getImageAttrs({ src: photo }))
  })

  it('has no srcset or sizes for an SVG or a single-size image', () => {
    expect(getImageAttrs({ src: svg, width: 50 })).toMatchObject({
      srcset: undefined,
      sizes: undefined,
      width: 50,
      height: 25,
    })
    expect(getImageAttrs({ src: tiny })).toMatchObject({
      srcset: undefined,
      sizes: undefined,
      width: 120,
      height: 120,
    })
  })

  it("returns undefined without an image, and doesn't warn", () => {
    for (const src of [null, undefined, {}, { asset: null }, { asset: { _ref: null } }]) {
      expect(getImageAttrs({ src })).toBeUndefined()
    }
    expect(warn).not.toHaveBeenCalled()
  })

  it("ignores a width that isn't a number", () => {
    const image = { src: photo }
    const attrs = getImageAttrs({ ...image, width: '100%' as '100' })
    expect(attrs).toEqual(getImageAttrs(image))
  })
})

describe('getSourceAttrs', () => {
  it('returns only source attributes, using explicit sizes as-is without auto', () => {
    const attrs = getSourceAttrs({
      src: photo,
      width: 800,
      height: 800,
      sizes: '(min-width: 64rem) 400px, 100vw',
    })!
    expect(Object.keys(attrs)).toEqual(['srcset', 'sizes', 'width', 'height'])
    expect(attrs.sizes).toBe('(min-width: 64rem) 400px, 100vw')
    expect(attrs).toMatchObject({ width: 800, height: 800 })
    expect(attrs.srcset).toContain(' 800w')
  })

  it('defaults sizes without auto so source is valid in eager and lazy pictures', () => {
    expect(getSourceAttrs({ src: photo })?.sizes).toBe('100vw')
    expect(getSourceAttrs({ src: photo, width: 800 })?.sizes).toBe('min(100vw, 800px)')
    expect(getSourceAttrs({ src: photo, sizes: 'auto, 50vw' })?.sizes).toBe('auto, 50vw')
  })

  it("uses the file's URL as the srcset for an SVG or single-size image", () => {
    const svgAttrs = getSourceAttrs({ src: svg })
    expect(svgAttrs?.srcset).toMatch(/\.svg$/)
    expect(svgAttrs?.sizes).toBeUndefined()

    const tinyAttrs = getSourceAttrs({ src: tiny })
    expect(tinyAttrs?.srcset).toContain('?auto=format&w=120')
    expect(tinyAttrs?.sizes).toBeUndefined()
  })
})

describe('getImageUrl', () => {
  it('returns a single CDN URL matching getImageAttrs().src', () => {
    const og = getImageUrl(photo, {
      width: 1200,
      height: 630,
      modifiers: { bg: '#fff' },
    })
    expect(og).toBe(
      getImageAttrs({
        src: photo,
        width: 1200,
        height: 630,
        modifiers: { bg: '#fff' },
      })?.src,
    )
    expect(getImageUrl(photo)).toBe(getImageAttrs({ src: photo })?.src)
    expect(warn).not.toHaveBeenCalled()
  })

  it('uses the requested format instead of auto', () => {
    const params = (src: string) => Object.fromEntries(new URL(src).searchParams)
    const jpg = params(getImageUrl(photo, { width: 1200, height: 630, format: 'jpg' })!)
    expect(jpg).toMatchObject({ fm: 'jpg', w: '1200', h: '630' })
    expect(jpg).not.toHaveProperty('auto')
    expect(params(getImageUrl(photo, { width: 1200, height: 630 })!).auto).toBe('format')
  })

  it('returns undefined without a valid image', () => {
    expect(getImageUrl(null)).toBeUndefined()
    expect(getImageUrl({ asset: { _ref: '/logo.png' } })).toBeUndefined()
    expect(messages()).toEqual([expect.stringContaining('Skipped "/logo.png"')])
  })
})

describe('warnings', () => {
  it("warns when an asset ID isn't a valid Sanity image ID", () => {
    expect(getImageAttrs({ src: { asset: { _ref: '/logo.png' } } })).toBeUndefined()
    expect(getImageAttrs({ src: { asset: { _ref: 'image-bad' } } })).toBeUndefined()
    expect(messages()).toEqual([
      expect.stringContaining('Skipped "/logo.png": not a valid Sanity image asset ID.'),
      expect.stringContaining('Skipped "image-bad": not a valid Sanity image asset ID.'),
    ])
  })

  it('warns about URLs, and says what to use instead', () => {
    // The types don’t allow these.
    expect(getImageAttrs({ src: url as never })).toBeUndefined()
    expect(getImageAttrs({ src: { asset: { url: `${url}?w=1` } } as never })).toBeUndefined()
    expect(messages()).toEqual([
      expect.stringContaining(`Skipped "${url}": URLs aren't supported.`),
      expect.stringContaining(`Skipped "${url}?w=1": URLs aren't supported.`),
    ])
  })

  it('truncates long references such as data URIs', () => {
    const dataUri = `data:image/png;base64,${'A'.repeat(200)}`
    expect(getImageAttrs({ src: dataUri as never })).toBeUndefined()
    expect(messages()).toEqual([
      expect.stringContaining(`Skipped "${dataUri.slice(0, 120)}…": URLs aren't supported.`),
    ])
  })

  it('warns about an asset ID, and says how to pass it', () => {
    // The types don’t allow this.
    expect(getImageAttrs({ src: id as never })).toBeUndefined()
    expect(messages()).toEqual([
      expect.stringContaining(
        `Skipped "${id}": expected an image field, not an asset ID. Pass \`{ asset: { _ref: id } }\`.`,
      ),
    ])
  })

  it('warns about an asset without its image, without its ID, or passed as a string', () => {
    // The types don’t allow these.
    expect(getImageAttrs({ src: { _ref: id } as never })).toBeUndefined()
    expect(getImageAttrs({ src: { asset: { metadata: {} } } as never })).toBeUndefined()
    expect(getImageAttrs({ src: { asset: id } as never })).toBeUndefined()
    expect(getImageAttrs({ src: { asset: url } as never })).toBeUndefined()
    expect(messages()).toEqual([
      expect.stringContaining(`Skipped "${id}": expected an image field, not \`image.asset\`.`),
      expect.stringContaining('its `asset` has no `_id` or `_ref`'),
      expect.stringContaining(
        `Skipped "${id}": \`asset\` should be an object with \`_ref\` or \`_id\`, not a string.`,
      ),
      expect.stringContaining(`Skipped "${url}": URLs aren't supported.`),
    ])
  })

  it('warns only once per image', () => {
    for (let render = 0; render < 3; render++) getImageAttrs({ src: { asset: { _ref: '/a.png' } } })
    expect(warn).toHaveBeenCalledTimes(1)
    getImageAttrs({ src: { asset: { _ref: '/b.png' } } })
    expect(warn).toHaveBeenCalledTimes(2)
  })

  it("doesn't warn in production", () => {
    vi.stubEnv('NODE_ENV', 'production')
    getImageAttrs({ src: { asset: { _ref: '/logo.png' } } })
    expect(warn).not.toHaveBeenCalled()
  })

  it("works without `process`, and doesn't warn", () => {
    vi.stubGlobal('process', undefined)
    const attrs = getImageAttrs({ src: photo })
    getImageAttrs({ src: { asset: { _ref: '/logo.png' } } })
    expect(attrs).toBeDefined()
    expect(warn).not.toHaveBeenCalled()
  })
})
