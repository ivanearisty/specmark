import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Use the React plugin so test JSX uses the automatic runtime, exactly like the
// app build — no need to `import React` in test files.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
  },
})
