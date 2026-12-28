/**
 * Responsive Sanity images for Solid. Written without JSX as the universal fallback when Solid’s
 * JSX compiler isn’t used (apps using `@solidjs/vite-plugin` pick up the `"solid"` JSX entry).
 */

import { dynamic } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import {
  createSanityImage as createCoreSanityImage,
  imageOptionNames,
  sourceOptionNames,
} from 'sanity-image-core'
import type { SanityImageOptions } from 'sanity-image-core'
import { createComponent, merge, omit, Show } from 'solid-js'
import type { Accessor } from 'solid-js'
import type { ImageProps, SanityImage, SourceProps } from './types.ts'

export { getImageDimensions, getObjectPosition, getPlaceholder } from 'sanity-image-core'
export type * from './types.ts'

const ImgElement = /* @__PURE__ */ dynamic(() => 'img', { static: true })
const SourceElement = /* @__PURE__ */ dynamic(() => 'source', { static: true })

/**
 * Renders the element when there’s an image. `Show` keeps the attributes, and only builds them
 * again when an option changes. It’s cast to simpler types, because `createComponent` can’t work
 * out the original ones.
 */
const renderWhen = <T>(build: () => T | undefined, render: (attrs: Accessor<T>) => JSX.Element) =>
  createComponent(
    Show as (props: { when: T | undefined; children: typeof render }) => JSX.Element,
    {
      get when() {
        return build()
      },
      children: render,
    },
  )

/**
 * Configures your Sanity project once and returns typed components and helpers.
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
    return renderWhen(
      // Only the options are read, so changing another prop, such as `class`, doesn’t rebuild the
      // URLs.
      () => getImageAttrs(props),
      (attrs) => createComponent(ImgElement, merge(rest, attrs)),
    )
  }

  function Source(props: SourceProps) {
    const rest = omit(props, ...sourceOptionNames)
    return renderWhen(
      () => getSourceAttrs(props),
      (attrs) => createComponent(SourceElement, merge(rest, attrs)),
    )
  }

  return { Image, Source, getImageAttrs, getSourceAttrs, getImageUrl }
}
