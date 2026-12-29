// @vitest-environment happy-dom
import { act, useState } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { createSanityImage } from './index.tsx'
import type { ImageValue } from './index.tsx'

// Tells React that this is a test, so `act` works.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const photo = { asset: { _ref: 'image-abc123-2000x1000-jpg' } }
const other = { asset: { _ref: 'image-def456-1000x1000-jpg' } }
const svg = { asset: { _ref: 'image-ghi789-200x100-svg' } }

const { Image, Source } = createSanityImage({ projectId: 'p', dataset: 'd' })

let root: Root | undefined

async function render(element: React.ReactNode) {
  const container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => root!.render(element))
  return container
}

afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  document.body.innerHTML = ''
})

describe('Image in the browser', () => {
  it('sets src last, after other attributes', async () => {
    const container = await render(
      <Image src={photo} alt="" sizes="50vw" crossOrigin="anonymous" className="rounded" />,
    )
    const names = container.querySelector('img')!.getAttributeNames()
    expect(names).toEqual(expect.arrayContaining(['crossorigin', 'class']))
    expect(names.at(-1)).toBe('src')
    expect(names.indexOf('loading')).toBeLessThan(names.indexOf('srcset'))
    expect(names.indexOf('sizes')).toBeLessThan(names.indexOf('srcset'))
  })

  it('updates when its props change', async () => {
    let setImage: (image: ImageValue) => void = () => {}
    function Swap() {
      const [image, set] = useState<ImageValue>(photo)
      setImage = set
      return <Image src={image} alt="" sizes="50vw" />
    }
    const container = await render(<Swap />)
    expect(container.querySelector('img')!.getAttribute('src')).toContain('abc123')

    await act(async () => setImage(other))
    expect(container.querySelector('img')!.getAttribute('src')).toContain('def456')

    await act(async () => setImage(null))
    expect(container.querySelector('img')).toBeNull()
  })

  it('removes srcset, sizes and fetchpriority when switching to an SVG', async () => {
    let setState: (next: { image: ImageValue; priority?: 'high' | undefined }) => void = () => {}
    function Swap() {
      const [state, set] = useState<{ image: ImageValue; priority?: 'high' | undefined }>({
        image: photo,
        priority: 'high',
      })
      setState = set
      return <Image src={state.image} alt="" sizes="50vw" fetchPriority={state.priority} />
    }
    const container = await render(<Swap />)
    const img = container.querySelector('img')!
    expect(img.hasAttribute('srcset')).toBe(true)
    expect(img.hasAttribute('sizes')).toBe(true)
    expect(img.getAttribute('fetchpriority')).toBe('high')

    await act(async () => setState({ image: svg }))
    expect(img.hasAttribute('srcset')).toBe(false)
    expect(img.hasAttribute('sizes')).toBe(false)
    expect(img.hasAttribute('fetchpriority')).toBe(false)
    expect(img.getAttribute('src')).toContain('.svg')
  })

  it('forwards load and error event handlers', async () => {
    const onLoad = vi.fn()
    const onError = vi.fn()
    const container = await render(<Image src={photo} alt="" onLoad={onLoad} onError={onError} />)
    const img = container.querySelector('img')!
    await act(async () => {
      img.dispatchEvent(new Event('load'))
      img.dispatchEvent(new Event('error'))
    })
    expect(onLoad).toHaveBeenCalledTimes(1)
    expect(onError).toHaveBeenCalledTimes(1)
  })

  it('updates Source when its props change', async () => {
    let setState: (next: { image: ImageValue; media: string }) => void = () => {}
    function Swap() {
      const [state, set] = useState<{ image: ImageValue; media: string }>({
        image: photo,
        media: '(width >= 48rem)',
      })
      setState = set
      return (
        <picture>
          <Source media={state.media} src={state.image} width={800} sizes="50vw" />
          <Image src={photo} alt="" />
        </picture>
      )
    }
    const container = await render(<Swap />)
    const source = container.querySelector('source')!
    expect(source.getAttribute('srcset')).toContain('abc123')
    expect(source.getAttribute('media')).toBe('(width >= 48rem)')

    await act(async () => setState({ image: other, media: '(width >= 64rem)' }))
    expect(source.getAttribute('srcset')).toContain('def456')
    expect(source.getAttribute('media')).toBe('(width >= 64rem)')

    await act(async () => setState({ image: null, media: '(width >= 64rem)' }))
    expect(container.querySelector('source')).toBeNull()
  })

  it('passes the ref and other props to the img', async () => {
    let element: HTMLImageElement | null = null
    const container = await render(
      <Image src={photo} alt="" sizes="50vw" ref={(node) => void (element = node)} data-x="1" />,
    )
    expect(element).toBe(container.querySelector('img'))
    expect(container.querySelector('img')!.dataset.x).toBe('1')
  })

  it('hydrates without errors', async () => {
    const page = (
      <picture>
        <Source media="(width >= 48rem)" src={photo} width={1600} height={900} sizes="50vw" />
        <Image src={photo} alt="A" sizes="50vw" className="rounded" />
      </picture>
    )
    const container = document.createElement('div')
    container.innerHTML = renderToString(page)
    document.body.append(container)

    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const recoverable = vi.fn()
    await act(async () => {
      root = hydrateRoot(container, page, { onRecoverableError: recoverable })
    })
    expect(recoverable).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
    expect(container.querySelector('img')!.className).toBe('rounded')
    error.mockRestore()
  })
})
