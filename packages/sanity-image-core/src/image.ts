/**
 * Reads the asset ID, crop, hotspot and alt text from an image returned by Sanity.
 */

// GROQ can return `null` for any field, or leave it out.

/** How much to cut off each side, from 0 to 1. */
export type CropValue = {
  top?: number | null | undefined
  bottom?: number | null | undefined
  left?: number | null | undefined
  right?: number | null | undefined
}

/** The centre of the hotspot, from 0 to 1. */
export type HotspotValue = { x?: number | null | undefined; y?: number | null | undefined }

/** Fields shared by all Sanity asset shapes. */
type AssetBase = { altText?: string | null | undefined }

/** The asset of an image field: a reference (`_ref`), or its document (`_id`). */
type AssetValue =
  | (AssetBase & { _ref: string | null | undefined; _id?: string | null | undefined })
  | (AssetBase & { _id: string | null | undefined; _ref?: string | null | undefined })

/** The asset’s document with the preview that `getPlaceholder` needs. The ID is required. */
type AssetWithPreview = AssetBase & {
  _id: string | null
  _ref?: string | null | undefined
  metadata: { lqip?: string | null | undefined; isOpaque?: boolean | null | undefined } | null
}

/**
 * An image from Sanity: the image field from your query. Its `asset` can be a reference, or the
 * asset’s document (`asset->`).
 *
 * If the image has an `alt` field (or `asset->altText`) with text, it’s used as the default `alt`.
 * `getPlaceholder` also needs the preview: `asset->{ _id, metadata { lqip, isOpaque } }`.
 */
export type ImageValue =
  | {
      asset?: AssetValue | AssetWithPreview | null | undefined
      crop?: CropValue | null | undefined
      hotspot?: HotspotValue | null | undefined
      /** Ignored if it isn’t text, such as an object with translations. */
      alt?: unknown
    }
  | null
  | undefined

/** The parts of an asset ID: `image-<hash>-<width>x<height>-<format>`. */
export type ParsedAssetId = {
  id: string
  hash: string
  dimensions: { width: number; height: number }
  format: string
}

const ASSET_ID_PATTERN = /^image-([\dA-Za-z]+)-(\d+)x(\d+)-(\w+)$/

/** Reads the parts of an asset ID. Returns `undefined` if it isn’t an image’s. */
export function parseAssetId(id: string): ParsedAssetId | undefined {
  const match = ASSET_ID_PATTERN.exec(id)
  if (!match) return undefined

  const [, hash, w, h, format] = match
  const width = Number(w)
  const height = Number(h)
  if (!hash || !format || !width || !height) return undefined

  return { id, hash, format, dimensions: { width, height } }
}

/** The data read from an image. */
export type ResolvedImage = {
  /** What the image points to: an asset ID, or a URL by mistake. Not set for an empty field. */
  reference?: string | undefined
  /** The parts of the asset ID. Not set if the reference isn’t a Sanity image’s ID. */
  asset?: ParsedAssetId | undefined
  crop?: CropValue | undefined
  hotspot?: HotspotValue | undefined
  alt?: string | undefined
}

/** Shape of common invalid inputs (like `image.asset` or `{ asset: { url } }`), read for dev warnings. */
type UntypedAsset = {
  _ref?: string | null | undefined
  _id?: string | null | undefined
  url?: string | null | undefined
}

/**
 * Whether the query returned the asset without its ID, such as `asset->{ metadata }`. Only a warning
 * needs it, so the annotation lets bundlers leave it out of production builds.
 */
/* @__NO_SIDE_EFFECTS__ */
export function isMissingId(image: ImageValue): boolean {
  const asset = image?.asset
  return Boolean(asset && typeof asset === 'object' && !('_ref' in asset) && !('_id' in asset))
}

/** Reads the image field, and drops the `null`s that queries return for empty fields. */
export function resolveImage(image: ImageValue): ResolvedImage {
  if (!image) return {}
  // The types don’t allow text, but a URL is a likely mistake.
  if (typeof image === 'string') return { reference: image }

  const id = image.asset?._ref || image.asset?._id
  // Without an ID, look for a likely mistake: a URL, or `image.asset` instead of `image`.
  const mistake: UntypedAsset =
    image.asset === undefined ? (image as UntypedAsset) : (image.asset ?? {})
  const assetAlt = typeof image.asset?.altText === 'string' ? image.asset.altText : undefined

  return {
    reference: id || mistake._ref || mistake._id || mistake.url || undefined,
    asset: id ? parseAssetId(id) : undefined,
    crop: image.crop ?? undefined,
    hotspot: image.hotspot ?? undefined,
    alt: typeof image.alt === 'string' ? image.alt : assetAlt,
  }
}
