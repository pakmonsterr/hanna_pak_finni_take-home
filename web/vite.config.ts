import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The Functions emulator serves the API under /<project>/<region>/<function>. The function
// sees the same /api/v1/... path as behind the Hosting rewrite in production.
const FUNCTIONS_EMULATOR = 'http://127.0.0.1:5001';
const FUNCTION_PATH = '/demo-fakey/us-central1/api';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: FUNCTIONS_EMULATOR,
        rewrite: (path) => `${FUNCTION_PATH}${path}`,
      },
    },
  },
});
