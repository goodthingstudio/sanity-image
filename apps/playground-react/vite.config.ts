import react from '@vitejs/plugin-react'
import { defaultClientConditions, defineConfig } from 'vite-plus'

export default defineConfig({
  plugins: [react()],
  // Use the packages’ source files, so changes show right away.
  resolve: { conditions: ['sanity-image-source', ...defaultClientConditions] },
})
