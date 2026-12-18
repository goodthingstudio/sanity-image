import { execFileSync } from 'node:child_process'
import { hydrate, isServer, render } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { createComponent, createSignal, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { createSanityImage } from './index.ts'
import type { ImageValue } from './index.ts'

const photo = { asset: { _ref: 'image-abc123-2000x1000-jpg' } }
const other = { asset: { _ref: 'image-def456-1000x1000-jpg' } }

const { Image, Source } = createSanityImage({ projectId: 'p', dataset: 'd' })

let dispose: (() => void) | undefined

function mount(component: () => JSX.Element) {
  const container = document.createElement('div')
  document.body.append(container)
  dispose = render(component, container)
  flush()
  return container
}

afterEach(() => {
  dispose?.()
  dispose = undefined
  document.body.innerHTML = ''
})

it("uses Solid's browser build", () => {
  expect(isServer).toBe(false)
})

describe('Image in the browser', () => {
  it('sets src last, after other attributes', () => {
    const container = mount(() =>
      createComponent(Image, {
        src: photo,
        alt: '',
        sizes: '50vw',
        fetchpriority: 'high',
        class: 'rounded',
      }),
    )
    const names = container.querySelector('img')!.getAttributeNames()
    expect(names).toEqual(expect.arrayContaining(['fetchpriority', 'class']))
    expect(names.at(-1)).toBe('src')
    expect(names.indexOf('loading')).toBeLessThan(names.indexOf('srcset'))
    expect(names.indexOf('sizes')).toBeLessThan(names.indexOf('srcset'))
  })

  it('updates the same img when its props change', () => {
    const [image, setImage] = createSignal<ImageValue>(photo)
    const container = mount(() =>
      createComponent(Image, {
        get src() {
          return image()
        },
        alt: '',
        sizes: '50vw',
      }),
    )
    const img = container.querySelector('img')!
    expect(img.getAttribute('src')).toContain('abc123')

    setImage(other)
    flush()
    expect(container.querySelector('img')).toBe(img)
    expect(img.getAttribute('src')).toContain('def456')

    setImage(null)
    flush()
    expect(container.querySelector('img')).toBeNull()

    setImage(photo)
    flush()
    expect(container.querySelector('img')!.getAttribute('src')).toContain('abc123')
  })

  it.each([
    ['Image', Image as typeof Source, 'img'],
    ['Source', Source, 'source'],
  ])("doesn't rebuild the attributes of %s when another prop changes", (_, component, tag) => {
    const [name, setName] = createSignal('a')
    // `src` is read every time the attributes are built.
    let reads = 0
    const container = mount(() =>
      createComponent(component, {
        get src() {
          reads++
          return photo
        },
        media: 'print',
        sizes: '50vw',
        get class() {
          return name()
        },
      }),
    )
    const built = reads
    expect(built).toBeGreaterThan(0)
    setName('b')
    flush()
    expect(container.querySelector(tag)!.className).toBe('b')
    expect(reads).toBe(built)
  })

  it('passes the ref to the img', () => {
    let element: HTMLImageElement | undefined
    const container = mount(() =>
      createComponent(Image, {
        src: photo,
        alt: '',
        sizes: '50vw',
        ref: (node: HTMLImageElement) => void (element = node),
      }),
    )
    expect(element).toBe(container.querySelector('img'))
  })

  it('hydrates without errors, and keeps the same img', () => {
    // Render in a separate Node process, because these tests use Solid’s browser build.
    const html = execFileSync(
      process.execPath,
      [
        '--conditions=sanity-image-source',
        '--input-type=module',
        '--eval',
        `import { createComponent } from 'solid-js'
         import { renderToString } from '@solidjs/web'
         import { createSanityImage } from './src/index.ts'
         const { Image } = createSanityImage({ projectId: 'p', dataset: 'd' })
         const props = { src: ${JSON.stringify(photo)}, alt: 'A', sizes: '50vw', class: 'rounded' }
         console.log(renderToString(() => createComponent(Image, props)))`,
      ],
      { cwd: `${import.meta.dirname}/..`, encoding: 'utf8' },
    ).trim()

    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const img = container.querySelector('img')!
    expect(img).not.toBeNull()

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    // Solid’s `HydrationScript` normally sets this up.
    ;(globalThis as { _$HY?: object })._$HY = {
      events: [],
      completed: new WeakSet(),
      r: {},
      fe() {},
    }

    const [image, setImage] = createSignal(photo)
    dispose = hydrate(
      () =>
        createComponent(Image, {
          get src() {
            return image()
          },
          alt: 'A',
          sizes: '50vw',
          class: 'rounded',
        }),
      container,
    )
    flush()
    expect(container.querySelectorAll('img')).toHaveLength(1)
    expect(container.querySelector('img')).toBe(img)
    expect(warn).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()

    setImage(other)
    flush()
    expect(img.getAttribute('src')).toContain('def456')
    warn.mockRestore()
    error.mockRestore()
  })
})
