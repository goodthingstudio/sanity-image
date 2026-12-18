/**
 * Public types for `solid-sanity-image`, shared by the universal and Solid-JSX entry points.
 */

import type { JSX } from '@solidjs/web'
import type {
  ImageAttrs,
  ImageOptions,
  ImageUrlOptions,
  ImageValue,
  SourceAttrs,
  SourceOptions,
} from 'sanity-image-core'

export type {
  CropValue,
  HotspotValue,
  ImageAttrs,
  ImageDimensions,
  ImageDimensionsOptions,
  ImageFormat,
  ImageModifiers,
  ImageOptions,
  ImageTransform,
  ImageUrlOptions,
  ImageValue,
  NumericValue,
  ObjectPositionOptions,
  PlaceholderOptions,
  SanityImageOptions,
  SourceAttrs,
  SourceOptions,
} from 'sanity-image-core'

/** Void elements (`<img>`, `<source>`) cannot have content. */
type ContentProps = 'children' | 'innerHTML' | 'textContent'

export type ImageProps = ImageOptions &
  Omit<JSX.IntrinsicElements['img'], ContentProps | keyof ImageAttrs | keyof ImageOptions>

export type SourceProps = SourceOptions &
  Omit<
    JSX.IntrinsicElements['source'],
    'media' | ContentProps | keyof SourceAttrs | keyof SourceOptions
  > & {
    /** When to use this image: `(width < 48rem)`. The browser uses the first match. */
    media: string
  }

/** The components and functions returned by `createSanityImage`. */
export type SanityImage = {
  /**
   * A responsive `<img>` that respects the image’s crop and hotspot. Other props, such as
   * `class` or `ref`, are passed to the `<img>`.
   *
   * @example
   * <Image src={post.image} alt={post.title} sizes="50vw" />
   */
  Image: (props: ImageProps) => JSX.Element
  /**
   * Shows a different image or aspect ratio when `media` matches. Use it in a `<picture>`, before
   * the `<Image>`.
   *
   * @example
   * <picture>
   *   <Source media="(width < 48rem)" src={post.mobileImage} width={800} height={800} sizes="100vw" />
   *   <Image src={post.image} alt={post.title} width={1600} height={900} sizes="50vw" />
   * </picture>
   */
  Source: (props: SourceProps) => JSX.Element
  /**
   * Returns the `<img>` attributes, for your own markup. Returns `undefined` if there’s no valid
   * image.
   */
  getImageAttrs: (options: ImageOptions) => ImageAttrs | undefined
  /**
   * Returns the `<source>` attributes, for custom `<picture>` markup or `<link rel="preload">`.
   * Returns `undefined` if there’s no valid image.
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
