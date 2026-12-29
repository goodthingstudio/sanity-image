import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vite-plus/test'
import { createSanityImage } from './index.tsx'

const photo = { asset: { _ref: 'image-abc123-2000x1000-jpg' } }

const { Image, Source, getImageAttrs, getSourceAttrs, getImageUrl } = createSanityImage({
  projectId: 'p',
  dataset: 'd',
})

/** Gets the attributes of the first `tag` in the HTML. */
function attrsOf(html: string, tag: string): Record<string, string> {
  const element = new RegExp(`<${tag}\\b([^>]*)>`).exec(html)?.[1] ?? ''
  return Object.fromEntries([...element.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v]))
}

describe('Image', () => {
  it('renders a responsive img with React attribute names', () => {
    const html = renderToStaticMarkup(
      <Image
        src={photo}
        alt="A"
        width={800}
        height={800}
        sizes="50vw"
        loading="eager"
        fetchPriority="high"
      />,
    )
    const attrs = attrsOf(html, 'img')
    expect(attrs).toMatchObject({
      alt: 'A',
      loading: 'eager',
      fetchPriority: 'high',
      sizes: '50vw',
      width: '800',
      height: '800',
    })
    expect(attrs.srcSet).toContain(' 320w')
  })

  it('defaults to auto sizes when lazy and sizes is omitted', () => {
    const html = renderToStaticMarkup(<Image src={photo} alt="A" width={800} height={800} />)
    expect(attrsOf(html, 'img').sizes).toBe('auto, min(100vw, 800px)')
  })

  it('is preloaded by React when eager with a high priority', () => {
    const html = renderToStaticMarkup(
      <Image src={photo} alt="" sizes="100vw" loading="eager" fetchPriority="high" />,
    )
    expect(attrsOf(html, 'link')).toMatchObject({
      rel: 'preload',
      as: 'image',
      imageSizes: '100vw',
    })
  })

  it('only passes other props to the img', () => {
    const html = renderToStaticMarkup(
      <Image
        src={photo}
        alt=""
        sizes="50vw"
        className="rounded"
        data-test="x"
        modifiers={{ q: 50 }}
      />,
    )
    const attrs = attrsOf(html, 'img')
    expect(attrs).toMatchObject({ class: 'rounded', 'data-test': 'x' })
    expect(attrs).not.toHaveProperty('modifiers')
    expect(attrs.src).toContain('q=50')
  })

  it('renders nothing without an image', () => {
    expect(renderToStaticMarkup(<Image src={null} alt="" />)).toBe('')
  })
})

describe('Source', () => {
  it('renders a source in a picture', () => {
    const html = renderToStaticMarkup(
      <picture>
        <Source media="(width >= 48rem)" src={photo} width={1600} height={900} sizes="50vw" />
        <Image src={photo} alt="" sizes="100vw" />
      </picture>,
    )
    expect(attrsOf(html, 'source')).toMatchObject({
      media: '(width &gt;= 48rem)',
      sizes: '50vw',
      width: '1600',
      height: '900',
    })
    expect(attrsOf(html, 'source').srcSet).toContain(' 1600w')
  })

  it('only passes other props to the source, and never replaces its srcset', () => {
    const props = { src: photo, media: 'print', modifiers: { q: 50 }, id: 'x', srcSet: 'x.jpg' }
    const attrs = attrsOf(renderToStaticMarkup(<Source {...props} />), 'source')
    expect(Object.keys(attrs).sort()).toEqual(
      ['height', 'id', 'media', 'sizes', 'srcSet', 'width'].sort(),
    )
    expect(attrs.srcSet).toContain('q=50')
  })

  it('renders nothing without an image', () => {
    expect(renderToStaticMarkup(<Source src={null} media="print" />)).toBe('')
  })
})

describe('getImageAttrs', () => {
  const options = { src: photo, alt: 'A', sizes: '50vw', fetchPriority: 'high' } as const

  it('returns the same attributes as Image, with React names', () => {
    const attrs = getImageAttrs(options)!
    expect(attrs).toMatchObject({ alt: 'A', fetchPriority: 'high', sizes: '50vw' })
    expect(attrs.srcSet).toContain(' 320w')
    expect(attrs).not.toHaveProperty('srcset')
    expect(attrs).not.toHaveProperty('fetchpriority')
    expect(Object.keys(attrs).at(-1)).toBe('src')
    const [img, image] = [<img {...attrs} />, <Image {...options} />].map((element) =>
      attrsOf(renderToStaticMarkup(element), 'img'),
    )
    expect(image).toEqual(img)
    expect(Object.keys(image!).at(-1)).toBe('src')
  })

  it('returns undefined without an image', () => {
    expect(getImageAttrs({ src: null })).toBeUndefined()
  })
})

describe('getSourceAttrs and getImageUrl', () => {
  it('returns source attributes with React srcSet name', () => {
    const attrs = getSourceAttrs({ src: photo, width: 1600, height: 900, sizes: '50vw' })!
    expect(attrs).toMatchObject({ sizes: '50vw', width: 1600, height: 900 })
    expect(attrs.srcSet).toContain(' 1600w')
    expect(attrs).not.toHaveProperty('srcset')
    expect(getSourceAttrs({ src: null })).toBeUndefined()
  })

  it('returns a single URL for an image', () => {
    expect(getImageUrl(photo, { width: 1200, height: 630 })).toBe(
      getImageAttrs({ src: photo, alt: '', width: 1200, height: 630 })?.src,
    )
    expect(getImageUrl(photo, { width: 1200, height: 630, format: 'jpg' })).toContain('fm=jpg')
    expect(getImageUrl(null)).toBeUndefined()
  })
})
