/**
 * 出力データパックZIPビルダーおよび外部データパックZIPパーサーの単体・結合・セキュリティテスト。
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import {
  ExternalZipError,
  createDefaultProject,
  generateDatapackZip,
  parseExternalDatapackZip,
  validateProject,
} from '../src/index.js';
import type { AdvancementProject } from '../src/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

test('1. generateDatapackZip の出力ZIPが再展開して元ファイルマップと100%完全一致すること', () => {
  const sampleProject = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'examples/sample-project.json'), 'utf8'),
  ) as AdvancementProject;

  const { zipBytes, generated } = generateDatapackZip(sampleProject);
  assert.ok(zipBytes.byteLength > 1000, '有効なZIPバイト列が生成されること');

  const extracted = unzipSync(zipBytes);
  const expectedKeys = Object.keys(generated.files).sort();
  const actualKeys = Object.keys(extracted).sort();
  assert.deepEqual(actualKeys, expectedKeys, 'ZIP内ファイル一覧が完全一致すること');

  for (const key of expectedKeys) {
    assert.equal(strFromU8(extracted[key]!), generated.files[key], `ZIP内容不一致: ${key}`);
  }
});

test('2. 外部データパックZIPパーサーが正常に進捗を抽出し、そのままプロジェクト統合ビルドできること', () => {
  // 1階層フォルダラップ形式のモック外部データパックZIPを作成
  const mockZip = zipSync({
    'awesome_pack/pack.mcmeta': strToU8(JSON.stringify({ pack: { min_format: [129, 0], max_format: [129, 0], description: 'Mock' } })),
    'awesome_pack/data/awesome/advancement/root.json': strToU8(
      JSON.stringify({
        display: {
          icon: { id: 'minecraft:compass' },
          title: { text: 'Awesome Quests' },
          description: { text: '外部クエスト集' },
          background: 'minecraft:gui/advancements/backgrounds/stone',
          frame: 'task',
        },
        criteria: { tick: { trigger: 'minecraft:tick' } },
      }),
    ),
    'awesome_pack/data/awesome/advancement/boss_slayer.json': strToU8(
      JSON.stringify({
        parent: 'awesome:root',
        display: {
          icon: { id: 'minecraft:nether_star' },
          title: { translate: 'awesome.adv.boss.title', fallback: 'ボス討伐者' },
          description: ['強力なボスを', { text: '撃破する' }],
          frame: 'challenge',
        },
        criteria: { c1: { trigger: 'minecraft:impossible' } },
      }),
    ),
    // display なしの内部進捗は自動除外されること
    'awesome_pack/data/awesome/advancement/internal_trigger.json': strToU8(
      JSON.stringify({
        criteria: { c1: { trigger: 'minecraft:tick' } },
      }),
    ),
    // recipes 配下は自動除外されること
    'awesome_pack/data/awesome/advancement/recipes/misc/item.json': strToU8(
      JSON.stringify({
        display: { icon: { id: 'minecraft:stone' }, title: 'Recipe', description: 'Skip' },
        criteria: { c1: { trigger: 'minecraft:tick' } },
      }),
    ),
    // minecraft 名前空間の上書きファイルは既定で除外されること
    'awesome_pack/data/minecraft/advancement/story/root.json': strToU8(
      JSON.stringify({
        display: { icon: { id: 'minecraft:grass_block' }, title: 'Override', description: 'Skip' },
        criteria: { c1: { trigger: 'minecraft:tick' } },
      }),
    ),
  });

  const parsed = parseExternalDatapackZip(mockZip, { fileName: 'AwesomePack.zip' });
  assert.equal(parsed.extractedCount, 2);
  assert.equal(parsed.skippedCount, 3);
  assert.equal(parsed.packs.length, 1);
  assert.equal(parsed.packs[0]!.name, 'AwesomePack');

  const boss = parsed.packs[0]!.entries.find((e) => e.advancementId === 'awesome:boss_slayer');
  assert.ok(boss);
  assert.equal(boss.title, 'ボス討伐者');
  assert.equal(boss.titleTranslateKey, 'awesome.adv.boss.title');
  assert.equal(boss.description, '強力なボスを撃破する');
  assert.equal(boss.frame, 'challenge');

  // 抽出結果をそのままプロジェクトへ統合してバリデーション & ZIP生成できること
  const project = createDefaultProject('26.4');
  project.externalPacks.push(...parsed.packs);
  const val = validateProject(project);
  assert.equal(val.valid, true, `統合バリデーションエラー: ${JSON.stringify(val.errors)}`);

  const { zipBytes, generated } = generateDatapackZip(project);
  assert.ok(zipBytes.byteLength > 1000);
  assert.equal(generated.stats.externalCount, 2);
});

test('3. 旧形式の複数形フォルダ advancements/ を検出して警告付きで抽出すること', () => {
  const legacyZip = zipSync({
    'data/legacy_ns/advancements/old_quest.json': strToU8(
      JSON.stringify({
        display: {
          icon: { item: 'minecraft:gold_ingot' },
          title: '旧形式クエスト',
          description: '旧形式のアイコン item 記法テスト',
          frame: 'goal',
        },
        criteria: { c1: { trigger: 'minecraft:tick' } },
      }),
    ),
  });

  const parsed = parseExternalDatapackZip(legacyZip);
  assert.equal(parsed.extractedCount, 1);
  assert.equal(parsed.packs[0]!.entries[0]!.icon, 'minecraft:gold_ingot');
  assert.ok(parsed.warnings.some((w) => w.includes('advancements/')));
});

test('4. 外部ZIPセキュリティ異常系（パストラバーサル・ZIPボム・エントリ超過・破損ZIP）を確実に拒否すること', () => {
  // パストラバーサル
  const traversalZip = zipSync({
    '../evil/data/x/advancement/a.json': strToU8('{}'),
  });
  assert.throws(
    () => parseExternalDatapackZip(traversalZip),
    (err: unknown) => err instanceof ExternalZipError && err.code === 'ZIP_PATH_TRAVERSAL',
  );

  // 圧縮サイズ上限超過
  const smallZip = zipSync({ 'data/x/advancement/a.json': strToU8('{}') });
  assert.throws(
    () => parseExternalDatapackZip(smallZip, { limits: { maxCompressedBytes: 10 } }),
    (err: unknown) => err instanceof ExternalZipError && err.code === 'ZIP_TOO_LARGE',
  );

  // エントリ数上限超過
  const manyEntriesZip = zipSync({
    'data/x/advancement/a.json': strToU8('{}'),
    'data/x/advancement/b.json': strToU8('{}'),
    'data/x/advancement/c.json': strToU8('{}'),
  });
  assert.throws(
    () => parseExternalDatapackZip(manyEntriesZip, { limits: { maxEntryCount: 2 } }),
    (err: unknown) => err instanceof ExternalZipError && err.code === 'ZIP_TOO_MANY_ENTRIES',
  );

  // 展開サイズ上限超過（ZIPボム模擬）
  const bombZip = zipSync({
    'data/x/advancement/big.json': strToU8('A'.repeat(20000)),
  });
  assert.throws(
    () => parseExternalDatapackZip(bombZip, { limits: { maxUncompressedBytes: 5000 } }),
    (err: unknown) => err instanceof ExternalZipError && err.code === 'ZIP_UNCOMPRESSED_TOO_LARGE',
  );

  // 破損バイト列
  assert.throws(
    () => parseExternalDatapackZip(new Uint8Array([1, 2, 3, 4, 5])),
    (err: unknown) => err instanceof ExternalZipError && err.code === 'ZIP_PARSE_FAILED',
  );
});
