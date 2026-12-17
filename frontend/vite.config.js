import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    host: true, // listens on your local network IP too, not just localhost - needed to open the app on your phone
  },
});