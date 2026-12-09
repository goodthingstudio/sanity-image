/**
 * Crop, hotspot, sizing and `object-position` geometry for Sanity images.
 */

import type { CropValue, HotspotValue, ParsedAssetId } from './image.ts'
import type { ImageTransform, NumericValue } from './options.ts'

/** An area of the original image, in whole pixels from the top-left corner. */
export type Rect = { x: number; y: number; width: number; height: number }

/** The pixel dimensions and aspect ratio of an image. */
export type ImageDimensions = {
  width: number
  height: number
  aspectRatio: number
}

/** Input shared by geometry helpers (`getRegion`, `resolveSize`, `buildObjectPosition`). */
export type GeometryInput = Pick<ImageTransform, 'width' | 'height' | 'format' | 'modifiers'> & {
  asset: ParsedAssetId
  crop?: CropValue | null | undefined
  hotspot?: HotspotValue | null | undefined
}

/** The computed crop region and final output dimensions of an image. */
export type ResolvedSize = {
  region: Rect
  width: number
  height: number
  requestedWidth: number | undefined
  requestedHeight: number | undefined
  maxDeliverableWidth: number
}

/** The CDN never makes a side longer than this: it scales the image down, or cuts it off. */
export const MAX_SIDE = 8192

/** Keeps a value between `min` and `max`. */
export const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value))

/**
 * Turns a crop or hotspot value, from 0 to 1, into pixels. Returns `undefined` if it isn’t a
 * number, because queries return `null` for empty fields.
 */
const fractionToPixels = (value: number | null | undefined, size: number) =>
  typeof value === 'number' && Number.isFinite(value) ? clamp(value, 0, 1) * size : undefined

/** Reads a number. Returns `undefined` if it isn’t one, or if it’s empty. */
export function toNumber(value: NumericValue | null | undefined): number | undefined {
  const number = typeof value === 'string' && value ? Number(value) : value
  return typeof number === 'number' && Number.isFinite(number) ? number : undefined
}

/**
 * Rounds a size to whole pixels, as the CDN needs. Returns `undefined` if it isn’t a positive
 * number.
 */
export function toPixels(value: NumericValue | null | undefined): number | undefined {
  const size = toNumber(value)
  return size && size > 0 ? Math.max(1, Math.round(size)) : undefined
}

/** The formats made of pixels. Sanity gives some AVIF uploads an ID that ends in `heif`. */
export const isBitmap = (asset: ParsedAssetId) =>
  /^(jpe?g|png|webp|tiff?|avif|heif|gif)$/i.test(asset.format)

/** The format to convert to, or `undefined` to let the CDN pick one. */
export const toFormat = (format: ImageTransform['format']) =>
  format === 'auto' ? undefined : format

/** An SVG that the CDN converts to pixels, because another format is asked for. */
export const isConvertedSvg = ({ asset, format }: GeometryInput) =>
  asset.format.toLowerCase() === 'svg' && Boolean(toFormat(format))

/** The CDN serves the rest as uploaded: never resized, cropped or flipped. */
export const isResizable = (input: GeometryInput) => isBitmap(input.asset) || isConvertedSvg(input)

/** The hotspot, in pixels of the original. */
const getHotspot = ({ asset, hotspot }: GeometryInput) => ({
  x: fractionToPixels(hotspot?.x, asset.dimensions.width),
  y: fractionToPixels(hotspot?.y, asset.dimensions.height),
})

/** The height of `region` when scaled to `width`. */
export const scaleHeight = (region: Rect, width: number) =>
  Math.max(1, Math.round((width * region.height) / region.width))

/** The width of `region` when scaled to `height`. */
export const scaleWidth = (region: Rect, height: number) =>
  Math.max(1, Math.round((height * region.width) / region.height))

/** The part of the original that the editor’s crop leaves. */
function getCropRect({ asset, crop }: GeometryInput): Rect {
  const { width, height } = asset.dimensions
  // Round each side on its own, so the area never goes outside the image. The CDN returns a 400
  // error if it does, even by 1px.
  const left = Math.round(fractionToPixels(crop?.left, width) ?? 0)
  const top = Math.round(fractionToPixels(crop?.top, height) ?? 0)
  const right = width - Math.round(fractionToPixels(crop?.right, width) ?? 0)
  const bottom = height - Math.round(fractionToPixels(crop?.bottom, height) ?? 0)
  // Ignore a crop that removes everything.
  return right > left && bottom > top
    ? { x: left, y: top, width: right - left, height: bottom - top }
    : { x: 0, y: 0, width, height }
}

/**
 * The part of the original to show: what the crop leaves. With both a width and a height, it’s cut
 * to their aspect ratio, around the hotspot.
 */
export function getRegion(input: GeometryInput): Rect {
  if (!isResizable(input)) return { x: 0, y: 0, ...input.asset.dimensions }

  // An SVG is only cut in the centre, see `builder.ts`.
  const { asset, crop, hotspot } = isConvertedSvg(input) ? { asset: input.asset } : input
  const cropped = getCropRect({ asset, crop })
  const requestedWidth = toPixels(input.width)
  const requestedHeight = toPixels(input.height)
  if (!requestedWidth || !requestedHeight) return cropped
  // Already the right shape. The size asked for is in whole pixels, so its aspect ratio is rarely
  // exact, and would cut off a few pixels for nothing.
  if (
    scaleHeight(cropped, requestedWidth) === requestedHeight ||
    scaleWidth(cropped, requestedHeight) === requestedWidth
  ) {
    return cropped
  }

  // The largest area with the aspect ratio asked for, as close to centred on the hotspot as it can
  // be. Without a hotspot, it’s centred in the crop.
  const ratio = requestedWidth / requestedHeight
  const isNarrower = ratio < cropped.width / cropped.height
  const width = isNarrower ? Math.max(1, Math.round(cropped.height * ratio)) : cropped.width
  const height = isNarrower ? cropped.height : Math.max(1, Math.round(cropped.width / ratio))
  const { x = cropped.x + cropped.width / 2, y = cropped.y + cropped.height / 2 } = getHotspot({
    asset,
    hotspot,
  })
  return {
    // Centred on the hotspot, but never outside the crop.
    x: clamp(Math.round(x - width / 2), cropped.x, cropped.x + cropped.width - width),
    y: clamp(Math.round(y - height / 2), cropped.y, cropped.y + cropped.height - height),
    width,
    height,
  }
}

/**
 * Resolves the crop region and output dimensions of an image. Pass `defaultMaxWidth` to cap
 * unsized images (such as at the largest srcset width); omit it to keep the natural cropped size.
 */
export function resolveSize(input: GeometryInput, defaultMaxWidth?: number): ResolvedSize {
  const region = getRegion(input)
  const requestedHeight = toPixels(input.height)
  // With only a height, the width follows the aspect ratio.
  const requestedWidth =
    toPixels(input.width) ?? (requestedHeight && scaleWidth(region, requestedHeight))

  if (!isResizable(input)) {
    const width = requestedWidth ?? input.asset.dimensions.width
    const height = requestedWidth
      ? (requestedHeight ?? scaleHeight(region, requestedWidth))
      : input.asset.dimensions.height
    return {
      region,
      width,
      height,
      requestedWidth,
      requestedHeight,
      maxDeliverableWidth: width,
    }
  }

  // The largest file to ask for. The CDN would enlarge an image, which only makes it heavier, but an
  // SVG stays sharp at any size.
  const maxBounds = isConvertedSvg(input)
    ? { width: MAX_SIDE, height: MAX_SIDE }
    : { width: Math.min(region.width, MAX_SIDE), height: Math.min(region.height, MAX_SIDE) }
  const maxDeliverableWidth = Math.max(
    1,
    Math.min(maxBounds.width, Math.floor((maxBounds.height * region.width) / region.height)),
  )
  // Without a size, cap at `defaultMaxWidth` when provided (so a huge upload isn’t served raw).
  const width = Math.min(
    requestedWidth ?? Math.min(defaultMaxWidth ?? region.width, region.width),
    maxDeliverableWidth,
  )
  // Use the height asked for when possible, because rounding can make the scaled one 1px off.
  const height =
    requestedHeight !== undefined && width === requestedWidth && requestedHeight <= maxBounds.height
      ? requestedHeight
      : scaleHeight(region, width)

  return { region, width, height, requestedWidth, requestedHeight, maxDeliverableWidth }
}

/** Turns `0.12345` into `12.35%`. */
const toPercent = (value: number) => `${Math.round(value * 10_000) / 100}%`

/**
 * The position of the hotspot in the final image, as a CSS `object-position`. Returns `undefined`
 * without a hotspot.
 */
export function buildObjectPosition(input: GeometryInput): string | undefined {
  const hotspot = getHotspot(input)
  if (hotspot.x === undefined && hotspot.y === undefined) return undefined

  const region = getRegion(input)
  const x = hotspot.x === undefined ? 0.5 : clamp((hotspot.x - region.x) / region.width, 0, 1)
  const y = hotspot.y === undefined ? 0.5 : clamp((hotspot.y - region.y) / region.height, 0, 1)
  // When the image is flipped, the hotspot moves to the other side.
  const flip = isResizable(input) ? input.modifiers?.flip : undefined
  return `${toPercent(flip?.includes('h') ? 1 - x : x)} ${toPercent(flip?.includes('v') ? 1 - y : y)}`
}
