/**
 * Warns about likely mistakes, in development only.
 */

import { parseAssetId } from './image.ts'
import type { ImageValue } from './image.ts'

/** Shape of common invalid inputs (like `image.asset` or `{ asset: { url } }`), read for dev warnings. */
type UntypedAsset = { _ref?: unknown; _id?: unknown; url?: unknown }

const warned = new Set<string>()

const nonEmptyString = (value: unknown) => (typeof value === 'string' && value ? value : undefined)
const truncate = (value: string) => (value.length > 120 ? `${value.slice(0, 120)}…` : value)
const urlWarning = (url: string) =>
  `Skipped "${truncate(url)}": URLs aren't supported. Query \`asset\` instead of its URL, or use a plain <img> for non-Sanity images.`

function warnOnce(message: string): void {
  if (warned.has(message) || warned.size >= 100) return
  warned.add(message)
  console.warn(`[sanity-image] ${message}`)
}

function describeInvalidImage(src: ImageValue): string | undefined {
  if (!src) return undefined
  if (typeof src === 'string') {
    return parseAssetId(src)
      ? `Skipped "${truncate(src)}": expected an image field, not an asset ID. Pass \`{ asset: { _ref: id } }\`.`
      : urlWarning(src)
  }

  const { asset } = src
  if (typeof asset === 'string' && asset) {
    return parseAssetId(asset)
      ? `Skipped "${truncate(asset)}": \`asset\` should be an object with \`_ref\` or \`_id\`, not a string.`
      : urlWarning(asset)
  }
  const target: UntypedAsset = asset === undefined ? (src as UntypedAsset) : (asset ?? {})
  const id = nonEmptyString(target._ref) ?? nonEmptyString(target._id)
  if (id) {
    return asset === undefined
      ? `Skipped "${truncate(id)}": expected an image field, not \`image.asset\`. Pass \`image\` instead.`
      : `Skipped "${truncate(id)}": not a valid Sanity image asset ID. Use a plain <img> for non-Sanity images.`
  }
  const url = nonEmptyString(target.url)
  if (url) return urlWarning(url)
  if (asset && typeof asset === 'object' && !('_ref' in asset) && !('_id' in asset)) {
    return 'Skipped an image: its `asset` has no `_id` or `_ref`, add one to your query.'
  }
  return undefined
}

/**
 * Warns about a missing preview, and how to fix it. Shows each message only once, even if the image
 * renders many times.
 */
export function warnNoPreview(reference: string): void {
  try {
    // Bundlers replace `process.env.NODE_ENV`, and drop everything inside these `if` blocks —
    // including the helpers and `warned` — from production builds.
    if (process.env.NODE_ENV !== 'production') {
      warnOnce(
        `No placeholder for "${truncate(reference)}": query its preview with \`asset->{ _id, metadata { lqip, isOpaque } }\`.`,
      )
    }
  } catch {
    // Without a bundler, reading `process` in a browser throws.
  }
}

/**
 * Warns when `src` isn’t a valid Sanity image, unless it’s simply empty. Only inspects the value in
 * development, so bundlers leave it out of production builds.
 */
export function warnInvalidImage(src: ImageValue): void {
  try {
    if (process.env.NODE_ENV !== 'production') {
      const message = describeInvalidImage(src)
      if (message) warnOnce(message)
    }
  } catch {
    // Without a bundler, reading `process` in a browser throws.
  }
}
