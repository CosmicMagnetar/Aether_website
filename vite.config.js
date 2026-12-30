import { defineConfig } from 'vite'

// three.js in its own file: it rarely changes, so returning visitors keep it cached
export default defineConfig({
  build: {
    chunkSizeWarningLimit: 2600, // the physics engine, which loads after the island is up
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three/ }] } } },
  },
})
