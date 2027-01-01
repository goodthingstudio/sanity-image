# Contributing

## Development

| Command                                                             | What it does                                                                                   |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `vp run ready`                                                      | Checks, tests, builds, and verifies package exports                                            |
| `vp run example-react#dev`                                          | Opens an example, also for `solid` and `vue`                                                   |
| `vp run sanity-image-core#test:cdn <projectId> <dataset> <assetId>` | Tests the URLs on the real CDN, see [the script](packages/sanity-image-core/test/cdn-check.ts) |
| `vp run changeset`                                                  | Describes a change for the next release                                                        |
