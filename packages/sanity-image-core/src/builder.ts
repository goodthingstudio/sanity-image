/**
 * Builds the `src`, `srcset` and size of an image on Sanity’s CDN.
 */

import { clamp, isBitmap, resolveSize, scaleHeight } from './geometry.ts'
import type { ResolvedSize } from './geometry.ts'
import type { CropValue, HotspotValue, ParsedAssetId } from './image.ts'
import type { ImageUrlOptions } from './options.ts'

export type BuildImageInput = ImageUrlOptions & {
  /** The parts of the asset ID, from `parseAssetId` or `resolveImage`. */
  asset: ParsedAssetId
  crop?: CropValue | null | undefined
  hotspot?: HotspotValue | null | undefined
}

/** The options of `buildImage` and `buildImageUrl`, the same for all images. */
export type BuildImageOptions = {
  /** The base URL of the images: `https://cdn.sanity.io/images/<projectId>/<dataset>/`. */
  baseUrl: string
  /** The srcset widths, from smallest to largest, in whole pixels. */
  widths: readonly number[]
}

export type BuildImageResult = {
  src: string
  /** Empty for formats the CDN can’t resize (such as SVG), or when there’s only one size. */
  srcset: string
  width: number
  height: number
  hasSize: boolean
}

// The CDN returns a 400 error for a decimal, or a value outside its range.

/** Turns a quality into a whole number from 1 to 100 (the CDN ignores `q=0` and uses its default). */
function toQuality(value: number | null | undefined): number | undefined {
  return typeof value === 'number' && Number.isFinite(value)
    ? clamp(Math.round(value), 1, 100)
    : undefined
}

/** Turns a blur or sharpening into a whole number from 1 to `max`. Returns `undefined` for 0. */
function toModifierAmount(value: number | null | undefined, max: number): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? clamp(Math.round(value), 1, max)
    : undefined
}

const HEX_COLOR_PATTERN = /^#?([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i

/** Reads a hex background colour, stripping an optional `#`. Returns `undefined` if invalid. */
function toBg(value: string | null | undefined): string | undefined {
  if (typeof value !== 'string') return undefined
  return HEX_COLOR_PATTERN.exec(value.trim())?.[1]
}

/** Sanity’s CDN only supports `sat=-100`; any other value (including `0`) returns a 400 error. */
const toSat = (value: number | null | undefined) => (value === -100 ? -100 : undefined)

/**
 * Adds the params to a file’s URL, without the empty ones. Pass them in alphabetical order, so the
 * same image always has the same URL and is cached once.
 */
function toUrl(fileUrl: string, params: Record<string, string | number | undefined>) {
  const pairs = Object.entries(params).flatMap(([key, value]) =>
    value === undefined ? [] : `${key}=${value}`,
  )
  return `${fileUrl}?${pairs.join('&')}`
}

/** Builds a CDN file URL from the base URL and parsed asset ID. */
const toFileUrl = (baseUrl: string, { hash, dimensions, format }: ParsedAssetId) =>
  `${baseUrl}${hash}-${dimensions.width}x${dimensions.height}.${format}`

/** Creates a CDN URL builder for a resolved image and size. */
function createUrlBuilder(input: BuildImageInput, fileUrl: string, size: ResolvedSize) {
  const { region, width } = size
  const { dimensions: original } = input.asset
  const { modifiers } = input
  const bg = toBg(modifiers?.bg)
  const blur = modifiers?.blur
  // Encode unvalidated strings once, because a space or a comma would add another URL to srcset.
  const flip = modifiers?.flip ? encodeURIComponent(modifiers.flip) : undefined
  const rawFormat = input.format === 'auto' ? undefined : input.format
  const fm = rawFormat ? encodeURIComponent(rawFormat) : undefined
  const isCropped = region.width !== original.width || region.height !== original.height
  const q = toQuality(modifiers?.q)
  const sat = toSat(modifiers?.sat)
  const sharp = toModifierAmount(modifiers?.sharp, 100)
  const rect = isCropped ? `${region.x},${region.y},${region.width},${region.height}` : undefined

  return (w: number) =>
    // For a cropped image, the CDN can round the height differently and be 1px off. Setting `h`
    // and `fit=crop` forces the exact size. An image that isn’t cropped only sets `w`, so it shares
    // its cached files with other sizes.
    toUrl(fileUrl, {
      auto: fm ? undefined : 'format',
      bg,
      // The CDN blurs the scaled image, so a smaller one needs less to look the same.
      blur: toModifierAmount(blur && (blur * w) / width, 2000),
      fit: isCropped ? 'crop' : undefined,
      flip,
      fm,
      h: isCropped ? scaleHeight(region, w) : undefined,
      q,
      rect,
      sat,
      sharp,
      w,
    })
}

/** Builds a single CDN image URL, without generating a `srcset`. */
export function buildImageUrl(input: BuildImageInput, options: BuildImageOptions): string {
  const fileUrl = toFileUrl(options.baseUrl, input.asset)
  if (!isBitmap(input.asset)) return fileUrl

  const size = resolveSize(input, options.widths.at(-1))
  return createUrlBuilder(input, fileUrl, size)(size.width)
}

/**
 * Builds the URLs and the size of an image:
 *
 * 1. With a width and a height, it’s cropped to that aspect ratio.
 * 2. With only one of them, the other follows the aspect ratio.
 * 3. With neither, it’s as wide as the original, up to the largest srcset width.
 * 4. It’s never larger than the original, or than the CDN can make, and keeps its aspect ratio.
 * 5. The srcset goes up to twice the width asked for, within the same limits.
 *
 * SVGs are served as uploaded, at any size.
 */
export function buildImage(input: BuildImageInput, options: BuildImageOptions): BuildImageResult {
  const fileUrl = toFileUrl(options.baseUrl, input.asset)
  const size = resolveSize(input, options.widths.at(-1))
  const { width, height, hasSize, maxDeliverableWidth } = size

  if (!isBitmap(input.asset)) {
    return { src: fileUrl, srcset: '', width, height, hasSize }
  }

  const urlFor = createUrlBuilder(input, fileUrl, size)
  const src = urlFor(width)

  // Go up to twice the width for high-density screens.
  const maxSrcsetWidth = hasSize ? Math.min(width * 2, maxDeliverableWidth) : width
  // Keep the exact width in the srcset, for standard screens.
  const srcsetWidths = [
    ...new Set([...options.widths.filter((w) => w < maxSrcsetWidth), width, maxSrcsetWidth]),
  ].sort((a, b) => a - b)

  return {
    src,
    // Omit a single-entry srcset: `src` is already the only candidate, and avoids needless `sizes`.
    srcset:
      srcsetWidths.length > 1
        ? srcsetWidths.map((w) => `${w === width ? src : urlFor(w)} ${w}w`).join(', ')
        : '',
    width,
    height,
    hasSize,
  }
}
