# Sanity Image Core

Responsive Sanity `<img>` and `<source>` attributes and helpers for JavaScript, respecting the editor’s crop and hotspot.

Zero dependencies, ESM only

Using a framework? See [React](https://github.com/goodthingstudio/sanity-image/tree/main/packages/react-sanity-image#readme), [Solid](https://github.com/goodthingstudio/sanity-image/tree/main/packages/solid-sanity-image#readme), or [Vue](https://github.com/goodthingstudio/sanity-image/tree/main/packages/vue-sanity-image#readme).

## Install

```sh
pnpm add sanity-image-core
```

## Usage

Create the helpers once for your project:

```ts
// sanity-image.ts
import { createSanityImage } from 'sanity-image-core'

export const { getImageAttrs, getSourceAttrs, getImageUrl } = createSanityImage({
  projectId: 'abc123',
  dataset: 'production',
})
```

Query the image field (`*[_type == "post"] { title, image }`), then generate attributes or URLs:

```ts
import { getImageDimensions, getObjectPosition, getPlaceholder } from 'sanity-image-core'
import { getImageAttrs, getImageUrl, getSourceAttrs } from './sanity-image'

// <img> and <source> attributes
const imgAttrs = getImageAttrs({ src: post.image, alt: post.title })
const sourceAttrs = getSourceAttrs({ src: post.image, width: 1600, height: 900, sizes: '50vw' })

// Single URL (Open Graph, CSS background, etc.)
const ogUrl = getImageUrl(post.image, {
  width: 1200,
  height: 630,
  format: 'jpg',
  modifiers: { bg: '#ffffff' },
})

// Stateless helpers (no projectId needed)
const dimensions = getImageDimensions(post.image) // { width, height, aspectRatio }
const position = getObjectPosition(post.image) // '32.5% 60%'
const placeholder = getPlaceholder(post.image) // 'url(data:image/svg+xml,…) … / cover no-repeat'
```

## API

### `createSanityImage(options)`

| Option      | Default                                        | Description                                  |
| ----------- | ---------------------------------------------- | -------------------------------------------- |
| `projectId` | required                                       | Sanity project ID.                           |
| `dataset`   | required                                       | Sanity dataset.                              |
| `widths`    | `[320, 480, 640, 960, 1280, 1600, 1920, 2560]` | `srcset` widths in px. Replaces the default. |
| `quality`   | CDN default                                    | Default quality (`0`–`100`) for all images.  |

Returns `{ getImageAttrs, getSourceAttrs, getImageUrl }`.

### Functions

| Function                              | Returns                                                            |
| ------------------------------------- | ------------------------------------------------------------------ |
| `getImageAttrs(options)`              | `<img>` attributes, or `undefined` if empty/invalid.               |
| `getSourceAttrs(options)`             | `<source>` attributes, or `undefined`.                             |
| `getImageUrl(image, options?)`        | Single CDN URL without building a `srcset`, or `undefined`.        |
| `getImageDimensions(image, options?)` | `{ width, height, aspectRatio }`, or `undefined`.                  |
| `getObjectPosition(image, options?)`  | CSS `object-position` for the hotspot, or `undefined`.             |
| `getPlaceholder(image, options?)`     | Blurred SVG CSS `background` from `metadata.lqip`, or `undefined`. |

### Image options

| Option            | Default                              | Description                                                                       |
| ----------------- | ------------------------------------ | --------------------------------------------------------------------------------- |
| `src`             | required                             | Sanity image field (`image` or `image { ..., asset-> }`).                         |
| `width`, `height` | none                                 | Max display size in pixels. One scales, both crop around the hotspot focal point. |
| `sizes`           | `100vw` or `min(100vw, <width>px)`   | Used as-is when set. Lazy `<img>` defaults prepend `auto, `.                      |
| `format`          | `'auto'`                             | `getImageUrl` only. `'auto'`, `'gif'`, `'jpg'`, `'pjpg'`, `'png'`, `'webp'`.      |
| `modifiers`       | none                                 | `{ bg, blur, flip, q, sat, sharp }`.                                              |
| `alt`             | `image.alt` → `asset.altText` → `''` | `getImageAttrs` only. Non-string `alt` fields (e.g. translations) are ignored.    |
| `loading`         | `'lazy'`                             | `getImageAttrs` only.                                                             |
| `decoding`        | `'async'`                            | `getImageAttrs` only.                                                             |
| `fetchpriority`   | none                                 | `getImageAttrs` only.                                                             |

For `getPlaceholder`, include preview metadata in your query: `image { ..., asset->{ _id, metadata { lqip, isOpaque } } }`.

When setting attributes by hand (for example with `setAttribute`), skip `undefined` values (`srcset`, `sizes`, `fetchpriority`) so the browser doesn’t receive literal `"undefined"` attributes.

All options and types, such as `ImageValue`, `SanityImageOptions`, `ImageOptions`, `SourceOptions`, and `ImageDimensions`, include full JSDoc in the TypeScript definitions. For custom framework adapters, `imageOptionNames` and `sourceOptionNames` are also exported.

## Good to know

- **Lazy [`sizes="auto"`](https://html.spec.whatwg.org/multipage/rendering.html#img-contain-size)**: Lazy images without `sizes` default to `auto, …`. If your CSS sets `width: auto`, browsers fall back to 300px, so set a width or pass an explicit `sizes`.
- **Hex `modifiers.bg` alpha order**: 4- and 8-digit hex colours on Sanity’s CDN use `ARGB` and `AARRGGBB` (alpha first, unlike CSS).

## Credits

Inspired by [`@sanity-image/url-builder`](https://github.com/coreyward/sanity-image) and Sanity’s [`@sanity/image-url`](https://github.com/sanity-io/image-url).
