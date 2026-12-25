# sanity-image

Responsive Sanity images for React, Solid, Vue and plain JavaScript.

> This is a community package, not an official Sanity integration.

## Features

- **Just an `<img>` or `<source>`**: no wrapper elements, no injected styles, full prop passthrough
- **Crop & hotspot built in**: respects the editor’s Sanity crop and focal point, with zero extra config
- **Responsive by default**: automatic `srcset`, `sizes="auto"`, AVIF/WebP (`auto=format`), and never upscales
- **Art direction ready**: pair `<Source>` and `<Image>` inside a standard `<picture>`
- **Configure once, fully typed**: Sanity TypeGen compatible, RSC-ready, zero dependencies (~2 kB)
- **Tree-shakeable helpers**: opt-in LQIP placeholders, hotspot `object-position`, single URLs, and dimensions

## Get started

Pick your framework and follow the setup.

| Framework        | Package                                                       |
| ---------------- | ------------------------------------------------------------- |
| React            | [`react-sanity-image`](packages/react-sanity-image/README.md) |
| Solid            | [`solid-sanity-image`](packages/solid-sanity-image/README.md) |
| Vue              | [`vue-sanity-image`](packages/vue-sanity-image/README.md)     |
| Plain JavaScript | [`sanity-image-core`](packages/sanity-image-core/README.md)   |

## License

[MIT](LICENSE)
