/**
 * Creates the `<img>` and `<source>` attributes and URLs for Sanity images. Used by the React, Vue
 * and Solid packages, which pass all their props: only read the options by name, because Solid
 * tracks every prop that’s read.
 */

import { buildImage, buildImageUrl } from './builder.ts'
import type { BuildImageResult } from './builder.ts'
import { toPixels } from './geometry.ts'
import { isMissingId, resolveImage } from './image.ts'
import type { ImageValue, ParsedAssetId, ResolvedImage } from './image.ts'
import type {
  ImageOptions,
  ImageTransform,
  ImageUrlOptions,
  SanityImageOptions,
  SourceOptions,
} from './options.ts'
import { warn } from './warn.ts'

/** The default srcset widths. All images share them, so the CDN can reuse cached files. */
const DEFAULT_WIDTHS: readonly number[] = [320, 480, 640, 960, 1280, 1600, 1920, 2560]

/** The `<img>` attributes. Set them in this order, after your own, with `src` last. */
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

/** The `<source>` attributes, without `media`. */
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
    // An empty image field is normal, so don’t warn.
    if (image.reference) warn('not-image', image.reference)
    else if (isMissingId(src)) warn('no-id')
    return undefined
  }
  return { ...image, asset: image.asset }
}

/** Builds the image and resolved metadata, or warns if it can’t. */
function buildFromOptions(
  settings: Settings,
  options: SourceOptions,
): { built: BuildImageResult; image: ResolvedImage & { asset: ParsedAssetId } } | undefined {
  const image = resolveAsset(options.src)
  if (!image) return undefined

  const { asset, crop, hotspot } = image
  const { width, height, format, modifiers } = options
  const quality = options.quality ?? settings.quality
  const built = buildImage(
    { asset, crop, hotspot, width, height, quality, format, modifiers },
    { baseUrl: settings.baseUrl, widths: settings.widths },
  )
  return { built, image }
}

/**
 * The `sizes` attribute. If `sizes` is set, it’s used as-is, without adding `auto`. Otherwise,
 * defaults to the image’s width, up to `100vw`, or `100vw`, with `auto, ` for lazy `<img>`
 * elements.
 */
function toSizesAttr(
  built: BuildImageResult,
  options: SourceOptions,
  lazy: boolean,
): string | undefined {
  // `sizes` does nothing without a srcset, such as for SVGs or very small images.
  if (!built.srcset) return undefined
  if (options.sizes) return options.sizes

  const { width, height } = options
  const hasSize = toPixels(width) !== undefined || toPixels(height) !== undefined
  const fallback = hasSize ? `min(100vw, ${built.width}px)` : '100vw'
  // With `auto`, the browser uses the image’s real width on the page. It only applies to lazy
  // images; browsers that don’t support it fall back to the second value.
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
   * Returns a single CDN URL for an Open Graph image, CSS background or preload link, without
   * generating a `srcset`. Returns `undefined` if there’s no valid image.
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
  const baseUrl = `https://cdn.sanity.io/images/${projectId}/${dataset}/`
  const settings: Settings = { baseUrl, widths: toWidths(widths), quality }

  return {
    getImageAttrs(options) {
      const result = buildFromOptions(settings, options)
      if (!result) return undefined
      const { built, image } = result

      const loading = options.loading ?? 'lazy'

      // Keep `src` last. Vue sets attributes in this order, and Safari can start downloading as
      // soon as `src` is set, before it knows the others.
      return {
        loading,
        decoding: options.decoding ?? 'async',
        fetchpriority: options.fetchpriority,
        sizes: toSizesAttr(built, options, loading === 'lazy'),
        srcset: built.srcset || undefined,
        width: built.width,
        height: built.height,
        alt: options.alt ?? image.alt ?? '',
        src: built.src,
      }
    },

    getSourceAttrs(options) {
      const result = buildFromOptions(settings, options)
      if (!result) return undefined
      const { built } = result

      return {
        // SVGs and single-size images have no srcset, so use their URL.
        srcset: built.srcset || built.src,
        // Don’t prepend `auto`: it’s invalid HTML when the `<picture>`’s `<img>` is eager.
        sizes: toSizesAttr(built, options, false),
        width: built.width,
        height: built.height,
      }
    },

    getImageUrl(src, options: ImageTransform = {}) {
      const image = resolveAsset(src)
      if (!image) return undefined

      const { asset, crop, hotspot } = image
      const { width, height, format, modifiers } = options
      const effectiveQuality = options.quality ?? settings.quality
      return buildImageUrl(
        { asset, crop, hotspot, width, height, quality: effectiveQuality, format, modifiers },
        { baseUrl: settings.baseUrl, widths: settings.widths },
      )
    },
  }
}
