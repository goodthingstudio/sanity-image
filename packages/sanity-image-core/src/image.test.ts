import { describe, expect, it } from 'vite-plus/test'
import { parseAssetId, resolveImage } from './image.ts'

const hash = '928ac96d53b0c9049836c86ff25fd3c009039a16'
const id = `image-${hash}-2000x1000-jpg`
const url = `https://cdn.sanity.io/images/p/d/${hash}-2000x1000.jpg`
const asset = { id, hash, format: 'jpg', dimensions: { width: 2000, height: 1000 } }

describe('parseAssetId', () => {
  it('reads the id, hash, size and format', () => {
    expect(parseAssetId(id)).toEqual(asset)
  })

  it('reads older IDs with uppercase letters', () => {
    expect(parseAssetId('image-G3i4emG6B8JnTmGoN0UjgAp8-300x450-jpg')).toMatchObject({
      hash: 'G3i4emG6B8JnTmGoN0UjgAp8',
      dimensions: { width: 300, height: 450 },
    })
  })

  it.each(['', '/logo.png', `file-${hash}-pdf`, `image-${hash}`])('rejects %j', (value) => {
    expect(parseAssetId(value)).toBeUndefined()
  })
})

describe('resolveImage', () => {
  const crop = { top: 0.1, bottom: 0, left: 0, right: 0 }
  const hotspot = { x: 0.3, y: 0.6, width: 0.5, height: 0.5 }

  it('reads an image field with a crop, hotspot and alt', () => {
    const field = { asset: { _ref: id }, crop, hotspot, alt: 'A' }
    expect(resolveImage(field)).toEqual({ reference: id, asset, crop, hotspot, alt: 'A' })
  })

  it('falls back to asset.altText when image.alt is absent or not text', () => {
    expect(resolveImage({ asset: { _id: id, altText: 'From asset' } })).toEqual({
      reference: id,
      asset,
      alt: 'From asset',
    })
    expect(resolveImage({ asset: { _id: id, altText: 'From asset' }, alt: 'From field' }).alt).toBe(
      'From field',
    )
    expect(resolveImage({ asset: { _id: id, altText: 'From asset' }, alt: { en: 'A' } }).alt).toBe(
      'From asset',
    )
    expect(resolveImage({ asset: { _id: id, altText: null } }).alt).toBeUndefined()
  })

  it('reads an image field with null values', () => {
    const field = { asset: { _ref: id }, crop: null, hotspot: null, alt: null }
    expect(resolveImage(field)).toEqual({ reference: id, asset })
  })

  it.each([
    ['a reference', { asset: { _ref: id } }],
    ['a dereferenced asset', { asset: { _id: id } }],
    ['a dereferenced asset with its URL', { asset: { _id: id, url } }],
  ])('reads the ID of %s', (_, source) => {
    expect(resolveImage(source)).toEqual({ reference: id, asset })
  })

  it("returns no asset for anything that isn't an image's ID", () => {
    for (const source of [
      { asset: { _ref: `file-${hash}-pdf` } },
      { asset: { _ref: 'image-bad' } },
      // The types don’t allow these: text, a URL, and `image.asset` instead of `image`.
      '/logo.png' as never,
      id as never,
      url as never,
      { asset: { url } } as never,
      { _ref: id } as never,
      { _id: id, url } as never,
      { url } as never,
    ]) {
      const { reference, asset } = resolveImage(source)
      expect(reference).toBeDefined()
      expect(asset).toBeUndefined()
    }
  })

  it('returns no reference for an empty field', () => {
    for (const source of [
      null,
      undefined,
      '' as never,
      {},
      { asset: null },
      { asset: { _ref: null } },
    ]) {
      expect(resolveImage(source).reference).toBeUndefined()
    }
  })
})
