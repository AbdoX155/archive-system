import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: process.env.VITE_BASE_PATH || '/',
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'downloadable-artifact-headers',
        configureServer(server) {
          const wathiqaIndex = path.resolve(__dirname, 'public/wathiqa/index.html');
          server.middlewares.use((req, res, next) => {
            const urlPath = (req.url || '').split('?')[0];
            if (urlPath === '/Itqan_Presentation.pptx' || urlPath === '/Wathiqa_Presentation.pptx') {
              const name = path.basename(urlPath);
              res.setHeader(
                'Content-Type',
                'application/vnd.openxmlformats-officedocument.presentationml.presentation',
              );
              res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
            } else if (urlPath === '/Itqan_Project.zip' || urlPath === '/Wathiqa_Project.zip') {
              const name = path.basename(urlPath);
              res.setHeader('Content-Type', 'application/zip');
              res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
            } else if (urlPath === '/wathiqa') {
              res.statusCode = 302;
              res.setHeader('Location', '/wathiqa/');
              res.end();
              return;
            } else if (
              (urlPath === '/wathiqa/' || urlPath === '/wathiqa/index.html') &&
              fs.existsSync(wathiqaIndex)
            ) {
              const html = fs.readFileSync(wathiqaIndex);
              res.statusCode = 200;
              res.setHeader('Content-Type', 'text/html; charset=utf-8');
              res.setHeader('Content-Length', html.length);
              res.end(req.method === 'HEAD' ? undefined : html);
              return;
            }
            next();
          });
        },
        configurePreviewServer(server) {
          const wathiqaIndex = path.resolve(__dirname, 'dist/wathiqa/index.html');
          server.middlewares.use((req, res, next) => {
            const urlPath = (req.url || '').split('?')[0];
            if (urlPath === '/Itqan_Presentation.pptx' || urlPath === '/Wathiqa_Presentation.pptx') {
              const name = path.basename(urlPath);
              res.setHeader(
                'Content-Type',
                'application/vnd.openxmlformats-officedocument.presentationml.presentation',
              );
              res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
            } else if (urlPath === '/Itqan_Project.zip' || urlPath === '/Wathiqa_Project.zip') {
              const name = path.basename(urlPath);
              res.setHeader('Content-Type', 'application/zip');
              res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
            } else if (urlPath === '/wathiqa') {
              res.statusCode = 302;
              res.setHeader('Location', '/wathiqa/');
              res.end();
              return;
            } else if (
              (urlPath === '/wathiqa/' || urlPath === '/wathiqa/index.html') &&
              fs.existsSync(wathiqaIndex)
            ) {
              const html = fs.readFileSync(wathiqaIndex);
              res.statusCode = 200;
              res.setHeader('Content-Type', 'text/html; charset=utf-8');
              res.setHeader('Content-Length', html.length);
              res.end(req.method === 'HEAD' ? undefined : html);
              return;
            }
            next();
          });
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
