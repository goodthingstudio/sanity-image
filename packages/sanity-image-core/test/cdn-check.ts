/**
 * Tests the URLs on the real Sanity CDN. Checks that they load, have the right size, are never
 * enlarged and show the right part of the image.
 *
 * Upload `crop-test-1002x601.png` to your dataset first. The colour of each pixel stores its
 * position: R = x & 255, G = y & 255, B = (x >> 8) << 4 | (y >> 8). The image is 1002px wide to
 * test crops that fall on half pixels.
 *
 * Usage: vp run sanity-image-core#test:cdn <projectId> <dataset> <assetId>
 */
import { inflateSync } from 'node:zlib'
import { buildImage } from '../src/builder.ts'
import { parseAssetId } from '../src/image.ts'

const [projectId, dataset, id] = process.argv.slice(2)
if (!projectId || !dataset || !id)
  throw new Error('Usage: vp run test:cdn <projectId> <dataset> <assetId>')
const options = {
  baseUrl: `https://cdn.sanity.io/images/${projectId}/${dataset}/`,
  widths: [320, 640],
}
const asset = parseAssetId(id)
if (!asset) throw new Error(`"${id}" isn't an image asset ID`)
const original = asset.dimensions

type Png = { width: number; height: number; at: (x: number, y: number) => [number, number, number] }

function decodePng(buffer: Buffer): Png {
  let offset = 8
  let width = 0,
    height = 0,
    colorType = 0
  const data: Buffer[] = []
  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset)
    const type = buffer.toString('ascii', offset + 4, offset + 8)
    const body = buffer.subarray(offset + 8, offset + 8 + length)
    if (type === 'IHDR') {
      width = body.readUInt32BE(0)
      height = body.readUInt32BE(4)
      if (body[8] !== 8) throw new Error(`bit depth ${body[8]}`)
      colorType = body[9]!
      if (body[12] !== 0) throw new Error('interlaced PNG')
    }
    if (type === 'IDAT') data.push(body)
    offset += 12 + length
  }
  const channels = colorType === 2 ? 3 : colorType === 6 ? 4 : 0
  if (!channels) throw new Error(`colour type ${colorType}`)
  const raw = inflateSync(Buffer.concat(data))
  const stride = width * channels
  const out = Buffer.alloc(height * stride)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]!
    for (let i = 0; i < stride; i++) {
      const x = raw[y * (stride + 1) + 1 + i]!
      const a = i >= channels ? out[y * stride + i - channels]! : 0
      const b = y > 0 ? out[(y - 1) * stride + i]! : 0
      const c = y > 0 && i >= channels ? out[(y - 1) * stride + i - channels]! : 0
      const p = a + b - c
      const paeth =
        Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c)
          ? a
          : Math.abs(p - b) <= Math.abs(p - c)
            ? b
            : c
      const predictor = [0, a, b, (a + b) >> 1, paeth][filter]!
      out[y * stride + i] = (x + predictor) & 255
    }
  }
  return {
    width,
    height,
    at: (x, y) => {
      const i = y * stride + x * channels
      return [out[i]!, out[i + 1]!, out[i + 2]!]
    },
  }
}

/** Gets a pixel’s original position from its colour. */
const coords = ([r, g, b]: [number, number, number]) => [((b >> 4) << 8) | r, ((b & 15) << 8) | g]

async function fetchPng(url: string) {
  const response = await fetch(url)
  if (!response.ok) return { status: response.status, png: undefined }
  return { status: response.status, png: decodePng(Buffer.from(await response.arrayBuffer())) }
}

let failed = 0
function report(ok: boolean, label: string, detail = '') {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  ${detail}` : ''}`)
}

// Most cases ask for the area at its full size, so nothing is scaled and every pixel can be
// compared. The others only have their corners compared.
const cases = [
  { name: 'quarter crop on a 1002px side (the old 1003px bug)', crop: { left: 0.25 }, width: 751 },
  {
    name: 'crop on every side',
    crop: { left: 0.1, right: 0.2, top: 1 / 3, bottom: 0.1 },
    width: 702,
  },
  // With only `w`, the CDN returns these two with a height that’s 1px off.
  { name: 'crop alone, scaled below half size', crop: { right: 0.5 }, width: 250 },
  { name: 'crop alone, with a height', crop: { left: 0.4, bottom: 1 / 6 }, height: 205 },
  { name: 'square, centred', width: 601, height: 601 },
  { name: 'square, hotspot at the left edge', width: 601, height: 601, hotspot: { x: 0, y: 0.5 } },
  { name: 'square, hotspot at the right edge', width: 601, height: 601, hotspot: { x: 1, y: 0.5 } },
  { name: '16/9, hotspot low', width: 1002, height: 564, hotspot: { x: 0.5, y: 0.9 } },
  { name: '1/3, hotspot off-centre', width: 200, height: 601, hotspot: { x: 0.37, y: 0.5 } },
  {
    name: 'crop and hotspot together',
    width: 601,
    height: 601,
    crop: { left: 0.25, right: 0.1, top: 0.05, bottom: 0.2 },
    hotspot: { x: 0.8, y: 0.3 },
  },
  { name: 'width and height, upscale request', width: 5000, height: 2000 },
  { name: 'height alone, on a shape that does not divide evenly', height: 100 },
  { name: 'width alone, scaled', width: 333 },
  { name: 'square, scaled to 320px', width: 320, height: 320, hotspot: { x: 0.7, y: 0.5 } },
  {
    name: 'crop and horizontal flip (rect applied before flip)',
    crop: { left: 0.25 },
    width: 751,
    modifiers: { flip: 'h' as const },
  },
]

for (const { name, ...input } of cases) {
  console.log(`\n${name}`)
  // PNG keeps the exact colours.
  const image = buildImage({ asset, format: 'png', ...input }, options)
  const params = new URL(image.src).searchParams
  const [rx, ry, rw, rh] = (params.get('rect') ?? `0,0,${original.width},${original.height}`)
    .split(',')
    .map(Number) as [number, number, number, number]

  const { status, png } = await fetchPng(image.src)
  report(status === 200, `HTTP ${status}`, image.src)
  if (!png) continue
  report(
    png.width === image.width && png.height === image.height,
    'size matches what the builder reports',
    `${png.width}×${png.height} vs ${image.width}×${image.height}`,
  )
  report(png.width <= rw && png.height <= rh, 'no upscaling', `rect ${rw}×${rh}`)

  if (png.width === rw && png.height === rh) {
    // Not scaled, so every pixel must match the original (accounting for flip after rect).
    const flip = params.get('flip')
    const flipH = flip?.includes('h')
    const flipV = flip?.includes('v')
    let wrong = 0
    let first = ''
    for (let y = 0; y < png.height; y++) {
      for (let x = 0; x < png.width; x++) {
        const [sx, sy] = coords(png.at(x, y))
        const ex = flipH ? rx + rw - 1 - x : rx + x
        const ey = flipV ? ry + rh - 1 - y : ry + y
        if (sx !== ex || sy !== ey) {
          if (!wrong) first = `(${x},${y}) shows source (${sx},${sy}), expected (${ex},${ey})`
          wrong++
        }
      }
    }
    report(
      wrong === 0,
      'every pixel is exactly the rect',
      wrong ? `${wrong} wrong, first ${first}` : '',
    )
  } else {
    // Scaled, so only check that the corners come from the corners of the rect. The CDN isn’t
    // exact when it scales: a side can be up to 3 pixels of the result off, so allow 4. Scaling
    // also mixes colours and makes blue unreliable, so only compare red and green, which start
    // again at 0 after 255.
    const tolerance = 4 * (rw / png.width)
    const near = (value: number, expected: number) => {
      const distance = Math.abs(value - (expected & 255))
      return Math.min(distance, 256 - distance) <= tolerance
    }
    // A corner pixel mixes the source pixels around it, mostly from inside the rect. If red or
    // green starts again at 0 among them, the colour can’t be read. `inward` is 1 or -1, and
    // `side` is the image’s width or height.
    const restarts = (expected: number, inward: number, side: number) => {
      const band = (value: number) => Math.max(0, Math.min(side - 1, value)) >> 8
      return band(expected - inward * tolerance) !== band(expected + inward * 2 * tolerance)
    }
    const corners = [
      [0, 0, rx, ry, 1],
      [png.width - 1, png.height - 1, rx + rw - 1, ry + rh - 1, -1],
    ] as const
    for (const [x, y, ex, ey, inward] of corners) {
      const label = `scaled corner (${x},${y}) comes from the rect corner`
      if (restarts(ex, inward, original.width) || restarts(ey, inward, original.height)) {
        console.log(`SKIP  ${label}  too close to a multiple of 256 to read`)
        continue
      }
      const [r, g] = png.at(x, y)
      report(
        near(r, ex) && near(g, ey),
        label,
        `low bytes (${r},${g}), expected about (${ex & 255},${ey & 255})`,
      )
    }
  }
}

console.log(`\n${failed ? `${failed} FAILED` : 'All checks passed'}`)
process.exitCode = failed ? 1 : 0
