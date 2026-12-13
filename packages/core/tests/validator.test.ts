/**
 * 共通プロジェクトスキーマおよび厳密バリデータの単体テスト。
 * 正常系・異常系・エッジケース（循環参照、改行インジェクション、JSON Schema 整合性）を検証します。
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SUPPORTED_MC_VERSIONS,
  createDefaultProject,
  validateProject,
} from '../src/index.js';
import type { AdvancementProject } from '../src/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// dist/tests/*.test.js からリポジトリルートへ解決
const REPO_ROOT = path.resolve(__dirname, '../../../..');

function cloneProject(proj: AdvancementProject): AdvancementProject {
  return JSON.parse(JSON.stringify(proj)) as AdvancementProject;
}

test('1. createDefaultProject() が要件どおりの既定値で valid であること', () => {
  const project = createDefaultProject();
  assert.equal(project.pack.targetVersion, '26.4');
  assert.equal(project.settings.enablePauseScreenButton, true);
  assert.equal(project.settings.enableQuickActionsKey, false);

  const result = validateProject(project);
  assert.equal(result.valid, true, `エラー: ${JSON.stringify(result.errors)}`);
  assert.equal(result.errors.length, 0);
  assert.equal(result.warnings.length, 0);
});

test('2. examples/sample-project.json がバリデーションを通過すること', () => {
  const samplePath = path.join(REPO_ROOT, 'examples/sample-project.json');
  const raw = JSON.parse(fs.readFileSync(samplePath, 'utf8')) as unknown;
  const result = validateProject(raw);
  assert.equal(result.valid, true, `サンプルエラー: ${JSON.stringify(result.errors)}`);
  assert.equal(result.errors.length, 0);
});

test('3. JSON Schema ファイルが正しい JSON でありサポートバージョン一覧と完全一致すること', () => {
  const schemaPath = path.join(REPO_ROOT, 'packages/core/schemas/advancement-project.schema.json');
  const schema = JSON.parse(fs.readFileSync(schemaPath, 'utf8')) as {
    $schema: string;
    properties: {
      pack: {
        properties: {
          targetVersion: { enum: string[] };
        };
      };
    };
  };

  assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
  assert.deepEqual(schema.properties.pack.properties.targetVersion.enum, [...SUPPORTED_MC_VERSIONS]);
});

test('4. ルート不正・schemaVersion不一致・未対応バージョン・不正名前空間を検出すること', () => {
  assert.equal(validateProject(null).errors[0]?.code, 'INVALID_ROOT_TYPE');
  assert.equal(validateProject([]).errors[0]?.code, 'INVALID_ROOT_TYPE');

  const p = cloneProject(createDefaultProject()) as unknown as Record<string, unknown>;
  p.schemaVersion = '2.0.0';
  (p.pack as Record<string, unknown>).targetVersion = '1.21.4';
  (p.pack as Record<string, unknown>).namespace = 'minecraft';
  (p.settings as Record<string, unknown>).triggerName = 'TooLongTriggerName123';

  const res = validateProject(p);
  assert.equal(res.valid, false);
  const codes = new Set(res.errors.map((e) => e.code));
  assert.ok(codes.has('INVALID_SCHEMA_VERSION'));
  assert.ok(codes.has('UNSUPPORTED_MC_VERSION'));
  assert.ok(codes.has('INVALID_NAMESPACE'));
  assert.ok(codes.has('INVALID_TRIGGER_NAME'));
});

test('5. ルート背景の .png 混入および非ルートノードの background 指定を検出すること', () => {
  const p = cloneProject(createDefaultProject());
  p.customTabs.push({
    id: 'my_tab',
    title: 'テストタブ',
    description: 'テスト説明',
    icon: 'minecraft:diamond',
    background: 'minecraft:gui/advancements/backgrounds/stone.png',
    nodes: [
      {
        id: 'child_1',
        parentId: 'root',
        title: '子進捗',
        description: '説明',
        icon: 'minecraft:stone',
        frame: 'task',
        showToast: true,
        announceToChat: true,
        hidden: false,
        criteria: [{ key: 'c1', kind: 'impossible' }],
        requirementMode: 'all',
        // @ts-expect-error 異常系テストのため非ルートへ background を混入
        background: 'minecraft:gui/advancements/backgrounds/stone',
      },
    ],
  });

  const res = validateProject(p);
  assert.equal(res.valid, false);
  const codes = new Set(res.errors.map((e) => e.code));
  assert.ok(codes.has('MISSING_ROOT_BACKGROUND'));
  assert.ok(codes.has('FORBIDDEN_CHILD_BACKGROUND'));
});

test('6. 親ノード不存在および循環参照（サイクル）を確実に検出すること', () => {
  const p = cloneProject(createDefaultProject());
  p.customTabs.push({
    id: 'cycle_tab',
    title: '循環テスト',
    description: '循環参照検出テスト',
    icon: 'minecraft:compass',
    background: 'minecraft:gui/advancements/backgrounds/stone',
    nodes: [
      {
        id: 'node_a',
        parentId: 'node_b',
        title: 'ノードA',
        description: '説明A',
        icon: 'minecraft:stone',
        frame: 'task',
        showToast: true,
        announceToChat: false,
        hidden: false,
        criteria: [{ key: 'k1', kind: 'impossible' }],
        requirementMode: 'all',
      },
      {
        id: 'node_b',
        parentId: 'node_a',
        title: 'ノードB',
        description: '説明B',
        icon: 'minecraft:stone',
        frame: 'task',
        showToast: true,
        announceToChat: false,
        hidden: false,
        criteria: [{ key: 'k1', kind: 'impossible' }],
        requirementMode: 'all',
      },
      {
        id: 'node_orphan',
        parentId: 'not_exist',
        title: '孤立ノード',
        description: '存在しない親を参照',
        icon: 'minecraft:stone',
        frame: 'task',
        showToast: true,
        announceToChat: false,
        hidden: false,
        criteria: [{ key: 'k1', kind: 'impossible' }],
        requirementMode: 'all',
      },
    ],
  });

  const res = validateProject(p);
  assert.equal(res.valid, false);
  const codes = new Set(res.errors.map((e) => e.code));
  assert.ok(codes.has('CYCLIC_PARENT_REFERENCE'));
  assert.ok(codes.has('MISSING_PARENT_NODE'));
});

test('7. criteria/requirements 不整合・改行インジェクション・先頭スラッシュコマンドを検出すること', () => {
  const p = cloneProject(createDefaultProject());
  p.customTabs.push({
    id: 'sec_tab',
    title: '安全検証\n改行混入',
    description: '説明',
    icon: 'minecraft:emerald',
    background: 'minecraft:gui/advancements/backgrounds/stone',
    nodes: [
      {
        id: 'bad_req',
        parentId: 'root',
        title: '条件不整合',
        description: '説明',
        icon: 'minecraft:emerald',
        frame: 'challenge',
        showToast: true,
        announceToChat: true,
        hidden: false,
        criteria: [
          { key: 'k1', kind: 'obtain_item', item: 'minecraft:diamond' },
          { key: 'k2', kind: 'consume_item', item: 'minecraft:apple' },
        ],
        requirementMode: 'custom',
        // k2 が抜けている
        requirements: [['k1']],
        rewards: {
          commands: ['/say hacked', 'say ok\nsay injected'],
        },
      },
    ],
  });

  const res = validateProject(p);
  assert.equal(res.valid, false);
  const codes = new Set(res.errors.map((e) => e.code));
  assert.ok(codes.has('UNSAFE_TEXT_NEWLINE'));
  assert.ok(codes.has('REQUIREMENTS_MISMATCH'));
  assert.ok(codes.has('INVALID_COMMAND_SYNTAX'));
});

test('8. 外部データパック重複ID・範囲外設定・監視進捗0件の警告を検証すること', () => {
  const p = cloneProject(createDefaultProject());
  p.settings.pageSize = 20;
  p.settings.pollBatchSize = 0;
  p.externalPacks.push({
    id: 'ext_pack',
    name: '外部パック',
    entries: [
      {
        advancementId: 'other_pack:quest/one',
        title: 'クエスト1',
        description: '説明1',
        icon: 'minecraft:book',
        frame: 'task',
      },
      {
        advancementId: 'other_pack:quest/one',
        title: 'クエスト1重複',
        description: '説明2',
        icon: 'minecraft:book',
        frame: 'task',
      },
    ],
  });

  const res = validateProject(p);
  assert.equal(res.valid, false);
  const codes = new Set(res.errors.map((e) => e.code));
  assert.ok(codes.has('INVALID_SETTING_RANGE'));
  assert.ok(codes.has('DUPLICATE_EXTERNAL_ADVANCEMENT'));

  // すべて無効にした場合はエラーなし＋NO_TRACKED_ADVANCEMENTS警告
  const emptyTracked = cloneProject(createDefaultProject());
  emptyTracked.settings.vanillaCategories = {
    story: false,
    nether: false,
    end: false,
    adventure: false,
    husbandry: false,
  };
  const warnRes = validateProject(emptyTracked);
  assert.equal(warnRes.valid, true);
  assert.equal(warnRes.warnings[0]?.code, 'NO_TRACKED_ADVANCEMENTS');
});
