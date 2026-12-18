/**
 * Responsive Sanity images for Solid, published as raw JSX under the `"solid"` export condition so
 * `@solidjs/vite-plugin` compiles `<img>` and `<source>` natively without pulling in `dynamic`.
 */

import {
  createSanityImage as createCoreSanityImage,
  imageOptionNames,
  sourceOptionNames,
} from 'sanity-image-core'
import type { SanityImageOptions } from 'sanity-image-core'
import { merge, omit, Show } from 'solid-js'
import type { ImageProps, SanityImage, SourceProps } from './types.ts'

export { getImageDimensions, getObjectPosition, getPlaceholder } from 'sanity-image-core'
export type * from './types.ts'

/**
 * Creates the components for your project. Call it once, in its own file, and import them from there.
 *
 * @example
 * export const { Image, Source, getImageUrl } = createSanityImage({
 *   projectId: 'abc123',
 *   dataset: 'production',
 * })
 */
export function createSanityImage(options: SanityImageOptions): SanityImage {
  const { getImageAttrs, getSourceAttrs, getImageUrl } = createCoreSanityImage(options)

  function Image(props: ImageProps) {
    const rest = omit(props, ...imageOptionNames)
    return (
      <Show when={getImageAttrs(props)}>
        {(attrs) => {
          const merged = merge(rest, attrs)
          return <img {...merged} />
        }}
      </Show>
    )
  }

  function Source(props: SourceProps) {
    const rest = omit(props, ...sourceOptionNames)
    return (
      <Show when={getSourceAttrs(props)}>
        {(attrs) => {
          const merged = merge(rest, attrs)
          return <source {...merged} />
        }}
      </Show>
    )
  }

  return { Image, Source, getImageAttrs, getSourceAttrs, getImageUrl }
}
