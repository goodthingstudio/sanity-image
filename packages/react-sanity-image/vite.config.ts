import { defineConfig } from 'vite-plus'

export default defineConfig({
  pack: {
    entry: { index: 'src/index.tsx' },
    dts: { generator: 'tsgo' },
  },
  test: {
    // Test against the core’s source, so an old build is never used.
    alias: { 'sanity-image-core': `${import.meta.dirname}/../sanity-image-core/src/index.ts` },
  },
})
