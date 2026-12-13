/**
 * Vite ビルド設定（GitHub Pages プロジェクトサイト配信および静的配布アセット同期対応）。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

/** GitHub Pages のルートへそのまま静的配信する配布アセット定義 */
const STATIC_EXPORT_FILES: ReadonlyArray<{ src: string; dest: string; contentType: string }> = [
  {
    src: 'skills/minecraft-advancement-chat-ai.md',
    dest: 'minecraft-advancement-chat-ai.md',
    contentType: 'text/markdown; charset=utf-8',
  },
  {
    src: 'skills/minecraft-custom-advancement/SKILL.md',
    dest: 'SKILL.md',
    contentType: 'text/markdown; charset=utf-8',
  },
  {
    src: 'examples/sample-project.json',
    dest: 'sample-project.json',
    contentType: 'application/json; charset=utf-8',
  },
  {
    src: 'packages/core/schemas/advancement-project.schema.json',
    dest: 'advancement-project.schema.json',
    contentType: 'application/json; charset=utf-8',
  },
];

/**
 * スキルMarkdown・JSON Schema・サンプルJSONをビルド成果物および開発サーバーへ同期する Vite プラグイン。
 */
function syncPagesAssetsPlugin(): Plugin {
  return {
    name: 'sync-pages-assets',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const cleanPath = (req.url ?? '').split('?')[0]?.replace(/^\/+/, '');
        const matched = STATIC_EXPORT_FILES.find((f) => f.dest === cleanPath);
        if (!matched) {
          next();
          return;
        }
        const absSrc = path.join(REPO_ROOT, matched.src);
        if (!fs.existsSync(absSrc)) {
          next();
          return;
        }
        res.setHeader('Content-Type', matched.contentType);
        res.end(fs.readFileSync(absSrc, 'utf8'));
      });
    },
    generateBundle() {
      for (const item of STATIC_EXPORT_FILES) {
        const absSrc = path.join(REPO_ROOT, item.src);
        if (!fs.existsSync(absSrc)) {
          throw new Error(`静的配布アセットの元ファイルが見つかりません: ${item.src}`);
        }
        this.emitFile({
          type: 'asset',
          fileName: item.dest,
          source: fs.readFileSync(absSrc, 'utf8'),
        });
      }
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), syncPagesAssetsPlugin()],
  // GitHub Pages プロジェクトサイト (https://rainyskybow.github.io/advancement-share-datapack/) 用ベースパス
  base: mode === 'production' ? '/advancement-share-datapack/' : '/',
  server: {
    host: '127.0.0.1',
    port: 5173,
    fs: {
      allow: [REPO_ROOT],
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
  },
}));
