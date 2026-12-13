/**
 * Node.js 20 / 22 / 24 および Windows / macOS / Linux すべてで一貫動作するテストランナー。
 * Node.js 22 以降では `node --test <dir>` がディレクトリ走査を行わないため、
 * 対象ディレクトリ配下のテストファイルを明示列挙して `node --test` へ渡す。
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

/**
 * 指定ディレクトリ配下からテストファイルを再帰的に収集する。
 */
function collectTestFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) {
    return results;
  }
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTestFiles(fullPath));
    } else if (entry.isFile() && /\.(test|spec)\.(js|mjs|cjs)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results.sort();
}

const rawTarget = process.argv[2] ?? 'dist/tests';
const targetDir = path.resolve(process.cwd(), rawTarget);
const testFiles = collectTestFiles(targetDir);

if (testFiles.length === 0) {
  console.error(`テストファイルが見つかりません: ${targetDir}`);
  process.exit(1);
}

const result = spawnSync(process.execPath, ['--test', ...testFiles], {
  stdio: 'inherit',
  shell: false,
});

if (result.error) {
  console.error(result.error);
  process.exit(1);
}

process.exit(result.status ?? 1);
