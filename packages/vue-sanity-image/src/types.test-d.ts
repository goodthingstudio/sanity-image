/**
 * Type tests, checked by `vp check`. It fails if a line marked `@ts-expect-error` has no error.
 * Only covers what’s specific to this package. The shared options are tested in `sanity-image-core`.
 */
import { expectTypeOf } from 'vite-plus/test'
import { h } from 'vue'
import { createSanityImage, getImageDimensions } from './index.ts'
import type {
  ImageAttrs,
  ImageDimensions,
  SanityImageOptions,
  SourceAttrs,
  SourceProps,
} from './index.ts'

const project: SanityImageOptions = { projectId: 'p', dataset: 'd' }
const { Image, Source, getImageAttrs, getSourceAttrs, getImageUrl } = createSanityImage(project)

// The props’ types come from the core options. These check that the components use them.
h(Image, { src: null, sizes: '400px', class: 'rounded' })
h(Image, { src: null, width: 400, height: '300' })
h(Image, { src: { asset: { _ref: null }, crop: null, hotspot: null } })
// @ts-expect-error: only pixels are allowed.
h(Image, { src: null, width: '100%' })
// @ts-expect-error: `src` is required.
h(Image, {})
// @ts-expect-error: the component sets `srcset`.
h(Image, { src: null, srcset: 'x.jpg 1x' })
// @ts-expect-error: an `<img>` has no content.
h(Image, { src: null, innerHTML: '' })
// @ts-expect-error: an `<img>` has no content.
h(Image, { src: null, innerText: '' })
// @ts-expect-error: an `<img>` has no content.
h(Image, { src: null, textContent: '' })

// Other `<img>` attributes are allowed, with Vue’s types.
h(Image, { src: null, crossorigin: 'anonymous', id: 'hero', fetchpriority: 'high' })
// @ts-expect-error: only `'anonymous'`, `'use-credentials'` or `''`.
h(Image, { src: null, crossorigin: 'everyone' })

h(Source, { src: null, media: '(width >= 48rem)', sizes: '50vw' })
// Other `<source>` attributes are allowed.
export const props: SourceProps = { src: null, media: 'print', id: 'wide' }
// @ts-expect-error: `media` is required.
h(Source, { src: null })
// @ts-expect-error: the component sets `srcset`.
h(Source, { src: null, media: 'print', srcset: 'x.jpg 1x' })
// @ts-expect-error: a `<source>` has no content.
h(Source, { src: null, media: 'print', innerHTML: '' })
// @ts-expect-error: a `<source>` has no content.
h(Source, { src: null, media: 'print', innerText: '' })
// @ts-expect-error: a `<source>` has no content.
h(Source, { src: null, media: 'print', textContent: '' })

// Helper return types.
expectTypeOf(getImageAttrs({ src: null, fetchpriority: 'high' })).toEqualTypeOf<
  ImageAttrs | undefined
>()
expectTypeOf(getSourceAttrs({ src: null })).toEqualTypeOf<SourceAttrs | undefined>()
expectTypeOf(getImageUrl(null, { width: 1200, format: 'jpg' })).toEqualTypeOf<string | undefined>()
expectTypeOf(getImageDimensions(null)).toEqualTypeOf<ImageDimensions | undefined>()
// @ts-expect-error: only image options are allowed.
getImageAttrs({ src: null, class: 'rounded' })
