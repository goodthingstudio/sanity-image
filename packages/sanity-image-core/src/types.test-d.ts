/**
 * Type tests, checked by `vp check`. It fails if a line marked `@ts-expect-error` has no error.
 */
import { expectTypeOf } from 'vite-plus/test'
import { createSanityImage } from './attrs.ts'
import type { ImageAttrs, SourceAttrs } from './attrs.ts'
import type { ImageDimensions } from './geometry.ts'
import { getImageDimensions, getObjectPosition } from './helpers.ts'
import type { ImageValue } from './image.ts'
import type { imageOptionNames, ImageOptions, sourceOptionNames, SourceOptions } from './options.ts'
import { getPlaceholder } from './placeholder.ts'

const { getImageAttrs, getSourceAttrs, getImageUrl } = createSanityImage({
  projectId: 'p',
  dataset: 'd',
})

// `sizes` is a string, as in HTML.
// @ts-expect-error: `sizes` must be a string, such as '400px'.
getImageAttrs({ src: null, sizes: 400 })

// Sizes are in pixels, as numbers or strings.
getImageAttrs({ src: null, width: 400, height: 300 })
getImageAttrs({ src: null, width: '400', height: '300' })
// @ts-expect-error: only pixels are allowed.
getImageAttrs({ src: null, width: '100%' })
// @ts-expect-error: units aren’t allowed.
getImageAttrs({ src: null, height: '300px' })

// Options can be `undefined`, also with TypeScript’s `exactOptionalPropertyTypes`, which this repo uses.
declare const options: { [Name in keyof ImageOptions]-?: ImageOptions[Name] | undefined }
getImageAttrs(options)
getObjectPosition(null, {
  width: undefined,
  height: undefined,
  modifiers: { bg: undefined, flip: undefined, q: undefined },
})
getImageDimensions(null, { width: undefined, height: undefined })
getImageUrl(null, { width: undefined, height: undefined, format: undefined, modifiers: undefined })
createSanityImage({ projectId: 'p', dataset: 'd', widths: undefined, quality: undefined })

// Only what the CDN supports.
getImageUrl(null, { format: 'jpg', modifiers: { bg: '#ffffff', q: 80, sat: -100 } })
// @ts-expect-error: AVIF is only available through `'auto'`.
getImageUrl(null, { format: 'avif' })
// @ts-expect-error: `format` is only for `getImageUrl`.
getImageAttrs({ src: null, format: 'jpg' })
// @ts-expect-error: `format` is only for `getImageUrl`.
getSourceAttrs({ src: null, format: 'jpg' })
// @ts-expect-error: per-image quality is `modifiers.q`.
getImageAttrs({ src: null, quality: 80 })
// @ts-expect-error: per-image quality is `modifiers.q`.
getSourceAttrs({ src: null, quality: 80 })
// @ts-expect-error: per-image quality is `modifiers.q`.
getImageUrl(null, { quality: 80 })
// @ts-expect-error: the CDN only supports `-100`.
getImageAttrs({ src: null, modifiers: { sat: 50 } })

// The project is required, and only set once.
// @ts-expect-error: `dataset` is missing.
createSanityImage({ projectId: 'p' })
// @ts-expect-error: an environment variable can be missing.
createSanityImage({ projectId: process.env.PROJECT_ID, dataset: 'd' })
// @ts-expect-error: set the project with `createSanityImage`.
getImageAttrs({ src: null, projectId: 'p' })

// The settings all images share.
createSanityImage({ projectId: 'p', dataset: 'd', widths: [400, 800] as const, quality: 80 })
// @ts-expect-error: `quality` is a number.
createSanityImage({ projectId: 'p', dataset: 'd', quality: '80' })
// @ts-expect-error: widths are numbers, in pixels.
createSanityImage({ projectId: 'p', dataset: 'd', widths: ['400px'] })
// @ts-expect-error: `widths` is for all images.
getImageAttrs({ src: null, widths: [400, 800] })
// @ts-expect-error: `format` is only for `getImageUrl`.
createSanityImage({ projectId: 'p', dataset: 'd', format: 'webp' })

// `<source>` has no `alt`.
// @ts-expect-error: `alt` is for an `<img>`.
getSourceAttrs({ src: null, alt: '' })

// The types Sanity TypeGen generates, copied from its output.
declare const internalGroqTypeReferenceTo: unique symbol
type SanityImageAssetReference = {
  _ref: string
  _type: 'reference'
  _weak?: boolean
  [internalGroqTypeReferenceTo]?: 'sanity.imageAsset'
}
type SanityImageCrop = {
  _type: 'sanity.imageCrop'
  top?: number
  bottom?: number
  left?: number
  right?: number
}
type SanityImageHotspot = {
  _type: 'sanity.imageHotspot'
  x?: number
  y?: number
  height?: number
  width?: number
}
// Shortened: the other fields are metadata.
type SanityImageAsset = {
  _id: string
  _type: 'sanity.imageAsset'
  altText?: string
  url?: string
  metadata?: { lqip?: string; isOpaque?: boolean; hasAlpha?: boolean }
}
type ImageField = {
  media?: unknown
  hotspot?: SanityImageHotspot
  crop?: SanityImageCrop
  alt?: string
  _type: 'image'
}
// `image`
type RawImage = ImageField & { asset?: SanityImageAssetReference }
// `gallery[]`
type ArrayImage = RawImage & { _key: string }
// `image { ..., asset-> }`
type ExpandedImage = ImageField & { asset: SanityImageAsset | null }
// `image { asset->{ _id, url }, crop, hotspot, alt }`
type ProjectedImage = {
  asset: { _id: string; url: string | null } | null
  crop: SanityImageCrop | null
  hotspot: SanityImageHotspot | null
  alt: string | null
}
expectTypeOf<RawImage>().toExtend<ImageValue>()
expectTypeOf<ArrayImage>().toExtend<ImageValue>()
expectTypeOf<ExpandedImage>().toExtend<ImageValue>()
expectTypeOf<ProjectedImage>().toExtend<ImageValue>()
// Any missing image.
expectTypeOf<null | undefined>().toExtend<ImageValue>()
// Text can be a URL, so pass an asset ID as `{ asset: { _ref: id } }`.
expectTypeOf<string>().not.toExtend<ImageValue>()
// Translations: any `alt` is allowed, and ignored if it isn’t text.
expectTypeOf<{ asset: null; alt: { en: string } | { value: string }[] }>().toExtend<ImageValue>()
// `image { asset->{ url } }` and `{ asset: {} }` leave out the ID.
expectTypeOf<{ asset: { url: string | null } | null }>().not.toExtend<ImageValue>()
expectTypeOf<{ asset: Record<never, never> }>().not.toExtend<ImageValue>()
// `image.asset` and `image.asset->`: pass the image field, which has the crop and hotspot.
expectTypeOf<SanityImageAssetReference>().not.toExtend<ImageValue>()
expectTypeOf<SanityImageAsset>().not.toExtend<ImageValue>()

// The asset with its preview, for `getPlaceholder`, or with other metadata.
type Preview = { lqip: string | null; isOpaque: boolean | null }
expectTypeOf<{ asset: { _id: string; metadata: Preview | null } | null }>().toExtend<ImageValue>()
expectTypeOf<{ asset: { _id: string; metadata: { blurHash: string } } }>().toExtend<ImageValue>()
// `image { asset->{ metadata } }` leaves out the ID.
expectTypeOf<{ asset: { metadata: Preview } }>().not.toExtend<ImageValue>()
getPlaceholder({ asset: { _id: 'image-abc-2000x1000-jpg', metadata: { lqip: null } } })

// Value helpers take the image first, then the options.
getObjectPosition(null, { width: 400, height: '300', modifiers: { flip: 'h' } })
getImageDimensions(null, { width: 400, height: '300' })
getImageUrl(null, { width: 1200, height: 630, format: 'jpg', modifiers: { q: 80 } })
// @ts-expect-error: the image is the first argument, not `src`.
getObjectPosition({ src: null })
// @ts-expect-error: the image is the first argument, not `src`.
getPlaceholder({ src: null })
// @ts-expect-error: the image is the first argument, not `src`.
getImageDimensions({ src: null })
// @ts-expect-error: the image is the first argument, not `src`.
getImageUrl({ src: null })
// @ts-expect-error: `quality` doesn’t change placeholders.
getPlaceholder(null, { quality: 80 })
// @ts-expect-error: `modifiers` don’t change dimensions.
getImageDimensions(null, { modifiers: { blur: 10 } })
// @ts-expect-error: `alt` isn’t a URL option.
getImageUrl(null, { alt: '' })

// Return types.
expectTypeOf(getObjectPosition(null)).toEqualTypeOf<string | undefined>()
expectTypeOf(getPlaceholder(null)).toEqualTypeOf<string | undefined>()
expectTypeOf(getImageDimensions(null)).toEqualTypeOf<ImageDimensions | undefined>()
expectTypeOf(getImageUrl(null)).toEqualTypeOf<string | undefined>()
expectTypeOf(getImageAttrs({ src: null })).toEqualTypeOf<ImageAttrs | undefined>()
expectTypeOf(getSourceAttrs({ src: null })).toEqualTypeOf<SourceAttrs | undefined>()

// The option names are complete: the framework packages use them to find the options in the props.
expectTypeOf<(typeof imageOptionNames)[number]>().toEqualTypeOf<keyof ImageOptions>()
expectTypeOf<(typeof sourceOptionNames)[number]>().toEqualTypeOf<keyof SourceOptions>()
