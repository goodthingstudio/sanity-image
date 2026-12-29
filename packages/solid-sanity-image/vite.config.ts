import solid from '@solidjs/vite-plugin'
import { defineConfig } from 'vite-plus'

// Test against the core’s source, so an old build is never used.
const alias = { 'sanity-image-core': `${import.meta.dirname}/../sanity-image-core/src/index.ts` }

export default defineConfig({
  pack: [
    {
      entry: { index: 'src/index.ts' },
      dts: { generator: 'tsgo' },
    },
    {
      entry: { solid: 'src/solid.tsx' },
      dts: false,
      clean: false,
      outExtensions: () => ({ js: '.jsx' }),
    },
  ],
  test: {
    // Solid has separate server and browser builds, plus both the universal fallback (`index.ts`)
    // and the compiled `"solid"` JSX entry (`solid.tsx`), so test each combination separately.
    projects: [
      {
        resolve: { alias },
        test: { name: 'server', include: ['src/index.test.ts'], environment: 'node' },
      },
      {
        resolve: { alias, conditions: ['browser', 'development'] },
        test: {
          name: 'browser',
          include: ['src/index.client.test.ts'],
          environment: 'happy-dom',
          server: { deps: { inline: [/solid/] } },
        },
      },
      {
        plugins: [solid({ solid: { generate: 'ssr', hydratable: true } })],
        resolve: { alias },
        test: { name: 'server-jsx', include: ['src/solid.test.ts'], environment: 'node' },
      },
      {
        plugins: [solid({ solid: { generate: 'dom', hydratable: true } })],
        resolve: { alias, conditions: ['browser', 'development'] },
        test: {
          name: 'browser-jsx',
          include: ['src/solid.client.test.ts'],
          environment: 'happy-dom',
          server: { deps: { inline: [/solid/] } },
        },
      },
    ],
  },
})
