/**
 * Public option and transform types, plus the option name lists that framework packages use to
 * separate them from HTML attributes.
 */

import type { ImageValue } from './image.ts'

/** A number, also accepted as a string: `400` or `'400'`. */
export type NumericValue = number | `${number}`

export type ImageFormat = 'gif' | 'jpg' | 'pjpg' | 'png' | 'webp'

/** Sanity’s URL parameters for background colour, blur, flip, saturation and sharpening. */
export type ImageModifiers = {
  /**
   * Background colour for transparent images (for example when converting a PNG or SVG to JPG):
   * 3, 4, 6 or 8 hex digits, with or without `#`, such as `'#ffffff'` or `'fff'`.
   */
  bg?: string | undefined
  /**
   * Blur, 1–2000, or 0 for none. It’s the amount at the image’s `width`: other files in the srcset
   * get more or less, so they all look the same.
   */
  blur?: number | undefined
  /** Flip horizontally, vertically or both. */
  flip?: 'h' | 'v' | 'hv' | undefined
  /** `-100` for greyscale, the only value the CDN supports. */
  sat?: -100 | undefined
  /** Sharpen, 1–100, or 0 for none. */
  sharp?: number | undefined
}

/** How the CDN transforms the image: its size, quality, format and modifiers. */
export type ImageTransform = {
  /**
   * The largest width the image is displayed at, in **pixels** (not an aspect-ratio unit): `400`
   * or `'400'`. The srcset goes up to twice that, for high-density screens. Without a `height`,
   * the image keeps its aspect ratio.
   */
  width?: NumericValue | undefined
  /**
   * The largest height the image is displayed at, in **pixels** (not an aspect-ratio unit): `300`
   * or `'300'`. Without a `width`, the image keeps its aspect ratio. With both, it’s cropped to
   * that aspect ratio around the hotspot.
   */
  height?: NumericValue | undefined
  /** Image quality, 0–100. Defaults to the `quality` of `createSanityImage`, or else the CDN’s. */
  quality?: NumericValue | undefined
  /**
   * Format served to all browsers, or `'auto'` for the best each supports, such as AVIF or WebP.
   * SVGs stay SVGs with `'auto'`, and are converted to any other format. Use `'png'` (or set
   * `modifiers.bg`) for transparent images, because a JPG is black where they’re transparent.
   * @default 'auto'
   */
  format?: ImageFormat | 'auto' | undefined
  /** Background colour, blur, flip, saturation and sharpening, such as `{ sat: -100 }` for greyscale. */
  modifiers?: ImageModifiers | undefined
}

/** The options of `createSanityImage`. */
export type SanityImageOptions = {
  /** Sanity project ID. */
  projectId: string
  /** Sanity dataset, such as `production`. */
  dataset: string
  /**
   * The widths of the files in every srcset, in pixels. Images without a `width` or `height` are
   * never wider than the largest one.
   * @default [320, 480, 640, 960, 1280, 1600, 1920, 2560]
   */
  widths?: readonly number[] | undefined
  /** The `quality` of images that don’t set their own, 0–100. If not set, the CDN decides. */
  quality?: NumericValue | undefined
}

/** Shared options of `<Image>`, `<Source>`, `getImageAttrs` and `getSourceAttrs`. */
type BaseElementOptions = ImageTransform & {
  /** The image field from your query. */
  src: ImageValue
  /**
   * How wide the image is on the page, so the browser can pick the right file. Passed to the
   * element as-is. Include `auto, ` yourself if you want browser-measured sizing alongside a
   * fallback.
   * @default `'auto, min(100vw, <width>px)'` with a `width` or `height`, else `'auto, 100vw'`; without `'auto'` for eager `<img>` and `<source>`
   */
  sizes?: string | undefined
}

/** The options of `<Source>` and `getSourceAttrs`. */
export type SourceOptions = BaseElementOptions

/** The options of `<Image>` and `getImageAttrs`. */
export type ImageOptions = BaseElementOptions & {
  /**
   * Defaults to the image’s `alt` field or `asset->altText`, if present. Otherwise it’s empty, and
   * screen readers skip the image.
   */
  alt?: string | null | undefined
  /** @default 'lazy' */
  loading?: 'eager' | 'lazy' | undefined
  /** @default 'async' */
  decoding?: 'async' | 'auto' | 'sync' | undefined
  fetchpriority?: 'high' | 'low' | 'auto' | undefined
}

/** The options of `getImageUrl`. */
export type ImageUrlOptions = ImageTransform

/** The options of `getImageDimensions`: pass the same values as for the image. */
export type ImageDimensionsOptions = Pick<ImageTransform, 'width' | 'height' | 'format'>

/** The options of `getObjectPosition`: pass the same values as for the image. */
export type ObjectPositionOptions = Pick<
  ImageTransform,
  'width' | 'height' | 'format' | 'modifiers'
>

/** The options of `getPlaceholder`: pass the same values as for the image. */
export type PlaceholderOptions = Pick<ImageTransform, 'width' | 'height' | 'format' | 'modifiers'>

// For framework packages and custom adapters. Plain lists, so bundlers can leave them out when
// they aren’t used. A type test checks that no option is missing.

/** The option names of `<Source>`. */
export const sourceOptionNames = [
  'src',
  'width',
  'height',
  'quality',
  'format',
  'modifiers',
  'sizes',
] as const

/** The option names of `<Image>`. */
export const imageOptionNames = [
  ...sourceOptionNames,
  'alt',
  'loading',
  'decoding',
  'fetchpriority',
] as const
