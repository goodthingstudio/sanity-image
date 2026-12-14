import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import type { MockInstance } from 'vite-plus/test'
import type { ImageValue } from './image.ts'
import type { PlaceholderOptions } from './options.ts'

const id = 'image-abc123-2000x1000-jpg'
const lqip = 'data:image/jpeg;base64,/9j/2wBD+A=='
const png = 'data:image/png;base64,iVBORw0KGgo='
const asset = { _id: id, metadata: { lqip, isOpaque: true } }

// Each warning only shows once, so load a new copy of the module for each test.
let core: typeof import('./index.ts')
let warn: MockInstance<typeof console.warn>

beforeEach(async () => {
  vi.resetModules()
  core = await import('./index.ts')
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => warn.mockRestore())

/** Splits the background into the decoded SVG and its position. */
function read(image: ImageValue, options?: PlaceholderOptions) {
  const background = core.getPlaceholder(image, options)
  const [, svg, position] =
    /^url\(data:image\/svg\+xml,([^\s"'()<>#]+)\) (\S+ \S+) \/ cover no-repeat$/.exec(
      background ?? '',
    ) ?? []
  return { svg: decodeURIComponent(svg ?? ''), position }
}

describe('getPlaceholder', () => {
  it('shows the preview at the size of the original', () => {
    const { svg, position } = read({ asset })
    expect(svg).toContain('viewBox="0 0 2000 1000"')
    expect(svg).toContain(`width="2000" height="1000" preserveAspectRatio="none" href="${lqip}"`)
    expect(svg).toContain('stdDeviation="50"')
    expect(position).toBe('50% 50%')
    expect(warn).not.toHaveBeenCalled()
  })

  it('is cut to the same area as the image', () => {
    const { getImageUrl } = core.createSanityImage({ projectId: 'p', dataset: 'd' })
    const src = { asset, crop: { left: 0.2, top: 0.1 }, hotspot: { x: 0.7, y: 0.4 } }
    for (const size of [{}, { width: 300 }, { width: 400, height: 400 }]) {
      const rect = new URL(getImageUrl(src, size)!).searchParams.get('rect')!
      expect(read(src, size).svg).toContain(`viewBox="${rect.replaceAll(',', ' ')}"`)
    }
  })

  it('has the same position as getObjectPosition', () => {
    const src = { asset, crop: { left: 0.2 }, hotspot: { x: 0.25, y: 0.6 } }
    for (const options of [{}, { width: 800, height: 800 }, { modifiers: { flip: 'h' } }] as const)
      expect(read(src, options).position).toBe(core.getObjectPosition(src, options))
  })

  it('is flipped with the image, inside the crop', () => {
    const flip = (value: 'h' | 'v' | 'hv') =>
      read({ asset, crop: { left: 0.2, top: 0.1 } }, { modifiers: { flip: value } }).svg
    // The region starts at 400, 100 and is 1600 by 900.
    expect(flip('h')).toContain('transform="translate(2400 0) scale(-1 1)"')
    expect(flip('v')).toContain('transform="translate(0 1100) scale(1 -1)"')
    expect(flip('hv')).toContain('transform="translate(2400 1100) scale(-1 -1)"')
  })

  it('is grey for a grey image', () => {
    expect(read({ asset }, { modifiers: { sat: -100 } }).svg).toContain('type="saturate"')
    expect(read({ asset }).svg).not.toContain('type="saturate"')
  })

  it('returns undefined for a transparent image or an SVG', () => {
    const transparent = { _id: id, metadata: { lqip, isOpaque: false } }
    expect(core.getPlaceholder({ asset: transparent })).toBeUndefined()
    const svg = { ...asset, _id: 'image-abc123-200x100-svg' }
    expect(core.getPlaceholder({ asset: svg })).toBeUndefined()
  })

  it('only trusts a JPEG to be opaque without isOpaque', () => {
    const get = (metadata: object) => core.getPlaceholder({ asset: { _id: id, metadata } })
    expect(get({ lqip })).toBeDefined()
    expect(get({ lqip: png, isOpaque: true })).toBeDefined()
    // The image has no `isOpaque`.
    expect(get({ lqip: png, isOpaque: null })).toBeUndefined()
    expect(warn).not.toHaveBeenCalled()
    // The query doesn’t include it.
    expect(get({ lqip: png })).toBeUndefined()
    expect(warn).toHaveBeenCalledTimes(1)
  })

  it('only blurs the part that shows', () => {
    // Safari draws nothing if the blurred area is too large.
    const crop = { left: 0.4, right: 0.4, top: 0, bottom: 0.5 }
    expect(read({ asset, crop }).svg).toContain(
      'filterUnits="userSpaceOnUse" x="800" y="0" width="400" height="500"',
    )
  })

  it("returns undefined without an image or a preview, and doesn't warn", () => {
    for (const src of [
      null,
      undefined,
      {},
      { asset: null },
      { asset: { _id: id, metadata: null } },
      { asset: { _id: id, metadata: { lqip: null } } },
    ]) {
      expect(core.getPlaceholder(src)).toBeUndefined()
    }
    expect(warn).not.toHaveBeenCalled()
  })

  it("warns if the query doesn't include the preview", () => {
    for (const src of [{ asset: { _ref: id } }, { asset: { _id: id, metadata: {} } }])
      expect(core.getPlaceholder(src)).toBeUndefined()
    expect(warn.mock.calls).toEqual([
      [
        `[sanity-image] No placeholder for "${id}": query its preview with \`asset->{ _id, metadata { lqip, isOpaque } }\`.`,
      ],
    ])
  })

  it("ignores a preview that isn't base64 image data", () => {
    for (const unsafe of ['https://example.com/a.jpg', `${lqip}"/><script>`, `${lqip}) red`]) {
      const src = { asset: { _id: id, metadata: { lqip: unsafe } } }
      expect(core.getPlaceholder(src)).toBeUndefined()
    }
  })
})
