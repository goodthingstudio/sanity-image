import { defineServerTests } from './server.suite.ts'
import { createSanityImage } from './solid.tsx'

defineServerTests(createSanityImage)
