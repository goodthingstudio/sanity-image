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

  const width = Number(match[2])
  const height = Number(match[3])
  if (!width || !height) return undefined

  return { id, hash: match[1]!, format: match[4]!, dimensions: { width, height } }
}

/** The data read from an image. */
export type ResolvedImage = {
  /** The parts of the asset ID. Not set if the image is empty or not a Sanity image ID. */
  asset?: ParsedAssetId | undefined
  crop?: CropValue | undefined
  hotspot?: HotspotValue | undefined
  alt?: string | undefined
}

/** Reads the image field, and drops the `null`s that queries return for empty fields. */
export function resolveImage(image: ImageValue): ResolvedImage {
  if (!image || typeof image !== 'object') return {}

  const id = image.asset?._ref || image.asset?._id
  const asset = id ? parseAssetId(id) : undefined
  if (!asset) return {}

  const assetAlt = typeof image.asset?.altText === 'string' ? image.asset.altText : undefined
  return {
    asset,
    crop: image.crop ?? undefined,
    hotspot: image.hotspot ?? undefined,
    alt: typeof image.alt === 'string' ? image.alt : assetAlt,
  }
}
