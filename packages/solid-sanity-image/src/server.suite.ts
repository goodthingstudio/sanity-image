import { isServer, renderToString } from '@solidjs/web'
import { createComponent } from 'solid-js'
import { describe, expect, it } from 'vite-plus/test'
import type { SanityImage, SanityImageOptions } from './types.ts'

const photo = { asset: { _ref: 'image-abc123-2000x1000-jpg' } }

/** Gets the attributes of the first `tag` in the HTML. */
function attrsOf(html: string, tag: string): Record<string, string> {
  const element = new RegExp(`<${tag}\\b([^>]*)>`).exec(html)?.[1] ?? ''
  return Object.fromEntries([...element.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v]))
}

export function defineServerTests(createSanityImage: (options: SanityImageOptions) => SanityImage) {
  const { Image, Source, getImageAttrs, getSourceAttrs, getImageUrl } = createSanityImage({
    projectId: 'p',
    dataset: 'd',
  })

  it("uses Solid's server build", () => {
    expect(isServer).toBe(true)
  })

  describe('Image', () => {
    it('renders a responsive img, with src last', () => {
      const html = renderToString(() =>
        createComponent(Image, {
          src: photo,
          alt: 'A',
          width: 800,
          height: 800,
          sizes: '50vw',
        }),
      )
      const attrs = attrsOf(html, 'img')
      expect(attrs).toMatchObject({
        alt: 'A',
        loading: 'lazy',
        sizes: '50vw',
        width: '800',
        height: '800',
      })
      expect(attrs.srcset).toContain(' 320w')
      expect(Object.keys(attrs).at(-1)).toBe('src')
    })

    it('defaults to auto sizes when lazy and sizes is omitted', () => {
      const html = renderToString(() =>
        createComponent(Image, { src: photo, alt: 'A', width: 800, height: 800 }),
      )
      expect(attrsOf(html, 'img').sizes).toBe('auto, min(100vw, 800px)')
    })

    it('only passes other props to the img', () => {
      const html = renderToString(() =>
        createComponent(Image, {
          src: photo,
          alt: '',
          sizes: '50vw',
          class: 'rounded',
          modifiers: { q: 50 },
        }),
      )
      const attrs = attrsOf(html, 'img')
      expect(attrs.class).toBe('rounded')
      expect(attrs).not.toHaveProperty('modifiers')
      expect(attrs.src).toContain('q=50')
    })

    it('renders nothing without an image', () => {
      const html = renderToString(() => createComponent(Image, { src: null, alt: '' }))
      expect(html).not.toContain('<img')
    })
  })

  describe('Source', () => {
    it('renders a source with media', () => {
      const html = renderToString(() =>
        createComponent(Source, {
          media: '(width >= 48rem)',
          src: photo,
          width: 1600,
          height: 900,
          sizes: '50vw',
        }),
      )
      expect(html).toMatch(/^<source\b/)
      expect(html).toContain('sizes="50vw"')
      expect(html).toContain('media="(width >= 48rem)"')
      expect(html).toContain(' 1600w')
    })

    it('only passes other props to the source, and never replaces its srcset', () => {
      const props = { src: photo, media: 'print', modifiers: { q: 50 }, id: 'x', srcset: 'x.jpg' }
      const attrs = attrsOf(
        renderToString(() => createComponent(Source, props)),
        'source',
      )
      expect(Object.keys(attrs).sort()).toEqual(
        ['height', 'id', 'media', 'sizes', 'srcset', 'width'].sort(),
      )
      expect(attrs.srcset).toContain('q=50')
    })

    it('renders nothing without an image', () => {
      const props = { src: null, media: 'print' }
      expect(renderToString(() => createComponent(Source, props))).not.toContain('<source')
    })
  })

  describe('getImageAttrs, getSourceAttrs and getImageUrl', () => {
    it('returns the same attributes as Image', () => {
      const options = { src: photo, alt: 'A', sizes: '50vw' }
      const html = renderToString(() => createComponent(Image, options))
      const { src, srcset } = attrsOf(html.replaceAll('&amp;', '&'), 'img')
      expect(getImageAttrs(options)).toMatchObject({ src, srcset })
      expect(getImageAttrs({ src: null })).toBeUndefined()
    })

    it('returns source attributes and single URLs', () => {
      const source = getSourceAttrs({ src: photo, width: 1600, height: 900, sizes: '50vw' })!
      expect(source).toMatchObject({ sizes: '50vw', width: 1600, height: 900 })
      expect(source.srcset).toContain(' 1600w')
      expect(getSourceAttrs({ src: null })).toBeUndefined()

      expect(getImageUrl(photo, { width: 1200, height: 630 })).toBe(
        getImageAttrs({ src: photo, alt: '', width: 1200, height: 630 })?.src,
      )
      expect(getImageUrl(photo, { width: 1200, height: 630, format: 'jpg' })).toContain('fm=jpg')
      expect(getImageUrl(null)).toBeUndefined()
    })
  })
}
