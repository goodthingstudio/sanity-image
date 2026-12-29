/**
 * Creates the `<img>` and `<source>` attributes and URLs for Sanity images. Solid passes all its
 * props directly, so only read the options by name, because Solid tracks every prop that’s read.
 */

import { buildImage, buildImageUrl } from './builder.ts'
import type { BuildImageResult } from './builder.ts'
import { toPixels } from './geometry.ts'
import { resolveImage } from './image.ts'
import type { ImageValue, ParsedAssetId, ResolvedImage } from './image.ts'
import type {
  ImageModifiers,
  ImageOptions,
  ImageUrlOptions,
  SanityImageOptions,
  SourceOptions,
} from './options.ts'
import { warnInvalidImage } from './warn.ts'

/** The default srcset widths. All images share them, so the CDN can reuse cached files. */
const DEFAULT_WIDTHS: readonly number[] = [320, 480, 640, 960, 1280, 1600, 1920, 2560]

/**
 * The `<img>` attributes. Set them in this order, after your own, with `src` last. Skip
 * `undefined` values (`fetchpriority`, `sizes`, `srcset`) when setting attributes by hand.
 */
export type ImageAttrs = {
  loading: NonNullable<ImageOptions['loading']>
  decoding: NonNullable<ImageOptions['decoding']>
  fetchpriority?: ImageOptions['fetchpriority']
  sizes?: string | undefined
  srcset?: string | undefined
  width: number
  height: number
  alt: string
  src: string
}

/**
 * The `<source>` attributes, without `media`. Skip `undefined` values (`sizes`) when setting
 * attributes by hand.
 */
export type SourceAttrs = {
  srcset: string
  sizes?: string | undefined
  width: number
  height: number
}

/** The settings all images share. */
type Settings = {
  baseUrl: string
  widths: readonly number[]
  quality: SanityImageOptions['quality']
}

/** Cleans up the srcset widths: unique whole pixels, from smallest to largest. */
const toWidths = (widths: readonly number[]) =>
  [...new Set(widths.flatMap((width) => toPixels(width) ?? []))].sort((a, b) => a - b)

/** Resolves an image, or warns if it isn’t a valid Sanity image. */
function resolveAsset(src: ImageValue): (ResolvedImage & { asset: ParsedAssetId }) | undefined {
  const image = resolveImage(src)
  if (!image.asset) {
    warnInvalidImage(src)
    return undefined
  }
  return { ...image, asset: image.asset }
}

/** Applies the default `quality` from `createSanityImage` unless `modifiers.q` overrides it. */
const withDefaultQuality = (
  modifiers: ImageModifiers | undefined,
  quality: number | undefined,
): ImageModifiers | undefined =>
  quality === undefined || modifiers?.q != null ? modifiers : { ...modifiers, q: quality }

/** Builds the image and keeps its resolved `alt`, or warns if it can’t. */
function buildFromOptions(
  settings: Settings,
  options: SourceOptions,
): (BuildImageResult & { alt: string | undefined }) | undefined {
  const resolved = resolveAsset(options.src)
  if (!resolved) return undefined

  const { asset, crop, hotspot, alt } = resolved
  const { width, height } = options
  const modifiers = withDefaultQuality(options.modifiers, settings.quality)
  const image = buildImage(
    { asset, crop, hotspot, width, height, modifiers },
    { baseUrl: settings.baseUrl, widths: settings.widths },
  )
  return { ...image, alt }
}

/**
 * The `sizes` attribute. If `sizes` is set, it’s used as-is, without adding `auto`. Otherwise,
 * defaults to the image’s width, up to `100vw`, or `100vw`, with `auto, ` for lazy `<img>`
 * elements.
 */
function toSizesAttr(
  image: BuildImageResult,
  options: SourceOptions,
  lazy: boolean,
): string | undefined {
  // `sizes` does nothing without a srcset, such as for SVGs or very small images.
  if (!image.srcset) return undefined
  const sizes = options.sizes?.trim()
  if (sizes) return sizes

  const fallback = image.hasSize ? `min(100vw, ${image.width}px)` : '100vw'
  // With `auto`, the browser uses the image’s real width on the page. It only applies to lazy
  // images. Browsers that don’t support it fall back to the second value.
  return lazy ? `auto, ${fallback}` : fallback
}

/** The functions returned by `createSanityImage`. */
export type SanityImage = {
  /**
   * Returns the `<img>` attributes, for your own markup. Returns `undefined` if there’s no valid
   * image.
   */
  getImageAttrs: (options: ImageOptions) => ImageAttrs | undefined
  /** Returns the `<source>` attributes, or `undefined` if there’s no valid image. */
  getSourceAttrs: (options: SourceOptions) => SourceAttrs | undefined
  /**
   * Returns a single CDN URL for an Open Graph image or CSS background, without generating a
   * `srcset`. Returns `undefined` if there’s no valid image.
   *
   * @example
   * getImageUrl(post.image, { width: 1200, height: 630, format: 'jpg' })
   */
  getImageUrl: (image: ImageValue, options?: ImageUrlOptions) => string | undefined
}

/**
 * Sets the project of your images, and optionally their srcset `widths` and default `quality`. Call
 * it once, and import the functions from that file.
 *
 * @example
 * export const { getImageAttrs, getSourceAttrs, getImageUrl } = createSanityImage({
 *   projectId: 'abc123',
 *   dataset: 'production',
 * })
 */
export function createSanityImage({
  projectId,
  dataset,
  widths = DEFAULT_WIDTHS,
  quality,
}: SanityImageOptions): SanityImage {
  if (!projectId || !dataset) {
    throw new Error('[sanity-image] `createSanityImage` needs a `projectId` and a `dataset`.')
  }
  const resolvedWidths = toWidths(widths)
  if (resolvedWidths.length === 0) {
    throw new Error('[sanity-image] `widths` needs at least one positive number.')
  }
  const baseUrl = `https://cdn.sanity.io/images/${projectId}/${dataset}/`
  const settings: Settings = { baseUrl, widths: resolvedWidths, quality }

  return {
    getImageAttrs(options) {
      const image = buildFromOptions(settings, options)
      if (!image) return undefined

      const loading = options.loading ?? 'lazy'

      // Keep `src` last. Vue sets attributes in this order, and Safari can start downloading as
      // soon as `src` is set, before it knows the others.
      return {
        loading,
        decoding: options.decoding ?? 'async',
        fetchpriority: options.fetchpriority,
        sizes: toSizesAttr(image, options, loading === 'lazy'),
        srcset: image.srcset || undefined,
        width: image.width,
        height: image.height,
        alt: options.alt ?? image.alt ?? '',
        src: image.src,
      }
    },

    getSourceAttrs(options) {
      const image = buildFromOptions(settings, options)
      if (!image) return undefined

      return {
        // SVGs and single-size images have no srcset, so use their URL.
        srcset: image.srcset || image.src,
        // Don’t prepend `auto`: it’s invalid HTML when the `<picture>`’s `<img>` is eager.
        sizes: toSizesAttr(image, options, false),
        width: image.width,
        height: image.height,
      }
    },

    getImageUrl(src, options: ImageUrlOptions = {}) {
      const image = resolveAsset(src)
      if (!image) return undefined

      const { asset, crop, hotspot } = image
      const { width, height, format } = options
      const modifiers = withDefaultQuality(options.modifiers, settings.quality)
      return buildImageUrl(
        { asset, crop, hotspot, width, height, format, modifiers },
        { baseUrl: settings.baseUrl, widths: settings.widths },
      )
    },
  }
}
