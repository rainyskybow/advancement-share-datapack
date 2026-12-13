/**
 * Criteria 3世代トランスパイラおよびコアデータパック生成エンジンの包括的自動検証テスト。
 * 全11バージョン（1.21.6 - 26.4）出力、全JSON構文、mcfunction参照整合性、括弧バランス、
 * マクロ行検証、world-atlas-datapack Dialog規約、SNBTインジェクション耐性、冪等性を検証します。
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DatapackGenerationError,
  SUPPORTED_MC_VERSIONS,
  compileCondition,
  createDefaultProject,
  generateDatapackFiles,
  getVersionProfile,
} from '../src/index.js';
import type { AdvancementProject, GeneratedDatapack } from '../src/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

/**
 * 文字列リテラル外の波括弧・角括弧バランスを厳格検証します。
 */
function assertBalancedBrackets(line: string, context: string): void {
  const stack: string[] = [];
  let inString = false;
  let escaped = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{' || ch === '[') {
      stack.push(ch);
    } else if (ch === '}' || ch === ']') {
      const expected = ch === '}' ? '{' : '[';
      const actual = stack.pop();
      assert.equal(actual, expected, `${context}: 括弧の対応が不正です (${ch})`);
    }
  }

  assert.equal(inString, false, `${context}: 閉じられていない文字列リテラルがあります`);
  assert.equal(stack.length, 0, `${context}: 閉じられていない括弧が残っています: ${stack.join('')}`);
}

/**
 * 生成されたデータパック一式の構造・構文・参照整合性・Dialog規約を一括検証するヘルパー。
 */
function assertValidGeneratedDatapack(generated: GeneratedDatapack, ns: string): void {
  const files = generated.files;
  assert.ok('pack.mcmeta' in files, 'pack.mcmeta が存在する必要があります');

  // 1. 全 JSON パース確認
  for (const [relPath, content] of Object.entries(files)) {
    if (relPath.endsWith('.json')) {
      assert.doesNotThrow(() => JSON.parse(content), `JSON パースエラー: ${relPath}`);
    }
    assert.equal(
      content.includes('show_decorations'),
      false,
      `${relPath}: 複数形 show_decorations は禁止です（単数形 show_decoration を使用）`,
    );
  }

  // 2. 全 mcfunction 検証
  const fnRefRe = new RegExp(`\\bfunction\\s+${ns}:([a-z0-9_./-]+)`, 'g');
  const lootRefRe = new RegExp(`\\bloot\\s+${ns}:([a-z0-9_./-]+)`, 'g');
  const advRefRe = new RegExp(`\\badvancement\\s+(?:grant|revoke)\\s+@\\S+\\s+only\\s+${ns}:([a-z0-9_./-]+)`, 'g');
  const macroCallRe = new RegExp(`\\bfunction\\s+${ns}:([a-z0-9_./-]+)\\s+with\\s+storage\\b`, 'g');
  const dataModifyStorageRe = /\bdata\s+modify\s+storage\s+([a-z0-9_.-]+:[a-z0-9_./-]+)\s+(\S+)/g;
  const dataRemoveStorageRe = /\bdata\s+remove\s+storage\s+([a-z0-9_.-]+:[a-z0-9_./-]+)(?:\s+(\S+))?/g;
  const dataMergeStorageRe = /\bdata\s+merge\s+storage\s+([a-z0-9_.-]+:[a-z0-9_./-]+)\s+(\S+)/g;
  const modifyVerbs = new Set(['set', 'append', 'prepend', 'insert', 'merge']);
  const macroVarRe = /\$\([a-z0-9_]+\)/;

  for (const [relPath, content] of Object.entries(files)) {
    if (!relPath.endsWith('.mcfunction')) continue;
    const lines = content.split('\n');

    lines.forEach((rawLine, idx) => {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) return;
      const ctx = `${relPath}:${idx + 1}`;

      // 改行エスケープ \n の混入禁止（UI・管理・通知マクロ破綻防止）
      if (relPath.includes('/function/ui/') || relPath.includes('/function/admin/')) {
        assert.equal(line.includes('\\n'), false, `${ctx}: マクロ展開破綻の原因となる \\n が含まれています`);
      }

      // $ で始まるマクロ行には必ず $(var) が含まれること
      if (line.startsWith('$')) {
        assert.equal(
          macroVarRe.test(line),
          true,
          `${ctx}: $ で始まる行にマクロ変数 $(...) が含まれていません`,
        );
      }

      const cmd = line.startsWith('$') ? line.slice(1) : line;
      assertBalancedBrackets(cmd, ctx);

      // 参照整合性チェック
      for (const m of cmd.matchAll(fnRefRe)) {
        const target = `data/${ns}/function/${m[1]}.mcfunction`;
        assert.ok(target in files, `${ctx}: 存在しない関数参照 ${ns}:${m[1]}`);
      }
      for (const m of cmd.matchAll(lootRefRe)) {
        const target = `data/${ns}/loot_table/${m[1]}.json`;
        assert.ok(target in files, `${ctx}: 存在しないルートテーブル参照 ${ns}:${m[1]}`);
      }
      for (const m of cmd.matchAll(advRefRe)) {
        const target = `data/${ns}/advancement/${m[1]}.json`;
        assert.ok(target in files, `${ctx}: 存在しない進捗参照 ${ns}:${m[1]}`);
      }

      // /data 構文規約チェック
      for (const m of cmd.matchAll(dataModifyStorageRe)) {
        assert.equal(modifyVerbs.has(m[2]!), false, `${ctx}: data modify storage にパス引数が欠落 (${m[0]})`);
      }
      for (const m of cmd.matchAll(dataRemoveStorageRe)) {
        assert.ok(m[2] && m[2].length > 0, `${ctx}: data remove storage にパス引数が欠落 (${m[0]})`);
      }
      for (const m of cmd.matchAll(dataMergeStorageRe)) {
        assert.equal(m[2]!.startsWith('{'), true, `${ctx}: data merge storage は Compound 直指定が必要 (${m[0]})`);
      }

      // マクロ呼び出し先には必ず $ 行が存在すること
      for (const m of cmd.matchAll(macroCallRe)) {
        const target = `data/${ns}/function/${m[1]}.mcfunction`;
        const targetContent = files[target];
        assert.ok(targetContent, `${ctx}: マクロ呼び出し先が存在しません: ${target}`);
        const hasMacroLine = targetContent.split('\n').some((t) => t.trim().startsWith('$'));
        assert.equal(hasMacroLine, true, `${ctx}: 非マクロ関数 ${ns}:${m[1]} へ with storage が渡されています`);
      }
    });
  }

  // 3. Minecraft タグ参照確認
  for (const tagPath of ['data/minecraft/tags/function/load.json', 'data/minecraft/tags/function/tick.json']) {
    const tag = JSON.parse(files[tagPath]!) as { values: string[] };
    for (const id of tag.values) {
      const [tNs, tRel] = id.split(':');
      assert.ok(`data/${tNs}/function/${tRel}.mcfunction` in files, `関数タグ参照切れ: ${id}`);
    }
  }
  for (const tagPath of [
    'data/minecraft/tags/dialog/pause_screen_additions.json',
    'data/minecraft/tags/dialog/quick_actions.json',
  ]) {
    if (!(tagPath in files)) continue;
    const tag = JSON.parse(files[tagPath]!) as { values: string[] };
    for (const id of tag.values) {
      const [tNs, tRel] = id.split(':');
      assert.ok(`data/${tNs}/dialog/${tRel}.json` in files, `ダイアログタグ参照切れ: ${id}`);
    }
  }
}

test('1. Criteria 3世代トランスパイル（v1_21 / v26_2 / v26_3）が公式仕様どおり変換されること', () => {
  // kill_entity
  const kill121 = compileCondition({ key: 'k', kind: 'kill_entity', entity: 'minecraft:blaze' }, 'v1_21');
  const kill262 = compileCondition({ key: 'k', kind: 'kill_entity', entity: 'minecraft:blaze' }, 'v26_2');
  const kill263 = compileCondition({ key: 'k', kind: 'kill_entity', entity: 'minecraft:blaze' }, 'v26_3');

  assert.equal(Array.isArray(kill121.conditions?.entity), true);
  assert.equal(
    ((kill121.conditions?.entity as Array<{ predicate: Record<string, unknown> }>)[0]!.predicate).type,
    'minecraft:blaze',
  );
  assert.equal(
    ((kill262.conditions?.entity as Array<{ predicate: Record<string, unknown> }>)[0]!.predicate)[
      'minecraft:entity_type'
    ],
    'minecraft:blaze',
  );
  assert.equal(Array.isArray(kill263.conditions?.entity), false);
  assert.equal((kill263.conditions?.entity as Record<string, unknown>).type, 'minecraft:entity_properties');

  // visit_biome
  const bio263 = compileCondition({ key: 'b', kind: 'visit_biome', biome: 'minecraft:cherry_grove' }, 'v26_3');
  assert.deepEqual(bio263.conditions?.player, {
    type: 'minecraft:location_check',
    predicate: { biomes: 'minecraft:cherry_grove' },
  });

  // place_block (単一ブロック & タグ)
  const pb121 = compileCondition({ key: 'p', kind: 'place_block', block: 'minecraft:beacon' }, 'v1_21');
  assert.equal(
    (pb121.conditions?.location as Array<{ condition: string }>)[0]!.condition,
    'minecraft:block_state_property',
  );
  const pbTag121 = compileCondition({ key: 'p', kind: 'place_block', block: '#minecraft:logs' }, 'v1_21');
  assert.equal(
    (pbTag121.conditions?.location as Array<{ condition: string }>)[0]!.condition,
    'minecraft:location_check',
  );
  const pb263 = compileCondition({ key: 'p', kind: 'place_block', block: 'minecraft:beacon' }, 'v26_3');
  assert.deepEqual(pb263.conditions?.location, {
    type: 'minecraft:match_block',
    blocks: 'minecraft:beacon',
  });

  // craft_recipe
  const craft121 = compileCondition({ key: 'c', kind: 'craft_recipe', recipe: 'minecraft:crafter' }, 'v1_21');
  const craft263 = compileCondition({ key: 'c', kind: 'craft_recipe', recipe: 'minecraft:crafter' }, 'v26_3');
  assert.equal(craft121.conditions?.recipe_id, 'minecraft:crafter');
  assert.equal(craft263.conditions?.recipes, 'minecraft:crafter');
});

test('2. 全11バージョン（1.21.6 - 26.4）でサンプルプロジェクトのデータパック生成と整合性検証が通ること', () => {
  const sampleRaw = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'examples/sample-project.json'), 'utf8'),
  ) as AdvancementProject;

  for (const ver of SUPPORTED_MC_VERSIONS) {
    const project: AdvancementProject = {
      ...JSON.parse(JSON.stringify(sampleRaw)),
      pack: { ...sampleRaw.pack, targetVersion: ver },
    };
    const profile = getVersionProfile(ver);
    const generated = generateDatapackFiles(project);

    assert.equal(generated.stats.vanillaCount, profile.expectedVanillaAdvancementCount);
    assert.equal(generated.stats.customCount, 3);
    assert.equal(generated.stats.totalTrackedAdvancements, profile.expectedVanillaAdvancementCount + 3);

    // バージョン別ゲームルール名検証
    const grantFn = generated.files[`data/${project.pack.namespace}/function/sync/grant_single_macro.mcfunction`]!;
    assert.ok(grantFn.includes(`gamerule ${profile.advancementMessageGamerule} false`));
    const fbOff = generated.files[`data/${project.pack.namespace}/function/admin/feedback_off.mcfunction`]!;
    assert.ok(fbOff.includes(`gamerule ${profile.commandFeedbackGamerule} false`));

    // 全構文・参照整合性チェック
    assertValidGeneratedDatapack(generated, project.pack.namespace);
  }
});

test('3. ポーズ画面メイン導線・GキーデフォルトOFF・world-atlas-datapack Dialog規約を完全遵守していること', () => {
  const project = createDefaultProject('26.4');
  const generated = generateDatapackFiles(project);
  const ns = project.pack.namespace;

  // ポーズ画面 ON / Gキー OFF の既定挙動
  assert.ok('data/minecraft/tags/dialog/pause_screen_additions.json' in generated.files);
  assert.equal('data/minecraft/tags/dialog/quick_actions.json' in generated.files, false);

  // Gキー ON オプション検証
  const withQuickKey = createDefaultProject('26.4');
  withQuickKey.settings.enableQuickActionsKey = true;
  const genQuick = generateDatapackFiles(withQuickKey);
  assert.ok('data/minecraft/tags/dialog/quick_actions.json' in genQuick.files);

  // launcher.json 規約検証
  const launcher = JSON.parse(generated.files[`data/${ns}/dialog/launcher.json`]!) as {
    pause: boolean;
    after_action: string;
    exit_action: Record<string, unknown>;
    actions: Array<{ tooltip?: unknown; width?: number }>;
  };
  assert.equal(launcher.pause, false);
  assert.equal(launcher.after_action, 'close');
  assert.equal('action' in launcher.exit_action, false, 'launcher の exit_action は action 省略でクライアント即閉じ');
  assert.equal(/"(nbt|score|selector)"\s*:/.test(JSON.stringify(launcher)), false);
  for (const act of launcher.actions) {
    assert.ok(act.tooltip, 'launcher ボタンには tooltip が必要です');
    assert.ok(act.width && act.width >= 1 && act.width <= 1024);
  }

  // 全動的 Dialog（ui/ および admin/）の after_action:"none" および open_* ガード検証
  for (const [relPath, content] of Object.entries(generated.files)) {
    if (!relPath.endsWith('.mcfunction')) continue;
    if (relPath.includes('/function/ui/') || relPath.includes('/function/admin/')) {
      assert.equal(/after_action\s*:\s*"close"/.test(content), false, `${relPath}: 動的Dialogに close 禁止`);
      if (content.includes('type:"minecraft:multi_action"')) {
        assert.match(content, /pause:false/);
        assert.match(content, /after_action:"none"/);
        assert.match(content, /command:"trigger adv_share set 99"/);
      }
      if (path.basename(relPath).startsWith('open_')) {
        assert.match(content, new RegExp(`${ns}:init_storage`));
        assert.match(content, new RegExp(`data remove storage ${ns}:ui render`));
        assert.match(content, new RegExp(`execute if data storage ${ns}:ui render run function ${ns}:ui/show_dialog_macro`));
      }
    }
  }
});

test('4. SNBT特殊文字耐性・英語ロケール・Lキー共有OFF・冪等性・不正入力拒否を検証すること', () => {
  const specialProject = createDefaultProject('26.4');
  specialProject.pack.namespace = 'custom_ns';
  specialProject.settings.triggerName = 'c_adv';
  specialProject.settings.language = 'en_us';
  specialProject.settings.syncToPlayers = false;
  specialProject.customTabs.push({
    id: 'special_chars',
    title: 'Tab "Quoted" \\ {Braces} [Brackets]',
    description: 'Desc with "quotes" and \\ slash',
    icon: 'minecraft:diamond_sword',
    background: 'minecraft:gui/advancements/backgrounds/nether',
    nodes: [
      {
        id: 'quoted_node',
        parentId: 'root',
        title: 'Title "A" \\ {B} [C]',
        description: 'Say "Hello" \\ {World}',
        icon: 'minecraft:netherite_sword',
        frame: 'challenge',
        showToast: true,
        announceToChat: true,
        hidden: false,
        criteria: [{ key: 'k1', kind: 'obtain_item', item: 'minecraft:netherite_sword' }],
        requirementMode: 'all',
        rewards: {
          experience: 50,
          items: [{ id: 'minecraft:diamond', count: 3 }],
          commands: ['playsound minecraft:ui.toast.challenge_complete master @s'],
        },
      },
    ],
  });

  const gen1 = generateDatapackFiles(specialProject);
  const gen2 = generateDatapackFiles(specialProject);

  assertValidGeneratedDatapack(gen1, 'custom_ns');
  assert.deepEqual(gen1.files, gen2.files, '再生成で完全一致（冪等性）である必要があります');

  // 不正プロジェクト入力時は DatapackGenerationError をスローすること
  const broken = createDefaultProject('26.4');
  broken.pack.namespace = 'minecraft';
  assert.throws(() => generateDatapackFiles(broken), DatapackGenerationError);
});
