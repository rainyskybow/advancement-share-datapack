/**
 * 生成データパック（GeneratedDatapack）を Minecraft サーバー導入用 .zip へパッケージ化するビルダー。
 * ブラウザ（Web GUI）および Node.js（CLI / AIスキル）の両環境で動作します。
 */

import { strToU8, zipSync } from 'fflate';
import type { Zippable } from 'fflate';
import { generateDatapackFiles } from '../datapack/generator.js';
import type { GeneratedDatapack } from '../datapack/generator.js';
import type { AdvancementProject } from '../schema/types.js';

/**
 * GeneratedDatapack のファイルマップから ZIP バイト配列（Uint8Array）を生成します。
 * ファイルパスを昇順ソートして格納することで、決定的な出力を保証します。
 */
export function buildDatapackZip(generated: GeneratedDatapack): Uint8Array {
  const entries: Zippable = {};
  const sortedPaths = Object.keys(generated.files).sort();

  for (const relPath of sortedPaths) {
    const content = generated.files[relPath];
    if (content === undefined) continue;
    entries[relPath] = [strToU8(content), { level: 6 }];
  }

  return zipSync(entries, { level: 6 });
}

/**
 * 共通プロジェクトJSON（AdvancementProject）の検証・データパック生成・ZIP化を一括実行します。
 */
export function generateDatapackZip(project: AdvancementProject): {
  zipBytes: Uint8Array;
  generated: GeneratedDatapack;
} {
  const generated = generateDatapackFiles(project);
  const zipBytes = buildDatapackZip(generated);
  return { zipBytes, generated };
}
