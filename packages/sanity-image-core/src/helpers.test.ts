import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import type { MockInstance } from 'vite-plus/test'
import { getImageDimensions, getObjectPosition } from './helpers.ts'

const id = 'image-abc123-2000x1000-jpg'
const photo = { asset: { _ref: id } }
const svg = { asset: { _ref: 'image-abc123-200x100-svg' } }

let warn: MockInstance<typeof console.warn>

beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  warn.mockRestore()
})

describe('getObjectPosition', () => {
  const hotspot = { x: 0.25, y: 0.6 }

  it("returns the hotspot's position", () => {
    expect(getObjectPosition({ asset: { _ref: id }, hotspot })).toBe('25% 60%')
  })

  it("doesn't need a project, and doesn't warn", () => {
    expect(getObjectPosition({ asset: { _ref: id }, hotspot })).toBe('25% 60%')
    expect(getObjectPosition({ asset: { _ref: '/logo.png' } })).toBeUndefined()
    expect(warn).not.toHaveBeenCalled()
  })

  it('returns undefined without a hotspot or an image', () => {
    for (const image of [
      null,
      undefined,
      photo,
      { hotspot },
      { asset: { _ref: id }, hotspot: null },
    ]) {
      expect(getObjectPosition(image)).toBeUndefined()
    }
  })

  it('uses the centre for a missing side of the hotspot', () => {
    const image = { asset: { _ref: id }, hotspot: { x: 0.25, y: null } }
    expect(getObjectPosition(image)).toBe('25% 50%')
  })

  it("ignores the crop and flip of an SVG, because the CDN doesn't apply them", () => {
    const image = { ...svg, crop: { left: 0.2 }, hotspot }
    expect(getObjectPosition(image, { modifiers: { flip: 'h' } })).toBe('25% 60%')
  })

  it('flips a converted SVG when format is set', () => {
    const image = { ...svg, hotspot }
    expect(getObjectPosition(image, { format: 'png', modifiers: { flip: 'h' } })).toBe('75% 60%')
  })

  it('adjusts the position to the crop', () => {
    // The crop keeps x from 400 to 2000 and y from 0 to 800. The hotspot is at 500, 600.
    const crop = { left: 0.2, right: 0, top: 0, bottom: 0.2 }
    expect(getObjectPosition({ asset: { _ref: id }, crop, hotspot })).toBe('6.25% 75%')
  })

  it('adjusts the position to the width and height', () => {
    // Centred on x = 500, the square starts at 0. On x = 200, it can’t go past the edge.
    expect(getObjectPosition({ asset: { _ref: id }, hotspot }, { width: 800, height: 800 })).toBe(
      '50% 60%',
    )
    const image = { asset: { _ref: id }, hotspot: { x: 0.1, y: 0.6 } }
    expect(getObjectPosition(image, { width: 800, height: 800 })).toBe('20% 60%')
    // With only a width, the image isn’t cropped.
    expect(getObjectPosition(image, { width: 300 })).toBe('10% 60%')
  })

  it('adjusts the position to a flipped image', () => {
    const image = { asset: { _ref: id }, hotspot }
    expect(getObjectPosition(image, { modifiers: { flip: 'h' } })).toBe('75% 60%')
    expect(getObjectPosition(image, { modifiers: { flip: 'v' } })).toBe('25% 40%')
  })
})

describe('getImageDimensions', () => {
  it('returns the natural cropped dimensions without options (not capped at 2560px)', () => {
    const huge = { asset: { _ref: 'image-abc123-6000x4000-jpg' } }
    expect(getImageDimensions(huge)).toEqual({ width: 6000, height: 4000, aspectRatio: 1.5 })

    const cropped = { ...huge, crop: { left: 0.5, right: 0, top: 0, bottom: 0 } }
    expect(getImageDimensions(cropped)).toEqual({ width: 3000, height: 4000, aspectRatio: 0.75 })
  })

  it('returns the exact output dimensions with width and/or height', () => {
    expect(getImageDimensions(photo, { width: 800 })).toEqual({
      width: 800,
      height: 400,
      aspectRatio: 2,
    })
    expect(getImageDimensions(photo, { height: 250 })).toEqual({
      width: 500,
      height: 250,
      aspectRatio: 2,
    })
    expect(getImageDimensions(photo, { width: 600, height: 600 })).toEqual({
      width: 600,
      height: 600,
      aspectRatio: 1,
    })
  })

  it('never enlarges a bitmap, matching getImageUrl and Image', () => {
    const small = { asset: { _ref: 'image-abc123-800x600-jpg' } }
    expect(getImageDimensions(small, { width: 1200, height: 630 })).toEqual({
      width: 800,
      height: 420,
      aspectRatio: 800 / 420,
    })
  })

  it('scales SVGs to any requested size', () => {
    expect(getImageDimensions(svg)).toEqual({ width: 200, height: 100, aspectRatio: 2 })
    expect(getImageDimensions(svg, { width: 600 })).toEqual({
      width: 600,
      height: 300,
      aspectRatio: 2,
    })
    expect(getImageDimensions(svg, { width: 400, height: 400, format: 'png' })).toEqual({
      width: 400,
      height: 400,
      aspectRatio: 1,
    })
  })

  it("returns undefined without a valid image, and doesn't warn", () => {
    for (const image of [null, undefined, {}, { asset: { _ref: '/logo.png' } }]) {
      expect(getImageDimensions(image)).toBeUndefined()
    }
    expect(warn).not.toHaveBeenCalled()
  })
})
