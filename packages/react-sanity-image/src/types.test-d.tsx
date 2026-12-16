/**
 * Type tests, checked by `vp check`. It fails if a line marked `@ts-expect-error` has no error.
 * Only covers what’s specific to this package. The shared options are tested in `sanity-image-core`.
 */
import { expectTypeOf } from 'vite-plus/test'
import { createSanityImage, getImageDimensions } from './index.tsx'
import type { ImageAttrs, ImageDimensions, SanityImageOptions, SourceAttrs } from './index.tsx'

const project: SanityImageOptions = { projectId: 'p', dataset: 'd' }
const { Image, Source, getImageAttrs, getSourceAttrs, getImageUrl } = createSanityImage(project)

// `fetchpriority` uses React’s name.
export const priority = [
  <Image key="1" src={null} loading="eager" fetchPriority="high" />,
  // @ts-expect-error: React spells it `fetchPriority`.
  <Image key="2" src={null} fetchpriority="high" />,
]

// Other `<img>` props are allowed, except the ones the component sets.
export const passThrough = [
  <Image key="1" src={null} className="rounded" style={{ color: 'red' }} data-x="1" />,
  <Image
    key="2"
    src={null}
    ref={(node) => {
      expectTypeOf(node).toEqualTypeOf<HTMLImageElement | null>()
    }}
  />,
  // @ts-expect-error: the component sets `srcSet`.
  <Image key="3" src={null} srcSet="x.jpg 1x" />,
  // @ts-expect-error: `src` is required.
  <Image key="4" />,
  // @ts-expect-error: an `<img>` has no content.
  <Image key="5" src={null}>
    text
  </Image>,
  // @ts-expect-error: an `<img>` has no content.
  <Image key="6" src={null} dangerouslySetInnerHTML={{ __html: '' }} />,
]

// `<Source>` needs `media`.
export const sources = [
  <Source key="1" src={null} media="(width >= 48rem)" sizes="50vw" />,
  // @ts-expect-error: `media` is required.
  <Source key="2" src={null} />,
  // @ts-expect-error: a `<source>` has no content.
  <Source key="3" src={null} media="print">
    text
  </Source>,
]

// `getImageAttrs` and `getSourceAttrs` use React’s names, so you can spread their result.
expectTypeOf(getImageAttrs({ src: null, fetchPriority: 'high' })).toEqualTypeOf<
  ImageAttrs | undefined
>()
expectTypeOf(getSourceAttrs({ src: null })).toEqualTypeOf<SourceAttrs | undefined>()
expectTypeOf(getImageUrl(null, { width: 1200, format: 'jpg' })).toEqualTypeOf<string | undefined>()
expectTypeOf(getImageDimensions(null)).toEqualTypeOf<ImageDimensions | undefined>()
export const spread = <img {...getImageAttrs({ src: null })} />
export const spreadSource = <source media="print" {...getSourceAttrs({ src: null })} />
// @ts-expect-error: only image options are allowed.
getImageAttrs({ src: null, className: 'rounded' })
