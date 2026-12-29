/**
 * Responsive Sanity images for Vue.
 */

import {
  createSanityImage as createCoreSanityImage,
  imageOptionNames,
  sourceOptionNames,
} from 'sanity-image-core'
import type {
  ImageAttrs,
  ImageOptions,
  ImageUrlOptions,
  ImageValue,
  SanityImageOptions,
  SourceAttrs,
  SourceOptions,
} from 'sanity-image-core'
import { computed, defineComponent, h } from 'vue'
import type {
  DefineSetupFnComponent,
  ImgHTMLAttributes,
  SlotsType,
  SourceHTMLAttributes,
} from 'vue'

export { getImageDimensions, getObjectPosition, getPlaceholder } from 'sanity-image-core'
export type {
  ImageAttrs,
  ImageDimensions,
  ImageModifiers,
  ImageOptions,
  ImageUrlOptions,
  ImageValue,
  SanityImageOptions,
  SourceAttrs,
  SourceOptions,
} from 'sanity-image-core'

/** Void elements (`<img>`, `<source>`) cannot have content, and the component sets `srcset`. */
type ForbiddenAttrs = {
  srcset?: never
  innerHTML?: never
  innerText?: never
  textContent?: never
}

type NoSlots = SlotsType<Record<never, never>>

export type ImageProps = ImageOptions &
  Omit<ImgHTMLAttributes, keyof ImageAttrs | keyof ImageOptions | keyof ForbiddenAttrs> &
  ForbiddenAttrs

export type SourceProps = SourceOptions &
  Omit<
    SourceHTMLAttributes,
    'media' | keyof SourceAttrs | keyof SourceOptions | keyof ForbiddenAttrs
  > &
  ForbiddenAttrs & {
    /** When to use this image: `(width < 48rem)`. The browser uses the first match. */
    media: string
  }

/** The components and functions returned by `createSanityImage`. */
export type SanityImage = {
  /**
   * A responsive `<img>` that respects the image’s crop and hotspot. Other attributes, such
   * as `class`, are passed to the `<img>`.
   *
   * @example
   * <Image :src="post.image" :alt="post.title" sizes="50vw" />
   */
  Image: DefineSetupFnComponent<ImageProps, Record<never, never>, NoSlots>
  /**
   * Shows a different image or aspect ratio when `media` matches. Use it in a `<picture>`, before
   * the `<Image>`.
   *
   * @example
   * <picture>
   *   <Source media="(width < 48rem)" :src="post.mobileImage" width="800" height="800" sizes="100vw" />
   *   <Image :src="post.image" :alt="post.title" width="1600" height="900" sizes="50vw" />
   * </picture>
   */
  Source: DefineSetupFnComponent<SourceProps, Record<never, never>, NoSlots>
  /**
   * Returns the `<img>` attributes, for your own markup. Returns `undefined` if there’s no valid
   * image.
   */
  getImageAttrs: (options: ImageOptions) => ImageAttrs | undefined
  /**
   * Returns the `<source>` attributes, for custom `<picture>` markup. Returns `undefined` if
   * there’s no valid image.
   */
  getSourceAttrs: (options: SourceOptions) => SourceAttrs | undefined
  /**
   * Returns a single CDN URL for an Open Graph image or CSS background, without building a
   * `srcset`. Returns `undefined` if there’s no valid image.
   *
   * @example
   * getImageUrl(post.image, { width: 1200, height: 630, format: 'jpg' })
   */
  getImageUrl: (image: ImageValue, options?: ImageUrlOptions) => string | undefined
}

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

  const Image = defineComponent(
    (props: ImageProps, { attrs: rest }) => {
      const attrs = computed(() => getImageAttrs(props))
      // Other attributes, such as `crossorigin`, go first, so `src` is still set last.
      return () => (attrs.value ? h('img', { ...rest, ...attrs.value }) : null)
    },
    // Vue needs the prop names when it runs. The types come from `ImageProps`.
    { name: 'Image', inheritAttrs: false, props: [...imageOptionNames], slots: {} as NoSlots },
  )

  const Source = defineComponent(
    (props: SourceProps, { attrs: rest }) => {
      const attrs = computed(() => getSourceAttrs(props))
      // `media` is one of the other attributes.
      return () => (attrs.value ? h('source', { ...rest, ...attrs.value }) : null)
    },
    { name: 'Source', inheritAttrs: false, props: [...sourceOptionNames], slots: {} as NoSlots },
  )

  return { Image, Source, getImageAttrs, getSourceAttrs, getImageUrl }
}
