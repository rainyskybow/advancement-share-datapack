#!/usr/bin/env node
/**
 * minecraft-custom-advancement スキル同梱 CLI ラッパースクリプト。
 * コーディングAIエージェントや開発者が共通プロジェクトJSONの検証・データパックZIP生成を
 * 1コマンドで実行できるよう @advancement-share/cli へ橋渡しします。
 *
 * 使用例:
 *   node skills/minecraft-custom-advancement/scripts/build-datapack.mjs validate examples/sample-project.json
 *   node skills/minecraft-custom-advancement/scripts/build-datapack.mjs build examples/sample-project.json --out output/pack.zip
 *   node skills/minecraft-custom-advancement/scripts/build-datapack.mjs import-zip external.zip --project my-project.json
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../..');
const CLI_DIST_ENTRY = path.join(REPO_ROOT, 'packages/cli/dist/src/index.js');

if (!fs.existsSync(CLI_DIST_ENTRY)) {
  process.stderr.write(
    [
      'エラー: CLI パッケージのビルド成果物が見つかりません。',
      `確認パス: ${CLI_DIST_ENTRY}`,
      'リポジトリルートで以下のコマンドを実行してから再度お試しください:',
      '  npm install',
      '  npm run build',
    ].join('\n') + '\n',
  );
  process.exit(1);
}

const { runCli } = await import(pathToFileURL(CLI_DIST_ENTRY).href);
const args = process.argv.slice(2);
process.exitCode = runCli(args);
