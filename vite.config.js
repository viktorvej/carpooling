import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Firestore-SDK:t gör paketet ~250 kB gzip; det är förväntat för appen. Inloggning, admin och QR-kod
  // laddas separat, bara när de behövs.
  build: { chunkSizeWarningLimit: 900 },
});
