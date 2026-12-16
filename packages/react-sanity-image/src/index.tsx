/**
 * Responsive Sanity images for React. The components use no hooks or context, and work in Server
 * Components.
 */

import type { ComponentProps, ReactElement } from 'react'
import {
  createSanityImage as createCoreSanityImage,
  imageOptionNames as coreImageOptionNames,
  sourceOptionNames as coreSourceOptionNames,
} from 'sanity-image-core'
import type {
  ImageAttrs as CoreImageAttrs,
  ImageOptions as CoreImageOptions,
  ImageUrlOptions,
  ImageValue,
  SanityImageOptions,
  SourceAttrs as CoreSourceAttrs,
  SourceOptions,
} from 'sanity-image-core'

export { getImageDimensions, getObjectPosition, getPlaceholder } from 'sanity-image-core'
export type {
  CropValue,
  HotspotValue,
  ImageDimensions,
  ImageDimensionsOptions,
  ImageFormat,
  ImageModifiers,
  ImageTransform,
  ImageUrlOptions,
  ImageValue,
  NumericValue,
  ObjectPositionOptions,
  PlaceholderOptions,
  SanityImageOptions,
  SourceOptions,
} from 'sanity-image-core'

/** The options of `<Image>` and `getImageAttrs`. */
export type ImageOptions = Omit<CoreImageOptions, 'fetchpriority'> & {
  /** React’s name for `fetchpriority`. */
  fetchPriority?: CoreImageOptions['fetchpriority']
}

/** The `<img>` attributes, with React’s names. */
export type ImageAttrs = Omit<CoreImageAttrs, 'fetchpriority' | 'srcset'> & {
  fetchPriority?: CoreImageAttrs['fetchpriority']
  srcSet?: string | undefined
}

/** The `<source>` attributes, with React’s names and without `media`. */
export type SourceAttrs = Omit<CoreSourceAttrs, 'srcset'> & {
  srcSet: string
}

/** React throws an error if an `<img>` or a `<source>` has content. */
type ContentProps = 'children' | 'dangerouslySetInnerHTML'

export type ImageProps = ImageOptions &
  Omit<ComponentProps<'img'>, ContentProps | keyof ImageAttrs | keyof ImageOptions>

export type SourceProps = SourceOptions &
  Omit<
    ComponentProps<'source'>,
    'media' | ContentProps | keyof SourceAttrs | keyof SourceOptions
  > & {
    /** When to use this image: `(width < 48rem)`. The browser uses the first match. */
    media: string
  }

/** The option names of `<Image>`, using React’s `fetchPriority` instead of `fetchpriority`. */
const imageOptionNames = new Set<string>([
  ...coreImageOptionNames.filter((name) => name !== 'fetchpriority'),
  'fetchPriority',
])
const sourceOptionNames = new Set<string>(coreSourceOptionNames)

/** Splits the props into the options, and the rest, such as `className`, for the element. */
function splitProps<Options extends object, Props extends object>(
  props: Props,
  names: ReadonlySet<string>,
) {
  const options: Record<string, unknown> = {}
  const rest: Record<string, unknown> = {}
  for (const [name, value] of Object.entries(props)) {
    const target = names.has(name) ? options : rest
    target[name] = value
  }
  return [options, rest] as [Options, Record<string, unknown>]
}

/** The components and functions returned by `createSanityImage`. */
export type SanityImage = {
  /**
   * A responsive `<img>` that respects the image’s crop and hotspot. Other props, such as
   * `className` or `ref`, are passed to the `<img>`.
   *
   * @example
   * <Image src={post.image} alt={post.title} sizes="50vw" />
   */
  Image: (props: ImageProps) => ReactElement | null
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
  Source: (props: SourceProps) => ReactElement | null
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
  const sanityImage = createCoreSanityImage(options)

  function getImageAttrs({ fetchPriority, ...rest }: ImageOptions): ImageAttrs | undefined {
    const attrs = sanityImage.getImageAttrs({ ...rest, fetchpriority: fetchPriority })
    if (!attrs) return undefined

    // Use React’s names, and keep `src` last.
    const { fetchpriority, srcset, src, ...other } = attrs
    return { ...other, fetchPriority: fetchpriority, srcSet: srcset, src }
  }

  function getSourceAttrs(sourceOptions: SourceOptions): SourceAttrs | undefined {
    const attrs = sanityImage.getSourceAttrs(sourceOptions)
    if (!attrs) return undefined

    const { srcset, ...other } = attrs
    return { ...other, srcSet: srcset }
  }

  function Image(props: ImageProps) {
    const [imageOptions, rest] = splitProps<ImageOptions, ImageProps>(props, imageOptionNames)
    const attrs = getImageAttrs(imageOptions)
    return attrs ? <img {...rest} {...attrs} /> : null
  }

  function Source(props: SourceProps) {
    const [sourceOptions, rest] = splitProps<SourceOptions, SourceProps>(props, sourceOptionNames)
    const attrs = getSourceAttrs(sourceOptions)
    return attrs ? <source {...rest} {...attrs} /> : null
  }

  return { Image, Source, getImageAttrs, getSourceAttrs, getImageUrl: sanityImage.getImageUrl }
}
