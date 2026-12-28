/**
 * Warns about likely mistakes, in development only.
 */

import type { ImageValue } from './image.ts'

/** Shape of common invalid inputs (like `image.asset` or `{ asset: { url } }`), read for dev warnings. */
type UntypedAsset = {
  _ref?: string | null | undefined
  _id?: string | null | undefined
  url?: string | null | undefined
}

const warned = new Set<string>()

function emit(problem: 'no-id'): void
function emit(problem: 'not-image' | 'no-preview', reference: string): void
function emit(problem: 'no-id' | 'not-image' | 'no-preview', reference?: string): void {
  const message = {
    'no-id': 'Skipped an image: its `asset` has no `_id` or `_ref`, so add one to your query.',
    'not-image': `Skipped "${reference}": \`src\` needs an image field. Pass \`image\`, not \`image.asset\`. For an asset ID, pass \`{ asset: { _ref: id } }\`. URLs don't work, so query \`asset\` instead of its URL, and use a plain <img> for images that aren't from Sanity.`,
    'no-preview': `No placeholder for "${reference}": query its preview with \`asset->{ _id, metadata { lqip, isOpaque } }\`.`,
  }[problem]
  if (warned.has(message)) return
  warned.add(message)
  console.warn(`[sanity-image] ${message}`)
}

/**
 * Warns about a missing preview, and how to fix it. Shows each message only once, even if the image
 * renders many times.
 */
export function warnNoPreview(reference: string): void {
  try {
    // Bundlers replace `process.env.NODE_ENV`, and leave all of this out of production builds. Keep
    // the messages inside the `if` for that.
    if (process.env.NODE_ENV !== 'production') {
      emit('no-preview', reference)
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
      if (!src) return
      if (typeof src === 'string') {
        emit('not-image', src)
        return
      }
      const asset = src.asset
      const mistake: UntypedAsset = asset === undefined ? (src as UntypedAsset) : (asset ?? {})
      const reference = asset?._ref || asset?._id || mistake._ref || mistake._id || mistake.url
      if (reference) emit('not-image', reference)
      else if (asset && typeof asset === 'object' && !('_ref' in asset) && !('_id' in asset)) {
        emit('no-id')
      }
    }
  } catch {
    // Without a bundler, reading `process` in a browser throws.
  }
}
