# Solid Sanity Image

Responsive Sanity `<img>` and `<source>` components for Solid, respecting the editor’s crop and hotspot. Works on the server and in the browser.

Solid 2 (`solid-js` and `@solidjs/web`), ESM only. Ships a `"solid"` JSX export for `@solidjs/vite-plugin`.

## Install

```sh
pnpm add solid-sanity-image
```

## Usage

Configure your Sanity project once and export the components:

```ts
// sanity-image.ts
import { createSanityImage } from 'solid-sanity-image'

export const { Image, Source, getImageUrl, getImageAttrs, getSourceAttrs } = createSanityImage({
  projectId: 'abc123',
  dataset: 'production',
})
```

Query the image field (`*[_type == "post"] { title, image }`) and pass it to `src`:

```tsx
import { Image } from './sanity-image'

export function Thumbnail(props: { post: Post }) {
  return <Image src={props.post.image} alt={props.post.title} />
}
```

`<Image>` renders a plain `<img>` with no wrapper or inline styles, and forwards all standard `<img>` props (`class`, `style`, `ref`, etc.).

## Common patterns

### Cropping to an aspect ratio

Pass both `width` and `height` in pixels to crop around the hotspot focal point:

```tsx
<Image src={props.post.image} alt={props.post.title} width={800} height={600} sizes="50vw" />
```

### Art direction

```tsx
<picture>
  <Source
    media="(width < 48rem)"
    src={props.post.mobileImage}
    width={800}
    height={800}
    sizes="100vw"
  />
  <Image src={props.post.image} alt={props.post.title} width={1600} height={900} sizes="50vw" />
</picture>
```

### Hotspot `object-position` and LQIP placeholder

Query `image { ..., asset->{ _id, metadata { lqip, isOpaque } } }` for placeholders:

```tsx
import { getObjectPosition, getPlaceholder } from 'solid-sanity-image'
import { Image } from './sanity-image'

export function Hero(props: { post: Post }) {
  return (
    <Image
      src={props.post.image}
      alt={props.post.title}
      sizes="100vw"
      style={{
        width: '100%',
        height: '80vh',
        'object-fit': 'cover',
        'object-position': getObjectPosition(props.post.image),
        background: getPlaceholder(props.post.image),
      }}
    />
  )
}
```

### Single URLs and dimensions

```ts
import { getImageDimensions } from 'solid-sanity-image'
import { getImageUrl } from './sanity-image'

const ogUrl = getImageUrl(post.image, {
  width: 1200,
  height: 630,
  format: 'jpg',
  modifiers: { bg: '#ffffff' },
})
const ogSize = getImageDimensions(post.image, { width: 1200, height: 630 })
```

## API

### `createSanityImage(options)`

| Option      | Default                                        | Description                                  |
| ----------- | ---------------------------------------------- | -------------------------------------------- |
| `projectId` | required                                       | Sanity project ID.                           |
| `dataset`   | required                                       | Sanity dataset.                              |
| `widths`    | `[320, 480, 640, 960, 1280, 1600, 1920, 2560]` | `srcset` widths in px. Replaces the default. |
| `quality`   | CDN default                                    | Default quality (`0`–`100`) for all images.  |

Returns `{ Image, Source, getImageUrl, getImageAttrs, getSourceAttrs }`.

### `<Image>` & `<Source>` props

| Prop              | Default                              | Description                                                                       |
| ----------------- | ------------------------------------ | --------------------------------------------------------------------------------- |
| `src`             | required                             | Sanity image field (`image` or `image { ..., asset-> }`). Not a URL.              |
| `width`, `height` | none                                 | Max display size in pixels. One scales, both crop around the hotspot focal point. |
| `sizes`           | `100vw` or `min(100vw, <width>px)`   | Used as-is when set. Lazy `<img>` defaults prepend `auto, `.                      |
| `quality`         | CDN default                          | `0`–`100`.                                                                        |
| `format`          | `'auto'`                             | `'auto'`, `'gif'`, `'jpg'`, `'pjpg'`, `'png'`, `'webp'`.                          |
| `modifiers`       | none                                 | `{ bg, blur, flip, sat, sharp }`.                                                 |
| `alt`             | `image.alt` → `asset.altText` → `''` | `<Image>` only. Non-string `alt` fields are ignored.                              |
| `loading`         | `'lazy'`                             | `<Image>` only. Use `'eager'` + `fetchpriority="high"` for the main LCP image.    |
| `decoding`        | `'async'`                            | `<Image>` only.                                                                   |
| `fetchpriority`   | none                                 | `<Image>` only.                                                                   |
| `media`           | required                             | `<Source>` only.                                                                  |

### Standalone helpers

Imported directly from `solid-sanity-image`, no project config needed. If `<Image>` uses `width`, `height`, `format`, or `modifiers`, pass them as the second argument:

| Function                              | Returns                                                                       |
| ------------------------------------- | ----------------------------------------------------------------------------- |
| `getImageDimensions(image, options?)` | `{ width, height, aspectRatio }`, or `undefined`.                             |
| `getObjectPosition(image, options?)`  | CSS `object-position` for the hotspot, or `undefined`.                        |
| `getPlaceholder(image, options?)`     | Blurred SVG CSS `background`, or `undefined` for transparent images and SVGs. |

## Good to know

- **Base CSS**: `img { display: block; max-width: 100%; height: auto; }` works well as a default. Add `width: 100%` when an image should always fill its container.
- **Lazy [`sizes="auto"`](https://html.spec.whatwg.org/multipage/rendering.html#img-contain-size)**: Lazy images without `sizes` default to `auto, …`. If your CSS sets `width: auto`, browsers fall back to 300px, so set a width or pass an explicit `sizes`.
- **No upscaling**: Images are never scaled past their original size. SVGs and single-size images omit `srcset`.
- **TypeScript**: `ImageValue` types the image field accepted by `src` and the helpers, including types generated by [Sanity TypeGen](https://www.sanity.io/docs/apis-and-sdks/sanity-typegen). All option and prop types, such as `SanityImageOptions`, `ImageProps`, `SourceProps`, and `ImageDimensions`, are exported with inline JSDoc.
