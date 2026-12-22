import solid from '@solidjs/vite-plugin'
import { defaultClientConditions, defineConfig } from 'vite-plus'

export default defineConfig({
  plugins: [solid()],
  // Use the packages’ source files, so changes show right away.
  resolve: { conditions: ['sanity-image-source', ...defaultClientConditions] },
})
