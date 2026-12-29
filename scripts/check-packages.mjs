/**
 * Verifies the built `dist/` files, `pnpm pack --dry-run` tarballs, and `publishConfig.exports` of
 * every publishable package, plus that `solid-sanity-image`’s `"solid"` JSX export compiles cleanly
 * with `@solidjs/vite-plugin`.
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'vite-plus'

const root = resolve(import.meta.dirname, '..')
const packagesDir = resolve(root, 'packages')
const expectedExports = [
  'createSanityImage',
  'getImageDimensions',
  'getObjectPosition',
  'getPlaceholder',
]

for (const name of readdirSync(packagesDir).sort()) {
  const dir = resolve(packagesDir, name)
  const pkg = JSON.parse(readFileSync(resolve(dir, 'package.json'), 'utf8'))
  const dot = pkg.publishConfig?.exports?.['.']

  assert.ok(pkg.types, `${pkg.name}: missing top-level "types" field`)
  assert.ok(existsSync(resolve(dir, pkg.types)), `${pkg.name}: missing ${pkg.types}`)
  assert.ok(
    dot && typeof dot === 'object',
    `${pkg.name}: publishConfig.exports["."] must be an object with "types" and "default"`,
  )
  assert.equal(
    Object.keys(dot)[0],
    'types',
    `${pkg.name}: "types" must be the first condition in publishConfig.exports["."]`,
  )

  for (const [condition, target] of Object.entries(dot)) {
    assert.ok(
      existsSync(resolve(dir, target)),
      `${pkg.name}: missing publishConfig.exports["."].${condition} (${target})`,
    )
  }

  // Verify the compiled ESM entry loads in Node and exposes the expected public API.
  const entry = dot.default
  assert.ok(entry, `${pkg.name}: missing "default" condition`)
  const mod = await import(pathToFileURL(resolve(dir, entry)).href)
  for (const symbol of expectedExports) {
    assert.equal(typeof mod[symbol], 'function', `${pkg.name}: missing export ${symbol}`)
  }
  if (pkg.name === 'sanity-image-core') {
    assert.ok(Array.isArray(mod.imageOptionNames), `${pkg.name}: missing export imageOptionNames`)
    assert.ok(Array.isArray(mod.sourceOptionNames), `${pkg.name}: missing export sourceOptionNames`)
  }

  // Verify the packed tarball file list and transformed manifest via `pnpm pack --dry-run --json`.
  const packed = JSON.parse(
    execFileSync('pnpm', ['--filter', pkg.name, 'pack', '--dry-run', '--json'], {
      cwd: root,
      encoding: 'utf8',
    }),
  )
  const filePaths = new Set(packed.files.map((file) => file.path))
  for (const required of ['LICENSE', 'README.md', 'package.json']) {
    assert.ok(filePaths.has(required), `${pkg.name}: packed tarball missing ${required}`)
  }
  for (const target of Object.values(dot)) {
    const normalized = target.replace(/^\.\//, '')
    assert.ok(filePaths.has(normalized), `${pkg.name}: packed tarball missing ${normalized}`)
  }

  const packedDot = packed.manifest?.exports?.['.']
  assert.ok(packedDot, `${pkg.name}: packed manifest missing exports["."]`)
  assert.equal(
    Object.keys(packedDot)[0],
    'types',
    `${pkg.name}: packed manifest exports["."] must put "types" first`,
  )
  assert.ok(
    !('sanity-image-source' in packedDot),
    `${pkg.name}: packed manifest leaked "sanity-image-source" condition`,
  )
  for (const [dep, range] of Object.entries(packed.manifest?.dependencies ?? {})) {
    assert.ok(
      !String(range).startsWith('workspace:'),
      `${pkg.name}: packed manifest kept workspace protocol for ${dep} (${range})`,
    )
  }
}

// Verify `solid-sanity-image`'s `"solid"` JSX entry compiles cleanly with `@solidjs/vite-plugin`
// and avoids pulling in Solid's `dynamic` runtime.
const playgroundSolid = resolve(root, 'apps/playground-solid')
const solidPluginModule = await import(
  pathToFileURL(resolve(playgroundSolid, 'node_modules/@solidjs/vite-plugin/dist/esm/index.mjs'))
    .href
)
const result = await build({
  configFile: false,
  root: playgroundSolid,
  logLevel: 'silent',
  plugins: [solidPluginModule.default()],
  build: { write: false, minify: false },
  resolve: { conditions: ['solid', 'browser', 'module', 'import'] },
})
const output = Array.isArray(result) ? result[0] : result
const code = output.output
  .filter((item) => item.type === 'chunk')
  .map((item) => item.code ?? '')
  .join('\n')
assert.ok(code.includes('template('), 'solid-sanity-image: "solid" export did not compile JSX')
assert.ok(
  !code.includes('function dynamic('),
  'solid-sanity-image: "solid" export unexpectedly pulled in `dynamic`',
)

console.log('All package exports, packed tarballs, and built dist outputs verified.')
