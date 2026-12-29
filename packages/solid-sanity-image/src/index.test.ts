import { createSanityImage } from './index.ts'
import { defineServerTests } from './server.suite.ts'

defineServerTests(createSanityImage)
