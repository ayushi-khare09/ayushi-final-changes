import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // SQLite/WAL files are runtime data. Watching writes to them reloads the app
    // and clears transient React state, including a newly generated report.
    watch: { ignored: ['**/server/data/**', '**/*.sqlite', '**/*.sqlite-*'] },
  },
})
