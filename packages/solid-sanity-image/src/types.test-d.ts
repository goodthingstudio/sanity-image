/**
 * Type tests, checked by `vp check`. It fails if a line marked `@ts-expect-error` has no error.
 * Only covers what’s specific to this package. The shared options are tested in `sanity-image-core`.
 */
import { expectTypeOf } from 'vite-plus/test'
import { createSanityImage, getImageDimensions } from './index.ts'
import type { ImageAttrs, ImageDimensions, SanityImageOptions, SourceAttrs } from './index.ts'

const project: SanityImageOptions = { projectId: 'p', dataset: 'd' }
const { Image, Source, getImageAttrs, getSourceAttrs, getImageUrl } = createSanityImage(project)

Image({ src: null, sizes: '50vw', class: 'rounded', fetchpriority: 'high' })
Image({
  src: null,
  ref: (node) => {
    expectTypeOf(node).toEqualTypeOf<HTMLImageElement>()
  },
})
// @ts-expect-error: the component sets `srcset`.
Image({ src: null, srcset: 'x.jpg 1x' })
// @ts-expect-error: `src` is required.
Image({})
// @ts-expect-error: an `<img>` has no content.
Image({ src: null, children: 'text' })
// @ts-expect-error: an `<img>` has no content.
Image({ src: null, innerHTML: '' })
// @ts-expect-error: an `<img>` has no content.
Image({ src: null, textContent: '' })

Source({ src: null, media: '(width >= 48rem)', sizes: '50vw' })
// @ts-expect-error: `media` is required.
Source({ src: null })
// @ts-expect-error: the component sets `srcset`.
Source({ src: null, media: 'print', srcset: 'x.jpg 1x' })
// @ts-expect-error: a `<source>` has no content.
Source({ src: null, media: 'print', children: 'text' })
// @ts-expect-error: a `<source>` has no content.
Source({ src: null, media: 'print', innerHTML: '' })
// @ts-expect-error: a `<source>` has no content.
Source({ src: null, media: 'print', textContent: '' })

// Helper return types.
expectTypeOf(getImageAttrs({ src: null, fetchpriority: 'high' })).toEqualTypeOf<
  ImageAttrs | undefined
>()
expectTypeOf(getSourceAttrs({ src: null })).toEqualTypeOf<SourceAttrs | undefined>()
expectTypeOf(getImageUrl(null, { width: 1200, format: 'jpg' })).toEqualTypeOf<string | undefined>()
expectTypeOf(getImageDimensions(null)).toEqualTypeOf<ImageDimensions | undefined>()
// @ts-expect-error: only image options are allowed.
getImageAttrs({ src: null, class: 'rounded' })
