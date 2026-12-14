/**
 * Creates the CSS background that shows while an image loads, from Sanity’s `metadata.lqip`
 * preview.
 */

import { buildObjectPosition, getRegion, isBitmap } from './geometry.ts'
import type { Rect } from './geometry.ts'
import { resolveImage } from './image.ts'
import type { ImageValue } from './image.ts'
import type { ImageModifiers, PlaceholderOptions } from './options.ts'
import { warn } from './warn.ts'

/** Also makes sure the preview can’t add anything to the SVG or the CSS. */
const PREVIEW_PATTERN = /^data:image\/\w+;base64,[\w+/=]+$/

/** How wide Sanity’s previews are, in pixels (even for portrait images). */
const PREVIEW_WIDTH = 20

/** Encodes only what an unquoted CSS `url()` needs, because the whole value goes in the HTML. */
const encodeSvg = (svg: string) =>
  svg.replace(
    /[\s"'#%()<>]/g,
    (character) => `%${character.charCodeAt(0).toString(16).padStart(2, '0')}`,
  )

/** The asset’s metadata: `undefined` if the query didn’t ask for it, `null` if it’s empty. */
const getMetadata = (image: ImageValue) =>
  image?.asset && 'metadata' in image.asset ? image.asset.metadata : undefined

/**
 * Flips the preview in place around the centre of `region`. Reflecting around `region`’s centre
 * maps `region` onto itself, so `filterUnits="userSpaceOnUse"` stays aligned with the viewBox.
 */
function toFlipAttr(flip: ImageModifiers['flip'], region: Rect): string {
  const horizontal = flip?.includes('h')
  const vertical = flip?.includes('v')
  if (!horizontal && !vertical) return ''

  const x = horizontal ? 2 * region.x + region.width : 0
  const y = vertical ? 2 * region.y + region.height : 0
  return ` transform="translate(${x} ${y}) scale(${horizontal ? -1 : 1} ${vertical ? -1 : 1})"`
}

/**
 * Returns a CSS `background` with a blurred preview of the image, to show while it loads. Pass the
 * same `width`, `height`, `format` and `modifiers` as the image, so the preview has the same crop.
 * Returns `undefined` without a preview, or if the image is transparent, as it would show through.
 *
 * Your query needs the preview: `image { ..., asset->{ _id, metadata { lqip, isOpaque } } }`.
 *
 * @example
 * getPlaceholder(post.image) // 'url(data:image/svg+xml,…) 50% 50% / cover no-repeat'
 * getPlaceholder(post.image, { width: 800, height: 400 })
 */
export function getPlaceholder(
  image: ImageValue,
  options: PlaceholderOptions = {},
): string | undefined {
  const { width, height, format, modifiers } = options
  const { asset, crop, hotspot } = resolveImage(image)
  // Other formats, such as SVG, are often transparent, and the CDN doesn’t crop them.
  if (!asset || !isBitmap(asset)) return undefined

  const metadata = getMetadata(image)
  // The query asked for it, but the image has none.
  if (metadata === null) return undefined
  if (metadata?.lqip === undefined) {
    warn('no-preview', asset.id)
    return undefined
  }
  const { lqip, isOpaque } = metadata
  if (!lqip || isOpaque === false || !PREVIEW_PATTERN.test(lqip)) return undefined
  // Without `isOpaque`, only a JPEG is sure to be opaque.
  if (isOpaque == null && !lqip.startsWith('data:image/jpeg')) {
    if (isOpaque === undefined) warn('no-preview', asset.id)
    return undefined
  }
  const original = asset.dimensions

  const input = { asset, crop, hotspot, width, height, format, modifiers }
  const region = getRegion(input)
  const blur = Math.ceil(original.width / PREVIEW_WIDTH / 2)
  const greyscaleFilter =
    modifiers?.sat === -100 ? '<feColorMatrix type="saturate" values="0"/>' : ''

  // The preview is of the whole original, so the `viewBox` cuts it to the same area as the image.
  // Only that area is blurred: Safari draws nothing if the blurred area is too large.
  // Safari shows its pixels as blocks, so it’s blurred by half a pixel. That makes the edges
  // transparent, which `feFuncA` undoes.
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${region.x} ${region.y} ${region.width} ${region.height}">` +
    `<filter id="b" filterUnits="userSpaceOnUse" x="${region.x}" y="${region.y}" width="${region.width}" height="${region.height}" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="${blur}"/>${greyscaleFilter}<feComponentTransfer><feFuncA type="discrete" tableValues="1 1"/></feComponentTransfer></filter>` +
    `<image filter="url(#b)" width="${original.width}" height="${original.height}" preserveAspectRatio="none"${toFlipAttr(modifiers?.flip, region)} href="${lqip}"/></svg>`

  // The same position as `getObjectPosition`, for when CSS sets the shape.
  const position = buildObjectPosition(input) ?? '50% 50%'
  return `url(data:image/svg+xml,${encodeSvg(svg)}) ${position} / cover no-repeat`
}
