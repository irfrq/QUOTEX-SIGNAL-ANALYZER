import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Strips the raw-upload fallback loader from built dist/index.html
      {
        name: 'strip-static-fallback-in-build',
        apply: 'build',
        transformIndexHtml(html: string): string {
          return html
            .replace(/<!-- STATIC_FALLBACK_START -->[\s\S]*?<!-- STATIC_FALLBACK_END -->\s*/g, '')
            .replace(/\s+onerror="[^"]*"/g, '');
        },
      },
      // Copies src/assets into dist/, syncs php-hosting/, and updates public/fallback/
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

          // Do not duplicate public/fallback inside dist/ or php-hosting/
          const distFallback = path.resolve(distDir, 'fallback');
          if (fs.existsSync(distFallback)) {
            fs.rmSync(distFallback, {recursive: true, force: true});
          }

          // Sync clean production bundle to php-hosting/
          const phpHostingDir = path.resolve(__dirname, 'php-hosting');
          if (fs.existsSync(distDir)) {
            fs.rmSync(phpHostingDir, {recursive: true, force: true});
            fs.cpSync(distDir, phpHostingDir, {recursive: true, force: true});
          }

          // Update public/fallback/app.js and app.css for raw-repo PHP uploads
          const assetsDir = path.resolve(distDir, 'assets');
          const fallbackDir = path.resolve(__dirname, 'public/fallback');
          if (fs.existsSync(assetsDir)) {
            const files = fs.readdirSync(assetsDir);
            const jsFile = files.find((f) => /^index-.*\.js$/.test(f));
            const cssFile = files.find((f) => /^index-.*\.css$/.test(f));
            if (jsFile && cssFile) {
              fs.mkdirSync(fallbackDir, {recursive: true});
              fs.copyFileSync(
                path.join(assetsDir, jsFile),
                path.join(fallbackDir, 'app.js')
              );
              fs.copyFileSync(
                path.join(assetsDir, cssFile),
                path.join(fallbackDir, 'app.css')
              );
            }
          }
        },
      },
    ],
    resolve: {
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
