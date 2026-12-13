/**
 * バージョンプロファイル・公式バニラ進捗カタログ・AGENTS.md 規約の単体テスト。
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ALL_VANILLA_ADVANCEMENTS,
  SUPPORTED_MC_VERSIONS,
  VANILLA_CATEGORIES,
  VERSION_PROFILES,
  buildPackMcmeta,
  getEnabledVanillaAdvancements,
  getVanillaAdvancementsByCategory,
  getVanillaAdvancementsForVersion,
  getVersionProfile,
} from '../src/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

function walkFiles(dir: string, ignoreDirs = new Set(['node_modules', 'dist', '.git'])): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ignoreDirs.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, ignoreDirs));
    } else {
      results.push(full);
    }
  }
  return results;
}

test('1. 全11バージョンのプロファイル順序・ゲームルール・Predicate世代・pack.mcmeta形式が正確であること', () => {
  assert.equal(SUPPORTED_MC_VERSIONS.length, 11);

  let prevOrder = -1;
  for (const ver of SUPPORTED_MC_VERSIONS) {
    const profile = getVersionProfile(ver);
    assert.ok(profile.order > prevOrder, `${ver}: order が単調増加していません`);
    prevOrder = profile.order;

    const mcmeta = buildPackMcmeta(ver, 'テスト説明') as { pack: Record<string, unknown> };
    assert.equal(mcmeta.pack.description, 'テスト説明');

    if (ver === '1.21.6' || ver === '1.21.7' || ver === '1.21.8') {
      assert.equal(profile.packFormatMode, 'legacy');
      assert.equal(typeof mcmeta.pack.pack_format, 'number');
      assert.ok(Array.isArray(mcmeta.pack.supported_formats));
      assert.equal('min_format' in mcmeta.pack, false);
    } else {
      assert.equal(profile.packFormatMode, 'range');
      assert.deepEqual(mcmeta.pack.min_format, [...profile.dataPackFormat]);
      assert.deepEqual(mcmeta.pack.max_format, [...profile.dataPackFormat]);
      assert.equal('pack_format' in mcmeta.pack, false, `${ver}: 1.21.9+ では非推奨 pack_format を出力しないでください`);
    }
  }

  assert.equal(VERSION_PROFILES['1.21.10'].advancementMessageGamerule, 'announceAdvancements');
  assert.equal(VERSION_PROFILES['1.21.11'].advancementMessageGamerule, 'show_advancement_messages');
  assert.equal(VERSION_PROFILES['26.1.2'].predicateGeneration, 'v1_21');
  assert.equal(VERSION_PROFILES['26.2'].predicateGeneration, 'v26_2');
  assert.equal(VERSION_PROFILES['26.3'].predicateGeneration, 'v26_3');
  assert.equal(VERSION_PROFILES['26.4'].predicateGeneration, 'v26_3');
  assert.deepEqual(VERSION_PROFILES['26.4'].dataPackFormat, [129, 0]);
});

test('2. バージョン別バニラ進捗総数が公式 mcmeta 実データ（124/125/126/127件）と完全一致すること', () => {
  assert.equal(ALL_VANILLA_ADVANCEMENTS.length, 127);

  for (const ver of SUPPORTED_MC_VERSIONS) {
    const profile = getVersionProfile(ver);
    const list = getVanillaAdvancementsForVersion(ver);
    assert.equal(
      list.length,
      profile.expectedVanillaAdvancementCount,
      `${ver}: 期待件数 ${profile.expectedVanillaAdvancementCount} に対して ${list.length} 件`,
    );
  }

  const ids12110 = new Set(getVanillaAdvancementsForVersion('1.21.10').map((a) => a.id));
  const ids12111 = new Set(getVanillaAdvancementsForVersion('1.21.11').map((a) => a.id));
  const ids262 = new Set(getVanillaAdvancementsForVersion('26.2').map((a) => a.id));
  const ids263 = new Set(getVanillaAdvancementsForVersion('26.3').map((a) => a.id));
  const ids264 = new Set(getVanillaAdvancementsForVersion('26.4').map((a) => a.id));

  assert.equal(ids12110.has('minecraft:adventure/spear_many_mobs'), false);
  assert.equal(ids12111.has('minecraft:adventure/spear_many_mobs'), true);

  assert.equal(ids12111.has('minecraft:husbandry/uh_oh'), false);
  assert.equal(ids262.has('minecraft:husbandry/uh_oh'), true);

  assert.equal(ids263.has('minecraft:adventure/what_goes_around_comes_around'), false);
  assert.equal(ids264.has('minecraft:adventure/what_goes_around_comes_around'), true);
});

test('3. 全バニラ進捗の ID・キー一意性・親参照整合性・カテゴリ別件数（26.4）が正しいこと', () => {
  assert.equal(VANILLA_CATEGORIES.length, 5);

  const ids = new Set<string>();
  const keys = new Set<string>();
  for (const adv of ALL_VANILLA_ADVANCEMENTS) {
    assert.equal(ids.has(adv.id), false, `重複ID: ${adv.id}`);
    assert.equal(keys.has(adv.key), false, `重複キー: ${adv.key}`);
    ids.add(adv.id);
    keys.add(adv.key);
  }

  for (const adv of ALL_VANILLA_ADVANCEMENTS) {
    if (adv.parent !== null) {
      assert.equal(ids.has(adv.parent), true, `親進捗が存在しません: ${adv.id} -> ${adv.parent}`);
    }
  }

  assert.equal(getVanillaAdvancementsByCategory('26.4', 'story').length, 16);
  assert.equal(getVanillaAdvancementsByCategory('26.4', 'nether').length, 23);
  assert.equal(getVanillaAdvancementsByCategory('26.4', 'end').length, 9);
  assert.equal(getVanillaAdvancementsByCategory('26.4', 'adventure').length, 48);
  assert.equal(getVanillaAdvancementsByCategory('26.4', 'husbandry').length, 31);

  const storyOnly = getEnabledVanillaAdvancements('26.4', {
    story: true,
    nether: false,
    end: false,
    adventure: false,
    husbandry: false,
  });
  assert.equal(storyOnly.length, 16);
});

test('4. AGENTS.md 規約（リポジトリ内のドキュメント・コード・テストに絵文字が含まれないこと）', () => {
  const emojiRe = /\p{Extended_Pictographic}/u;
  const targets = walkFiles(REPO_ROOT).filter((f) =>
    /\.(md|ts|js|mjs|json)$/i.test(f),
  );
  assert.ok(targets.length > 0);

  for (const file of targets) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(
      emojiRe.test(content),
      false,
      `${path.relative(REPO_ROOT, file)}: 絵文字が検出されました（AGENTS.md 規約違反）`,
    );
  }
});
