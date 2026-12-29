import { describe, expect, it, vi } from 'vite-plus/test'
import { createSSRApp, h } from 'vue'
import type { Component } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createSanityImage } from './index.ts'

const photo = { asset: { _ref: 'image-abc123-2000x1000-jpg' } }

const { Image, Source, getImageAttrs, getSourceAttrs, getImageUrl } = createSanityImage({
  projectId: 'p',
  dataset: 'd',
})

function render(component: Component) {
  return renderToString(createSSRApp(component))
}

/** Gets the attributes of the first `tag` in the HTML. */
function attrsOf(html: string, tag: string): Record<string, string> {
  const element = new RegExp(`<${tag}\\b([^>]*)>`).exec(html)?.[1] ?? ''
  return Object.fromEntries([...element.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v]))
}

describe('Image', () => {
  it('renders a responsive img', async () => {
    const html = await render(() =>
      h(Image, { src: photo, alt: 'A', width: 800, height: 800, sizes: '50vw' }),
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
  })

  it('defaults to auto sizes when lazy and sizes is omitted', async () => {
    const html = await render(() => h(Image, { src: photo, alt: 'A', width: 800, height: 800 }))
    expect(attrsOf(html, 'img').sizes).toBe('auto, min(100vw, 800px)')
  })

  it('passes loading options and other attributes to the img', async () => {
    const html = await render(() =>
      h(Image, {
        src: photo,
        alt: '',
        sizes: '50vw',
        loading: 'eager',
        fetchpriority: 'high',
        class: 'rounded',
      }),
    )
    expect(attrsOf(html, 'img')).toMatchObject({
      loading: 'eager',
      fetchpriority: 'high',
      sizes: '50vw',
      class: 'rounded',
    })
  })

  it('accepts numbers as strings, without a warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const fromNumbers = await render(() =>
      h(Image, { src: photo, alt: '', width: 400, height: 300 }),
    )
    const fromStrings = await render(() =>
      h(Image, { src: photo, alt: '', width: '400', height: '300' }),
    )
    expect(attrsOf(fromStrings, 'img')).toMatchObject({ width: '400', height: '300' })
    expect(attrsOf(fromNumbers, 'img')).toMatchObject({ width: '400', height: '300' })
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('only passes other attributes to the img', async () => {
    const props = { src: photo, alt: '', class: 'rounded', 'data-test': 'x', modifiers: { q: 50 } }
    const attrs = attrsOf(await render(() => h(Image, props)), 'img')
    expect(attrs).toMatchObject({ class: 'rounded', 'data-test': 'x' })
    expect(attrs).not.toHaveProperty('modifiers')
    expect(attrs.src).toContain('q=50')
  })

  it('renders nothing without an image', async () => {
    expect(await render(() => h(Image, { src: null, alt: '' }))).toBe('<!---->')
  })
})

describe('Source', () => {
  it('renders a source with media', async () => {
    const html = await render(() =>
      h('picture', [
        h(Source, {
          media: '(width >= 48rem)',
          src: photo,
          width: 1600,
          height: 900,
          sizes: '50vw',
        }),
        h(Image, { src: photo, alt: '', sizes: '100vw' }),
      ]),
    )
    expect(attrsOf(html, 'source')).toMatchObject({
      media: '(width &gt;= 48rem)',
      sizes: '50vw',
      width: '1600',
      height: '900',
    })
    expect(attrsOf(html, 'source').srcset).toContain(' 1600w')
  })

  it('only passes other attributes to the source, and never replaces its srcset', async () => {
    const props = { src: photo, media: 'print', modifiers: { q: 50 }, id: 'x', srcset: 'x.jpg' }
    const attrs = attrsOf(await render(() => h(Source, props as never)), 'source')
    expect(Object.keys(attrs).sort()).toEqual(
      ['height', 'id', 'media', 'sizes', 'srcset', 'width'].sort(),
    )
    expect(attrs.srcset).toContain('q=50')
  })

  it('renders nothing without an image', async () => {
    const html = await render(() => h(Source, { src: null, media: 'print' }))
    expect(html).toBe('<!---->')
  })
})

describe('getImageAttrs, getSourceAttrs and getImageUrl', () => {
  it('returns the same attributes as Image', async () => {
    const options = { src: photo, alt: 'A', sizes: '50vw' }
    const html = await render(() => h('img', getImageAttrs(options)))
    expect(html).toBe(await render(() => h(Image, options)))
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
