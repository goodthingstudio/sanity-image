import { defineConfig } from 'vite-plus'

export default defineConfig({
  staged: {
    '*': 'vp check --fix',
  },
  fmt: {
    semi: false,
    singleQuote: true,
    // Changesets writes these, with its own formatting.
    ignorePatterns: ['**/CHANGELOG.md'],
    sortImports: {
      newlinesBetween: false,
    },
  },
  lint: {
    jsPlugins: [
      {
        name: 'vite-plus',
        specifier: 'vite-plus/oxlint-plugin',
      },
    ],
    rules: {
      'vite-plus/prefer-vite-plus-imports': 'error',
    },
    options: {
      typeAware: true,
      typeCheck: true,
    },
  },
  run: {
    // Cached scripts can’t ask questions, as `changeset` does, and may not run again.
    cache: { scripts: false, tasks: true },
  },
})
