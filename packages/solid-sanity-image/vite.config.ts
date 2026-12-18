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
    // Solid has separate server and browser builds, so test each one separately.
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
    ],
  },
})
