import vue from '@vitejs/plugin-vue'
import { defaultClientConditions, defineConfig } from 'vite-plus'

export default defineConfig({
  plugins: [vue()],
  // Use the packages’ source files, so changes show right away.
  resolve: { conditions: ['sanity-image-source', ...defaultClientConditions] },
})
