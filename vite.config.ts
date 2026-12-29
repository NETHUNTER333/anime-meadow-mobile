import { defineConfig, type Plugin } from "vite";
import fs from "node:fs";
import path from "node:path";

const MIME_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".json": "application/json",
};

/**
 * Serves the repository's top-level `assets/` directory at `/assets/*` during dev/preview
 * and copies it into `dist/assets/` during build so we don't duplicate 12MB in git.
 */
function repoAssetsPlugin(): Plugin {
  const assetsRoot = path.resolve(__dirname, "assets");
  return {
    name: "repo-assets-plugin",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const urlPath = (req.url ?? "").split("?")[0];
        if (!urlPath.startsWith("/assets/")) return next();
        const rel = decodeURIComponent(urlPath.slice("/assets/".length));
        const filePath = path.resolve(assetsRoot, rel);
        if (!filePath.startsWith(assetsRoot) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
          return next();
        }
        const ext = path.extname(filePath).toLowerCase();
        res.setHeader("Content-Type", MIME_TYPES[ext] ?? "application/octet-stream");
        fs.createReadStream(filePath).pipe(res);
      });
    },
    writeBundle(options) {
      const outDir = options.dir ?? path.resolve(__dirname, "dist");
      const target = path.join(outDir, "assets");
      if (fs.existsSync(assetsRoot)) {
        fs.cpSync(assetsRoot, target, { recursive: true });
      }
    },
  };
}

export default defineConfig({
  base: "./",
  publicDir: "public",
  plugins: [repoAssetsPlugin()],
  resolve: {
    alias: {
      clay: path.resolve(__dirname, "src/web/clay.ts"),
    },
  },
  build: {
    target: "es2020",
    outDir: "dist",
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ["three"],
        },
      },
    },
  },
  server: {
    host: true,
    port: 5173,
  },
  preview: {
    host: true,
    port: 4173,
  },
});
