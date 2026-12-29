// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { App, Component } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createSanityImage } from './index.ts'
import type { ImageValue } from './index.ts'

const photo = { asset: { _ref: 'image-abc123-2000x1000-jpg' } }
const other = { asset: { _ref: 'image-def456-1000x1000-jpg' } }
const svg = { asset: { _ref: 'image-ghi789-200x100-svg' } }

const { Image, Source } = createSanityImage({ projectId: 'p', dataset: 'd' })

let mounted: App | undefined

function mount(component: Component) {
  const container = document.createElement('div')
  mounted = createApp(component)
  mounted.mount(container)
  return container
}

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  document.body.innerHTML = ''
})

describe('Image in the browser', () => {
  it('sets src last, after other attributes', () => {
    const container = mount(() =>
      h(Image, {
        src: photo,
        alt: '',
        sizes: '50vw',
        fetchpriority: 'high',
        crossorigin: 'anonymous',
        class: 'rounded',
      }),
    )
    const names = container.querySelector('img')!.getAttributeNames()
    expect(names).toEqual(expect.arrayContaining(['fetchpriority', 'crossorigin', 'class']))
    expect(names.at(-1)).toBe('src')
    expect(names.indexOf('loading')).toBeLessThan(names.indexOf('srcset'))
    expect(names.indexOf('sizes')).toBeLessThan(names.indexOf('srcset'))
  })

  it('updates when its props change', async () => {
    const image = ref(photo)
    const size = ref<number | undefined>(undefined)
    const container = mount(() =>
      h(Image, {
        src: image.value,
        alt: '',
        sizes: '50vw',
        width: size.value,
        height: size.value,
      }),
    )
    const img = () => container.querySelector('img')!

    expect(img().getAttribute('src')).toContain('abc123')
    image.value = other
    await nextTick()
    expect(img().getAttribute('src')).toContain('def456')

    size.value = 800
    image.value = photo
    await nextTick()
    expect(img().getAttribute('src')).toContain('abc123')
    expect(img().getAttribute('width')).toBe('800')
    expect(img().getAttribute('height')).toBe('800')
  })

  it('appears and disappears with its image', async () => {
    const image = ref<ImageValue>(null)
    const container = mount(() => h(Image, { src: image.value, alt: '', sizes: '50vw' }))
    expect(container.querySelector('img')).toBeNull()
    image.value = photo
    await nextTick()
    expect(container.querySelector('img')).not.toBeNull()
    image.value = null
    await nextTick()
    expect(container.querySelector('img')).toBeNull()
  })

  it('removes srcset, sizes and fetchpriority when switching to an SVG', async () => {
    const image = ref<ImageValue>(photo)
    const priority = ref<'high' | undefined>('high')
    const container = mount(() =>
      h(Image, { src: image.value, alt: '', sizes: '50vw', fetchpriority: priority.value }),
    )
    const img = container.querySelector('img')!
    expect(img.hasAttribute('srcset')).toBe(true)
    expect(img.hasAttribute('sizes')).toBe(true)
    expect(img.getAttribute('fetchpriority')).toBe('high')

    image.value = svg
    priority.value = undefined
    await nextTick()
    expect(img.hasAttribute('srcset')).toBe(false)
    expect(img.hasAttribute('sizes')).toBe(false)
    expect(img.hasAttribute('fetchpriority')).toBe(false)
    expect(img.getAttribute('src')).toContain('.svg')
  })

  it('forwards load and error event listeners', () => {
    const onLoad = vi.fn()
    const onError = vi.fn()
    const container = mount(() => h(Image, { src: photo, alt: '', onLoad, onError }))
    const img = container.querySelector('img')!
    img.dispatchEvent(new Event('load'))
    img.dispatchEvent(new Event('error'))
    expect(onLoad).toHaveBeenCalledTimes(1)
    expect(onError).toHaveBeenCalledTimes(1)
  })

  it('updates Source when its props change', async () => {
    const image = ref<ImageValue>(photo)
    const media = ref('(width >= 48rem)')
    const container = mount(() =>
      h('picture', [
        h(Source, { media: media.value, src: image.value, width: 800, sizes: '50vw' }),
        h(Image, { src: photo, alt: '' }),
      ]),
    )
    const source = container.querySelector('source')!
    expect(source.getAttribute('srcset')).toContain('abc123')
    expect(source.getAttribute('media')).toBe('(width >= 48rem)')

    image.value = other
    media.value = '(width >= 64rem)'
    await nextTick()
    expect(source.getAttribute('srcset')).toContain('def456')
    expect(source.getAttribute('media')).toBe('(width >= 64rem)')

    image.value = null
    await nextTick()
    expect(container.querySelector('source')).toBeNull()
  })

  it("doesn't rebuild attributes when only pass-through attributes change", async () => {
    let reads = 0
    const tracked = {
      get asset() {
        reads++
        return photo.asset
      },
    }
    const cls = ref('a')
    const container = mount(() => h(Image, { src: tracked, alt: '', class: cls.value }))
    const built = reads
    expect(built).toBeGreaterThan(0)
    cls.value = 'b'
    await nextTick()
    expect(container.querySelector('img')!.className).toBe('b')
    expect(reads).toBe(built)
  })

  it('hydrates without errors', async () => {
    const component = () =>
      h('picture', [
        h(Source, {
          media: '(width >= 48rem)',
          src: photo,
          width: 1600,
          height: 900,
          sizes: '50vw',
        }),
        h(Image, { src: photo, alt: 'A', sizes: '50vw', class: 'rounded' }),
      ])
    const container = document.createElement('div')
    container.innerHTML = await renderToString(createSSRApp(component))

    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    mounted = createSSRApp(component)
    mounted.config.warnHandler = (message) => console.warn(message)
    mounted.mount(container)

    expect(warn).not.toHaveBeenCalled()
    expect(error).not.toHaveBeenCalled()
    expect(container.querySelector('img')!.className).toBe('rounded')
    warn.mockRestore()
    error.mockRestore()
  })
})
