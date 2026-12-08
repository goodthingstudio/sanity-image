/**
 * Warns about likely mistakes, in development only.
 */

/** Limits how many warnings are kept in memory. */
const MAX_REMEMBERED = 1000

const warned = new Set<string>()

/**
 * Warns about a mistake, and how to fix it. Shows each message only once, even if the image renders
 * many times.
 */
export function warn(problem: 'no-id'): void
export function warn(problem: 'not-image' | 'no-preview', reference: string): void
export function warn(problem: 'no-id' | 'not-image' | 'no-preview', reference?: string): void {
  try {
    // Bundlers replace `process.env.NODE_ENV`, and leave all of this out of production builds. Keep
    // the messages inside the `if` for that.
    if (process.env.NODE_ENV !== 'production') {
      const message = {
        'no-id': 'Skipped an image: its `asset` has no `_id` or `_ref`, so add one to your query.',
        'not-image': `Skipped "${reference}": \`src\` needs an image field. Pass \`image\`, not \`image.asset\`. For an asset ID, pass \`{ asset: { _ref: id } }\`. URLs don't work, so query \`asset\` instead of its URL, and use a plain <img> for images that aren't from Sanity.`,
        'no-preview': `No placeholder for "${reference}": query its preview with \`asset->{ _id, metadata { lqip, isOpaque } }\`.`,
      }[problem]
      if (warned.has(message)) return
      if (warned.size >= MAX_REMEMBERED) warned.clear()
      warned.add(message)
      console.warn(`[sanity-image] ${message}`)
    }
  } catch {
    // Without a bundler, reading `process` in a browser throws.
  }
}
