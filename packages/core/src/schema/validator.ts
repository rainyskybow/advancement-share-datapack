/**
 * 共通プロジェクトスキーマ（AdvancementProject）の厳密バリデータ。
 * 外部入力（Web GUI・インポートJSON・チャットAI出力JSON）を安全に検証し、
 * 問題箇所と具体的な日本語エラーメッセージを返却します。
 */

import { DEFAULT_MC_VERSION, isSupportedMinecraftVersion } from '../catalog/versions.js';
import type {
  AdvancementFrame,
  AdvancementProject,
  ConditionTemplate,
  SupportedMinecraftVersion,
  ValidationErrorCode,
  ValidationIssue,
  ValidationResult,
  VanillaCategoryKey,
} from './types.js';

const NAMESPACE_RE = /^[a-z0-9_-]{2,32}$/;
const TRIGGER_NAME_RE = /^[a-z0-9_.-]{1,16}$/;
const TAB_ID_RE = /^[a-z0-9_-]{1,32}$/;
const NODE_ID_RE = /^[a-z0-9_-]{1,48}$/;
const CRITERION_KEY_RE = /^[a-z0-9_-]{1,48}$/;
const RESOURCE_ID_RE = /^[a-z0-9_.-]+:[a-z0-9_./-]+$/;
const RESOURCE_TAG_OR_ID_RE = /^#?[a-z0-9_.-]+:[a-z0-9_./-]+$/;
const CONTROL_CHAR_RE = /[\u0000-\u001F\u007F]/;

const VALID_FRAMES = new Set<AdvancementFrame>(['task', 'goal', 'challenge']);
const VALID_LANGUAGES = new Set(['ja_jp', 'en_us']);
const VALID_REQ_MODES = new Set(['all', 'any', 'custom']);
const VANILLA_CATEGORY_KEYS: readonly VanillaCategoryKey[] = [
  'story',
  'nether',
  'end',
  'adventure',
  'husbandry',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasPathTraversal(value: string): boolean {
  return value.includes('..') || value.includes('\\') || value.startsWith('/') || value.endsWith('/');
}

function isValidResourceId(value: unknown, allowTag = false): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 128) {
    return false;
  }
  if (hasPathTraversal(value)) {
    return false;
  }
  return allowTag ? RESOURCE_TAG_OR_ID_RE.test(value) : RESOURCE_ID_RE.test(value);
}

/**
 * 改行文字や制御文字を含まない安全な単一行テキストを検証します。
 */
function validateSingleLineText(
  value: unknown,
  path: string,
  maxLength: number,
  errors: ValidationIssue[],
  label: string,
): void {
  if (typeof value !== 'string') {
    errors.push({
      severity: 'error',
      code: 'INVALID_FIELD_TYPE',
      path,
      message: `${label}は文字列で指定してください。`,
    });
    return;
  }
  if (value.trim().length === 0) {
    errors.push({
      severity: 'error',
      code: 'INVALID_FIELD_TYPE',
      path,
      message: `${label}は空にできません。`,
    });
    return;
  }
  if (CONTROL_CHAR_RE.test(value)) {
    errors.push({
      severity: 'error',
      code: 'UNSAFE_TEXT_NEWLINE',
      path,
      message: `${label}に改行文字または制御文字を含めることはできません（マクロ展開破綻およびコマンドインジェクション防止のため禁止）。`,
    });
    return;
  }
  if (value.length > maxLength) {
    errors.push({
      severity: 'error',
      code: 'INVALID_SETTING_RANGE',
      path,
      message: `${label}は${maxLength}文字以内で指定してください（現在: ${value.length}文字）。`,
    });
  }
}

/**
 * 個別の達成条件テンプレート（ConditionTemplate）を検証します。
 */
function validateCondition(
  cond: unknown,
  path: string,
  seenKeys: Set<string>,
  errors: ValidationIssue[],
): void {
  if (!isRecord(cond)) {
    errors.push({
      severity: 'error',
      code: 'INVALID_FIELD_TYPE',
      path,
      message: '達成条件はオブジェクト形式で指定してください。',
    });
    return;
  }

  const key = cond.key;
  if (typeof key !== 'string' || !CRITERION_KEY_RE.test(key)) {
    errors.push({
      severity: 'error',
      code: 'INVALID_NODE_ID',
      path: `${path}.key`,
      message: '条件キーは1〜48文字の英小文字・数字・アンダースコア・ハイフンで指定してください。',
    });
  } else if (seenKeys.has(key)) {
    errors.push({
      severity: 'error',
      code: 'DUPLICATE_CRITERION_KEY',
      path: `${path}.key`,
      message: `条件キー "${key}" が同一進捗内で重複しています。`,
    });
  } else {
    seenKeys.add(key);
  }

  const kind = cond.kind as ConditionTemplate['kind'] | undefined;
  switch (kind) {
    case 'obtain_item': {
      if (!isValidResourceId(cond.item, true)) {
        errors.push({
          severity: 'error',
          code: 'INVALID_RESOURCE_ID',
          path: `${path}.item`,
          message: 'obtain_item の item は有効なアイテムIDまたはタグ（例: minecraft:diamond）で指定してください。',
        });
      }
      if (cond.minCount !== undefined) {
        if (
          typeof cond.minCount !== 'number' ||
          !Number.isInteger(cond.minCount) ||
          cond.minCount < 1 ||
          cond.minCount > 2304
        ) {
          errors.push({
            severity: 'error',
            code: 'INVALID_SETTING_RANGE',
            path: `${path}.minCount`,
            message: 'minCount は 1 から 2304 までの整数で指定してください。',
          });
        }
      }
      break;
    }
    case 'kill_entity': {
      if (!isValidResourceId(cond.entity, true)) {
        errors.push({
          severity: 'error',
          code: 'INVALID_RESOURCE_ID',
          path: `${path}.entity`,
          message: 'kill_entity の entity は有効なエンティティIDまたはタグ（例: minecraft:blaze）で指定してください。',
        });
      }
      break;
    }
    case 'visit_biome': {
      if (!isValidResourceId(cond.biome, true)) {
        errors.push({
          severity: 'error',
          code: 'INVALID_RESOURCE_ID',
          path: `${path}.biome`,
          message: 'visit_biome の biome は有効なバイオームIDまたはタグ（例: minecraft:cherry_grove）で指定してください。',
        });
      }
      break;
    }
    case 'consume_item': {
      if (!isValidResourceId(cond.item, true)) {
        errors.push({
          severity: 'error',
          code: 'INVALID_RESOURCE_ID',
          path: `${path}.item`,
          message: 'consume_item の item は有効なアイテムIDまたはタグで指定してください。',
        });
      }
      break;
    }
    case 'place_block': {
      if (!isValidResourceId(cond.block, true)) {
        errors.push({
          severity: 'error',
          code: 'INVALID_RESOURCE_ID',
          path: `${path}.block`,
          message: 'place_block の block は有効なブロックIDまたはタグで指定してください。',
        });
      }
      break;
    }
    case 'change_dimension': {
      if (!isValidResourceId(cond.toDimension, false)) {
        errors.push({
          severity: 'error',
          code: 'INVALID_RESOURCE_ID',
          path: `${path}.toDimension`,
          message: 'change_dimension の toDimension は有効なディメンションID（例: minecraft:the_nether）で指定してください。',
        });
      }
      break;
    }
    case 'craft_recipe': {
      if (!isValidResourceId(cond.recipe, false)) {
        errors.push({
          severity: 'error',
          code: 'INVALID_RESOURCE_ID',
          path: `${path}.recipe`,
          message: 'craft_recipe の recipe は有効なレシピID（例: minecraft:diamond_pickaxe）で指定してください。',
        });
      }
      break;
    }
    case 'villager_trade': {
      if (cond.item !== undefined && !isValidResourceId(cond.item, true)) {
        errors.push({
          severity: 'error',
          code: 'INVALID_RESOURCE_ID',
          path: `${path}.item`,
          message: 'villager_trade の item は有効なアイテムIDまたはタグで指定してください。',
        });
      }
      break;
    }
    case 'breed_animal':
    case 'tame_animal': {
      if (cond.entity !== undefined && !isValidResourceId(cond.entity, true)) {
        errors.push({
          severity: 'error',
          code: 'INVALID_RESOURCE_ID',
          path: `${path}.entity`,
          message: `${kind} の entity は有効なエンティティIDまたはタグで指定してください。`,
        });
      }
      break;
    }
    case 'impossible':
      break;
    case 'raw': {
      if (!isValidResourceId(cond.trigger, false)) {
        errors.push({
          severity: 'error',
          code: 'INVALID_RESOURCE_ID',
          path: `${path}.trigger`,
          message: 'raw 条件の trigger は有効なトリガーID（例: minecraft:inventory_changed）で指定してください。',
        });
      }
      if (cond.conditions !== undefined && !isRecord(cond.conditions)) {
        errors.push({
          severity: 'error',
          code: 'INVALID_FIELD_TYPE',
          path: `${path}.conditions`,
          message: 'raw 条件の conditions はオブジェクト形式で指定してください。',
        });
      }
      break;
    }
    default: {
      errors.push({
        severity: 'error',
        code: 'INVALID_FIELD_TYPE',
        path: `${path}.kind`,
        message: `未対応の条件種別 kind "${String(kind)}" です。`,
      });
    }
  }
}

/**
 * 同一タブ内のノード親子関係に循環参照（サイクル）がないかを DFS で検出します。
 */
function detectCyclesInTab(
  nodes: Array<{ id: string; parentId: string; index: number }>,
  tabPath: string,
  errors: ValidationIssue[],
): void {
  const nodeMap = new Map<string, { id: string; parentId: string; index: number }>();
  for (const n of nodes) {
    nodeMap.set(n.id, n);
  }

  // 0: 未訪問, 1: 探索中, 2: 検証完了
  const state = new Map<string, number>();

  for (const n of nodes) {
    if ((state.get(n.id) ?? 0) !== 0) continue;
    const trail: string[] = [];
    let current: string | undefined = n.id;

    while (current && current !== 'root' && nodeMap.has(current)) {
      const st = state.get(current) ?? 0;
      if (st === 1) {
        const cycleStart = trail.indexOf(current);
        const cyclePath = [...trail.slice(cycleStart), current].join(' -> ');
        const targetNode = nodeMap.get(current);
        errors.push({
          severity: 'error',
          code: 'CYCLIC_PARENT_REFERENCE',
          path: `${tabPath}.nodes[${targetNode?.index ?? 0}].parentId`,
          message: `親ノード参照に循環が検出されました: ${cyclePath}`,
        });
        break;
      }
      if (st === 2) {
        break;
      }
      state.set(current, 1);
      trail.push(current);
      current = nodeMap.get(current)?.parentId;
    }

    for (const id of trail) {
      state.set(id, 2);
    }
  }
}

/**
 * 共通プロジェクトJSON（未知入力）を検証し、エラーおよび警告の一覧を返します。
 */
export function validateProject(input: unknown): ValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  const pushErr = (code: ValidationErrorCode, path: string, message: string): void => {
    errors.push({ severity: 'error', code, path, message });
  };

  if (!isRecord(input)) {
    pushErr('INVALID_ROOT_TYPE', '$', 'プロジェクトデータは JSON オブジェクトである必要があります。');
    return { valid: false, errors, warnings };
  }

  // 1. schemaVersion
  if (input.schemaVersion !== '1.0.0') {
    pushErr(
      'INVALID_SCHEMA_VERSION',
      'schemaVersion',
      `schemaVersion は "1.0.0" である必要があります（指定値: ${String(input.schemaVersion)}）。`,
    );
  }

  // 2. pack
  if (!isRecord(input.pack)) {
    pushErr('INVALID_FIELD_TYPE', 'pack', 'pack オブジェクトは必須です。');
  } else {
    validateSingleLineText(input.pack.name, 'pack.name', 64, errors, 'パック名');
    validateSingleLineText(input.pack.description, 'pack.description', 200, errors, 'パック説明文');

    if (
      typeof input.pack.namespace !== 'string' ||
      input.pack.namespace === 'minecraft' ||
      !NAMESPACE_RE.test(input.pack.namespace)
    ) {
      pushErr(
        'INVALID_NAMESPACE',
        'pack.namespace',
        'pack.namespace は "minecraft" を除く 2〜32 文字の英小文字・数字・アンダースコア・ハイフンで指定してください。',
      );
    }

    if (!isSupportedMinecraftVersion(input.pack.targetVersion)) {
      pushErr(
        'UNSUPPORTED_MC_VERSION',
        'pack.targetVersion',
        `対象バージョン "${String(input.pack.targetVersion)}" は未対応です（対応範囲: 1.21.6 - 26.4）。`,
      );
    }
  }

  // 3. settings
  let enabledVanillaCategoryCount = 0;
  if (!isRecord(input.settings)) {
    pushErr('INVALID_FIELD_TYPE', 'settings', 'settings オブジェクトは必須です。');
  } else {
    const s = input.settings;
    if (typeof s.triggerName !== 'string' || !TRIGGER_NAME_RE.test(s.triggerName)) {
      pushErr(
        'INVALID_TRIGGER_NAME',
        'settings.triggerName',
        'settings.triggerName は 1〜16 文字の英小文字・数字・アンダースコア・ピリオド・ハイフンで指定してください。',
      );
    }

    for (const boolKey of [
      'syncToPlayers',
      'notifyFirstClear',
      'enablePauseScreenButton',
      'enableQuickActionsKey',
    ] as const) {
      if (typeof s[boolKey] !== 'boolean') {
        pushErr('INVALID_FIELD_TYPE', `settings.${boolKey}`, `settings.${boolKey} は真偽値（boolean）で指定してください。`);
      }
    }

    if (typeof s.language !== 'string' || !VALID_LANGUAGES.has(s.language)) {
      pushErr('INVALID_FIELD_TYPE', 'settings.language', 'settings.language は "ja_jp" または "en_us" で指定してください。');
    }

    if (typeof s.pageSize !== 'number' || !Number.isInteger(s.pageSize) || s.pageSize < 4 || s.pageSize > 12) {
      pushErr('INVALID_SETTING_RANGE', 'settings.pageSize', 'settings.pageSize は 4 から 12 の整数で指定してください。');
    }

    if (
      typeof s.pollBatchSize !== 'number' ||
      !Number.isInteger(s.pollBatchSize) ||
      s.pollBatchSize < 1 ||
      s.pollBatchSize > 32
    ) {
      pushErr('INVALID_SETTING_RANGE', 'settings.pollBatchSize', 'settings.pollBatchSize は 1 から 32 の整数で指定してください。');
    }

    if (!isRecord(s.vanillaCategories)) {
      pushErr('INVALID_FIELD_TYPE', 'settings.vanillaCategories', 'settings.vanillaCategories オブジェクトは必須です。');
    } else {
      for (const catKey of VANILLA_CATEGORY_KEYS) {
        const val = s.vanillaCategories[catKey];
        if (typeof val !== 'boolean') {
          pushErr(
            'INVALID_FIELD_TYPE',
            `settings.vanillaCategories.${catKey}`,
            `settings.vanillaCategories.${catKey} は真偽値（boolean）で指定してください。`,
          );
        } else if (val) {
          enabledVanillaCategoryCount += 1;
        }
      }
    }
  }

  // 4. customTabs
  const seenTabIds = new Set<string>();
  let totalCustomNodes = 0;

  if (!Array.isArray(input.customTabs)) {
    pushErr('INVALID_FIELD_TYPE', 'customTabs', 'customTabs は配列で指定してください。');
  } else {
    if (input.customTabs.length > 32) {
      pushErr('INVALID_SETTING_RANGE', 'customTabs', 'customTabs は最大32件までです。');
    }

    input.customTabs.forEach((tab, tabIdx) => {
      const tabPath = `customTabs[${tabIdx}]`;
      if (!isRecord(tab)) {
        pushErr('INVALID_FIELD_TYPE', tabPath, 'タブ定義はオブジェクトで指定してください。');
        return;
      }

      if (typeof tab.id !== 'string' || !TAB_ID_RE.test(tab.id)) {
        pushErr(
          'INVALID_NODE_ID',
          `${tabPath}.id`,
          'タブIDは 1〜32 文字の英小文字・数字・アンダースコア・ハイフンで指定してください。',
        );
      } else if (seenTabIds.has(tab.id)) {
        pushErr('DUPLICATE_TAB_ID', `${tabPath}.id`, `タブID "${tab.id}" が重複しています。`);
      } else {
        seenTabIds.add(tab.id);
      }

      validateSingleLineText(tab.title, `${tabPath}.title`, 160, errors, 'タブタイトル');
      validateSingleLineText(tab.description, `${tabPath}.description`, 160, errors, 'タブ説明文');

      if (!isValidResourceId(tab.icon, false)) {
        pushErr(
          'INVALID_RESOURCE_ID',
          `${tabPath}.icon`,
          'タブアイコンは有効なアイテムID（例: minecraft:nether_star）で指定してください。',
        );
      }

      if (
        typeof tab.background !== 'string' ||
        !isValidResourceId(tab.background, false) ||
        tab.background.endsWith('.png')
      ) {
        pushErr(
          'MISSING_ROOT_BACKGROUND',
          `${tabPath}.background`,
          'ルート進捗の background は .png 拡張子なしの有効なアセットID（例: minecraft:gui/advancements/backgrounds/stone）で指定してください。',
        );
      }

      if (!Array.isArray(tab.nodes)) {
        pushErr('INVALID_FIELD_TYPE', `${tabPath}.nodes`, 'タブの nodes は配列で指定してください。');
        return;
      }

      if (tab.nodes.length > 200) {
        pushErr('INVALID_SETTING_RANGE', `${tabPath}.nodes`, '1タブあたりの進捗ノード数は最大200件までです。');
      }

      const seenNodeIds = new Set<string>();
      const validNodesForGraph: Array<{ id: string; parentId: string; index: number }> = [];

      tab.nodes.forEach((node, nodeIdx) => {
        const nodePath = `${tabPath}.nodes[${nodeIdx}]`;
        if (!isRecord(node)) {
          pushErr('INVALID_FIELD_TYPE', nodePath, '進捗ノードはオブジェクトで指定してください。');
          return;
        }
        totalCustomNodes += 1;

        if (typeof node.id !== 'string' || node.id === 'root' || !NODE_ID_RE.test(node.id)) {
          pushErr(
            'INVALID_NODE_ID',
            `${nodePath}.id`,
            'ノードIDは "root" を除く 1〜48 文字の英小文字・数字・アンダースコア・ハイフンで指定してください。',
          );
        } else if (seenNodeIds.has(node.id)) {
          pushErr('DUPLICATE_NODE_ID', `${nodePath}.id`, `ノードID "${node.id}" が同一タブ内で重複しています。`);
        } else {
          seenNodeIds.add(node.id);
          if (typeof node.parentId === 'string') {
            validNodesForGraph.push({ id: node.id, parentId: node.parentId, index: nodeIdx });
          }
        }

        if (typeof node.parentId !== 'string' || !NODE_ID_RE.test(node.parentId)) {
          pushErr(
            'MISSING_PARENT_NODE',
            `${nodePath}.parentId`,
            'parentId には "root" または同一タブ内の有効なノードIDを指定してください。',
          );
        }

        // 非ルート進捗に background が混入していないか厳格チェック
        if ('background' in node && node.background !== undefined) {
          pushErr(
            'FORBIDDEN_CHILD_BACKGROUND',
            `${nodePath}.background`,
            '非ルート進捗ノードに background を指定することはできません（Minecraft 1.21.5+ で読み込みエラーになります）。',
          );
        }

        validateSingleLineText(node.title, `${nodePath}.title`, 160, errors, '進捗タイトル');
        validateSingleLineText(node.description, `${nodePath}.description`, 160, errors, '進捗説明文');

        if (!isValidResourceId(node.icon, false)) {
          pushErr('INVALID_RESOURCE_ID', `${nodePath}.icon`, '進捗アイコンは有効なアイテムIDで指定してください。');
        }

        if (typeof node.frame !== 'string' || !VALID_FRAMES.has(node.frame as AdvancementFrame)) {
          pushErr('INVALID_FIELD_TYPE', `${nodePath}.frame`, 'frame は "task"、"goal"、"challenge" のいずれかで指定してください。');
        }

        for (const flag of ['showToast', 'announceToChat', 'hidden'] as const) {
          if (typeof node[flag] !== 'boolean') {
            pushErr('INVALID_FIELD_TYPE', `${nodePath}.${flag}`, `${flag} は真偽値（boolean）で指定してください。`);
          }
        }

        // criteria と requirements の整合性チェック
        const seenCritKeys = new Set<string>();
        if (!Array.isArray(node.criteria) || node.criteria.length === 0) {
          pushErr('EMPTY_CRITERIA', `${nodePath}.criteria`, '進捗には1件以上の達成条件（criteria）が必要です。');
        } else {
          if (node.criteria.length > 32) {
            pushErr('INVALID_SETTING_RANGE', `${nodePath}.criteria`, '1進捗あたりの達成条件数は最大32件までです。');
          }
          node.criteria.forEach((c, cIdx) => {
            validateCondition(c, `${nodePath}.criteria[${cIdx}]`, seenCritKeys, errors);
          });
        }

        if (typeof node.requirementMode !== 'string' || !VALID_REQ_MODES.has(node.requirementMode)) {
          pushErr(
            'INVALID_FIELD_TYPE',
            `${nodePath}.requirementMode`,
            'requirementMode は "all"、"any"、"custom" のいずれかで指定してください。',
          );
        } else if (node.requirementMode === 'custom') {
          if (!Array.isArray(node.requirements) || node.requirements.length === 0) {
            pushErr(
              'REQUIREMENTS_MISMATCH',
              `${nodePath}.requirements`,
              'requirementMode が "custom" の場合は1件以上の requirements 2次元配列を指定してください。',
            );
          } else {
            const referencedKeys = new Set<string>();
            let reqMalformed = false;
            for (const group of node.requirements) {
              if (!Array.isArray(group) || group.length === 0) {
                reqMalformed = true;
                break;
              }
              for (const k of group) {
                if (typeof k !== 'string' || !seenCritKeys.has(k)) {
                  reqMalformed = true;
                  break;
                }
                referencedKeys.add(k);
              }
              if (reqMalformed) break;
            }
            if (reqMalformed || referencedKeys.size !== seenCritKeys.size) {
              pushErr(
                'REQUIREMENTS_MISMATCH',
                `${nodePath}.requirements`,
                'requirements は criteria で定義したすべての条件キーを過不足なく参照している必要があります。',
              );
            }
          }
        }

        // rewards チェック
        if (node.rewards !== undefined) {
          const rwPath = `${nodePath}.rewards`;
          if (!isRecord(node.rewards)) {
            pushErr('INVALID_FIELD_TYPE', rwPath, 'rewards はオブジェクト形式で指定してください。');
          } else {
            if (node.rewards.experience !== undefined) {
              const exp = node.rewards.experience;
              if (typeof exp !== 'number' || !Number.isInteger(exp) || exp < 0 || exp > 100000) {
                pushErr(
                  'INVALID_SETTING_RANGE',
                  `${rwPath}.experience`,
                  '報酬経験値は 0 から 100000 の整数で指定してください。',
                );
              }
            }
            if (node.rewards.items !== undefined) {
              if (!Array.isArray(node.rewards.items) || node.rewards.items.length > 16) {
                pushErr('INVALID_SETTING_RANGE', `${rwPath}.items`, '報酬アイテムは最大16件の配列で指定してください。');
              } else {
                node.rewards.items.forEach((item, iIdx) => {
                  const itemPath = `${rwPath}.items[${iIdx}]`;
                  if (!isRecord(item)) {
                    pushErr('INVALID_FIELD_TYPE', itemPath, '報酬アイテムはオブジェクトで指定してください。');
                    return;
                  }
                  if (!isValidResourceId(item.id, false)) {
                    pushErr('INVALID_RESOURCE_ID', `${itemPath}.id`, '報酬アイテムIDが不正です。');
                  }
                  if (
                    typeof item.count !== 'number' ||
                    !Number.isInteger(item.count) ||
                    item.count < 1 ||
                    item.count > 64
                  ) {
                    pushErr('INVALID_SETTING_RANGE', `${itemPath}.count`, '報酬アイテム個数は 1〜64 の整数で指定してください。');
                  }
                });
              }
            }
            if (node.rewards.commands !== undefined) {
              if (!Array.isArray(node.rewards.commands) || node.rewards.commands.length > 16) {
                pushErr('INVALID_SETTING_RANGE', `${rwPath}.commands`, '報酬コマンドは最大16件の配列で指定してください。');
              } else {
                node.rewards.commands.forEach((cmd, cmdIdx) => {
                  const cmdPath = `${rwPath}.commands[${cmdIdx}]`;
                  validateSingleLineText(cmd, cmdPath, 256, errors, '報酬コマンド');
                  if (typeof cmd === 'string' && cmd.trimStart().startsWith('/')) {
                    pushErr(
                      'INVALID_COMMAND_SYNTAX',
                      cmdPath,
                      '報酬コマンドの先頭に "/" は不要です（.mcfunction では先頭スラッシュなしで記述してください）。',
                    );
                  }
                });
              }
            }
          }
        }
      });

      // 親ノード存在チェックおよび循環参照チェック
      for (const n of validNodesForGraph) {
        if (n.parentId !== 'root' && !seenNodeIds.has(n.parentId)) {
          pushErr(
            'MISSING_PARENT_NODE',
            `${tabPath}.nodes[${n.index}].parentId`,
            `親ノード "${n.parentId}" がタブ "${String(tab.id)}" 内に存在しません。`,
          );
        }
      }
      detectCyclesInTab(validNodesForGraph, tabPath, errors);
    });
  }

  // 5. externalPacks
  const seenExternalAdvIds = new Set<string>();
  let totalExternalEntries = 0;

  if (!Array.isArray(input.externalPacks)) {
    pushErr('INVALID_FIELD_TYPE', 'externalPacks', 'externalPacks は配列で指定してください。');
  } else {
    if (input.externalPacks.length > 32) {
      pushErr('INVALID_SETTING_RANGE', 'externalPacks', 'externalPacks は最大32件までです。');
    }
    input.externalPacks.forEach((ext, extIdx) => {
      const extPath = `externalPacks[${extIdx}]`;
      if (!isRecord(ext)) {
        pushErr('INVALID_FIELD_TYPE', extPath, '外部パック定義はオブジェクトで指定してください。');
        return;
      }
      if (typeof ext.id !== 'string' || !TAB_ID_RE.test(ext.id)) {
        pushErr('INVALID_NODE_ID', `${extPath}.id`, '外部パックカテゴリIDが不正です。');
      } else if (seenTabIds.has(ext.id)) {
        pushErr('DUPLICATE_TAB_ID', `${extPath}.id`, `カテゴリID "${ext.id}" が他のタブまたは外部パックと重複しています。`);
      } else {
        seenTabIds.add(ext.id);
      }
      validateSingleLineText(ext.name, `${extPath}.name`, 160, errors, '外部パック表示名');

      if (!Array.isArray(ext.entries) || ext.entries.length === 0) {
        pushErr('INVALID_FIELD_TYPE', `${extPath}.entries`, '外部パックには1件以上の進捗エントリが必要です。');
        return;
      }
      if (ext.entries.length > 500) {
        pushErr('INVALID_SETTING_RANGE', `${extPath}.entries`, '1外部パックあたりの進捗数は最大500件までです。');
      }

      ext.entries.forEach((entry, eIdx) => {
        const entryPath = `${extPath}.entries[${eIdx}]`;
        if (!isRecord(entry)) {
          pushErr('INVALID_FIELD_TYPE', entryPath, '外部進捗エントリはオブジェクトで指定してください。');
          return;
        }
        totalExternalEntries += 1;

        if (!isValidResourceId(entry.advancementId, false)) {
          pushErr('INVALID_RESOURCE_ID', `${entryPath}.advancementId`, '外部進捗のリソースIDが不正です。');
        } else if (seenExternalAdvIds.has(entry.advancementId)) {
          pushErr(
            'DUPLICATE_EXTERNAL_ADVANCEMENT',
            `${entryPath}.advancementId`,
            `外部進捗ID "${entry.advancementId}" が重複しています。`,
          );
        } else {
          seenExternalAdvIds.add(entry.advancementId);
        }

        validateSingleLineText(entry.title, `${entryPath}.title`, 160, errors, '外部進捗タイトル');
        validateSingleLineText(entry.description, `${entryPath}.description`, 160, errors, '外部進捗説明文');

        if (!isValidResourceId(entry.icon, false)) {
          pushErr('INVALID_RESOURCE_ID', `${entryPath}.icon`, '外部進捗アイコンIDが不正です。');
        }
        if (typeof entry.frame !== 'string' || !VALID_FRAMES.has(entry.frame as AdvancementFrame)) {
          pushErr('INVALID_FIELD_TYPE', `${entryPath}.frame`, '外部進捗の frame は task / goal / challenge のいずれかで指定してください。');
        }
      });
    });
  }

  // 6. 警告: 監視対象進捗が0件の場合
  if (
    errors.length === 0 &&
    enabledVanillaCategoryCount === 0 &&
    totalCustomNodes === 0 &&
    totalExternalEntries === 0
  ) {
    warnings.push({
      severity: 'warning',
      code: 'NO_TRACKED_ADVANCEMENTS',
      path: 'settings.vanillaCategories',
      message: '監視・表示対象の進捗が1件も設定されていません。バニラカテゴリを有効化するか、オリジナル進捗・外部パックを追加してください。',
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * 初期設定済みのデフォルトプロジェクトを生成します。
 */
export function createDefaultProject(
  targetVersion: SupportedMinecraftVersion = DEFAULT_MC_VERSION,
): AdvancementProject {
  return {
    schemaVersion: '1.0.0',
    pack: {
      name: 'サーバー共有進捗パック',
      namespace: 'adv_share',
      description: 'サーバー全員で達成進捗を共有閲覧できるデータパック',
      targetVersion,
    },
    settings: {
      triggerName: 'adv_share',
      syncToPlayers: true,
      notifyFirstClear: true,
      enablePauseScreenButton: true,
      enableQuickActionsKey: false,
      language: 'ja_jp',
      pageSize: 8,
      pollBatchSize: 8,
      vanillaCategories: {
        story: true,
        nether: true,
        end: true,
        adventure: true,
        husbandry: true,
      },
    },
    customTabs: [],
    externalPacks: [],
  };
}
