import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Relative base, so the same build works on GitHub Pages (/repo/) and at a domain root.
export default defineConfig({ base: './', plugins: [react(), tailwindcss()] })
