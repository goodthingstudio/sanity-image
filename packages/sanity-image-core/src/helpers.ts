/**
 * Stateless helpers that work directly on a Sanity image value, without needing a project ID.
 */

import { buildObjectPosition, getRegion, resolveSize, toPixels } from './geometry.ts'
import type { ImageDimensions } from './geometry.ts'
import { resolveImage } from './image.ts'
import type { ImageValue } from './image.ts'
import type { ImageDimensionsOptions, ObjectPositionOptions } from './options.ts'

/**
 * Returns the CSS `object-position` that keeps the hotspot visible with `object-fit: cover`. Pass
 * the same `width`, `height`, `format` and `modifiers` as the image, because they can move the
 * hotspot. Returns `undefined` without a hotspot.
 *
 * @example
 * getObjectPosition(post.image) // '32.5% 60%'
 * getObjectPosition(post.image, { width: 800, height: 400 })
 */
export function getObjectPosition(
  image: ImageValue,
  options: ObjectPositionOptions = {},
): string | undefined {
  const { asset, crop, hotspot } = resolveImage(image)
  const { width, height, format, modifiers } = options
  return asset && buildObjectPosition({ asset, crop, hotspot, width, height, format, modifiers })
}

/**
 * Returns the `{ width, height, aspectRatio }` of a Sanity image.
 *
 * Without options, returns the natural cropped dimensions (not capped at any srcset width). With
 * `width`, `height` or `format`, returns the exact output dimensions `<Image>` and `getImageUrl`
 * produce. Returns `undefined` if there’s no valid image.
 *
 * @example
 * getImageDimensions(post.image) // { width: 1500, height: 1000, aspectRatio: 1.5 }
 * getImageDimensions(post.image, { width: 1200, height: 630 })
 */
export function getImageDimensions(
  image: ImageValue,
  options: ImageDimensionsOptions = {},
): ImageDimensions | undefined {
  const { asset, crop, hotspot } = resolveImage(image)
  if (!asset) return undefined

  const { width: requestedWidth, height: requestedHeight, format } = options
  const input = { asset, crop, hotspot, width: requestedWidth, height: requestedHeight, format }
  const { width, height } =
    toPixels(requestedWidth) === undefined && toPixels(requestedHeight) === undefined
      ? getRegion(input)
      : resolveSize(input)
  return { width, height, aspectRatio: width / height }
}
