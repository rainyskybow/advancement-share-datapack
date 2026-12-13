/**
 * コアデータパック生成エンジン（Minecraft Java Edition 1.21.6 - 26.4 対応）。
 *
 * 設計リファレンス: https://github.com/rainyskybow/world-atlas-datapack
 * - ポーズ画面ランチャー（#minecraft:pause_screen_additions、pause: false / after_action: "close"）
 * - 動的 Dialog（pause: false / after_action: "none" / exit_action クローズ統一）
 * - マクロ展開時の改行（\n）禁止規約および SNBT インジェクション防止の NBT コピー方式
 * - 一覧から詳細画面へのインライン show_dialog 埋め込み + ホバーツールチップ
 * - item_display + fill_player_head によるプレイヤー名取得
 * - O(1) バージョン同期による L キー進捗共有（ON/OFF 切替・ゲームルール安全復元）
 */

import { getEnabledVanillaAdvancements, VANILLA_CATEGORIES } from '../catalog/vanilla-advancements.js';
import { buildPackMcmeta, getVersionProfile } from '../catalog/versions.js';
import {
  compileCustomAdvancement,
  compileCustomTabRoot,
} from '../compiler/advancement-compiler.js';
import type {
  AdvancementFrame,
  AdvancementProject,
  CustomAdvancementNode,
  ValidationIssue,
} from '../schema/types.js';
import { validateProject } from '../schema/validator.js';
import { getDatapackMessages } from './i18n.js';
import type { DatapackMessages } from './i18n.js';
import { escapeSnbtContent, snbtString, snbtTextComponent, toSafeStorageKey } from './snbt.js';

/** バリデーション失敗時にスローされる構造化エラー */
export class DatapackGenerationError extends Error {
  readonly issues: ValidationIssue[];

  constructor(issues: ValidationIssue[]) {
    const summary = issues.map((i) => `[${i.code}] ${i.path}: ${i.message}`).join(' / ');
    super(`プロジェクトの検証に失敗したためデータパックを生成できません: ${summary}`);
    this.name = 'DatapackGenerationError';
    this.issues = issues;
  }
}

/** 内部正規化済みの監視対象進捗1件 */
export interface TrackedAdvancement {
  /** Minecraft 進捗リソースID（例: minecraft:story/mine_diamond） */
  advId: string;
  /** ストレージレコードキー（英小文字・数字・アンダースコアのみ、一意） */
  storageKey: string;
  /** 由来（バニラ / オリジナル / 外部パック） */
  source: 'vanilla' | 'custom' | 'external';
  /** 所属カテゴリ番号（0始まり） */
  catIndex: number;
  /** 所属カテゴリキー（cat_0 等） */
  catCountKey: string;
  /** 所属カテゴリ表示名 */
  catLabel: string;
  /** アイコンアイテムID */
  icon: string;
  /** フレーム種別 */
  frame: AdvancementFrame;
  /** フレーム表示名 */
  frameLabel: string;
  /** タイトル種別（translate または text） */
  titleKind: 'translate' | 'text';
  /** タイトル値（翻訳キーまたは文字列） */
  titleValue: string;
  /** 説明文種別 */
  descKind: 'translate' | 'text';
  /** 説明文値 */
  descValue: string;
  /** オリジナル進捗の場合の元ノード情報 */
  customNode?: {
    tabId: string;
    node: CustomAdvancementNode;
  };
}

/** 内部正規化済みのカテゴリ定義 */
export interface TrackedCategory {
  index: number;
  countKey: string;
  triggerId: number;
  label: string;
  color: string;
  items: TrackedAdvancement[];
}

/** 生成されたデータパックの完全出力 */
export interface GeneratedDatapack {
  /** パックのルート相対パス -> UTF-8 ファイル本文（LF改行正規化済み） */
  files: Record<string, string>;
  /** 統計サマリー */
  stats: {
    targetVersion: AdvancementProject['pack']['targetVersion'];
    namespace: string;
    totalTrackedAdvancements: number;
    categoryCount: number;
    vanillaCount: number;
    customCount: number;
    externalCount: number;
    pollChunkCount: number;
    fileCount: number;
  };
}

/**
 * テキストファイルを LF 改行および末尾改行ありでマップへ登録します。
 */
function putText(files: Record<string, string>, relPath: string, content: string): void {
  const normalized = content.replace(/\r\n/g, '\n');
  files[relPath] = normalized.endsWith('\n') ? normalized : `${normalized}\n`;
}

/**
 * JSON オブジェクトを整形して登録します。
 */
function putJson(files: Record<string, string>, relPath: string, obj: unknown): void {
  putText(files, relPath, `${JSON.stringify(obj, null, 2)}\n`);
}

/**
 * プロジェクト定義から統合監視カテゴリおよび進捗一覧を構築します。
 */
function buildTrackedCatalog(
  project: AdvancementProject,
  msg: DatapackMessages,
): { categories: TrackedCategory[]; allItems: TrackedAdvancement[]; pollingItems: TrackedAdvancement[] } {
  const categories: TrackedCategory[] = [];
  const allItems: TrackedAdvancement[] = [];
  const pollingItems: TrackedAdvancement[] = [];
  const usedStorageKeys = new Set<string>();

  const allocateKey = (prefix: string, raw: string): string => {
    let base = toSafeStorageKey(prefix, raw);
    if (!usedStorageKeys.has(base)) {
      usedStorageKeys.add(base);
      return base;
    }
    let suffix = 2;
    while (usedStorageKeys.has(`${base}_${suffix}`)) {
      suffix += 1;
    }
    const unique = `${base}_${suffix}`;
    usedStorageKeys.add(unique);
    return unique;
  };

  // 1. 有効なバニラカテゴリ
  const enabledVanilla = getEnabledVanillaAdvancements(
    project.pack.targetVersion,
    project.settings.vanillaCategories,
  );
  for (const vCat of VANILLA_CATEGORIES) {
    if (!project.settings.vanillaCategories[vCat.key]) continue;
    const catEntries = enabledVanilla.filter((e) => e.category === vCat.key);
    if (catEntries.length === 0) continue;

    const index = categories.length;
    const countKey = `cat_${index}`;
    const label = project.settings.language === 'en_us' ? vCat.labelEn : vCat.labelJa;
    const items: TrackedAdvancement[] = catEntries.map((entry) => {
      const item: TrackedAdvancement = {
        advId: entry.id,
        storageKey: allocateKey('v', entry.key),
        source: 'vanilla',
        catIndex: index,
        catCountKey: countKey,
        catLabel: label,
        icon: entry.icon,
        frame: entry.frame,
        frameLabel: msg.frames[entry.frame],
        titleKind: 'translate',
        titleValue: entry.titleKey,
        descKind: 'translate',
        descValue: entry.descriptionKey,
      };
      allItems.push(item);
      pollingItems.push(item);
      return item;
    });

    categories.push({
      index,
      countKey,
      triggerId: 100 + index,
      label,
      color: vCat.color,
      items,
    });
  }

  // 2. オリジナル進捗タブ
  for (const tab of project.customTabs) {
    if (tab.nodes.length === 0) continue;
    const index = categories.length;
    const countKey = `cat_${index}`;
    const label = tab.title;
    const items: TrackedAdvancement[] = tab.nodes.map((node) => {
      const advId = `${project.pack.namespace}:custom/${tab.id}/${node.id}`;
      const item: TrackedAdvancement = {
        advId,
        storageKey: allocateKey('c', `${tab.id}_${node.id}`),
        source: 'custom',
        catIndex: index,
        catCountKey: countKey,
        catLabel: label,
        icon: node.icon,
        frame: node.frame,
        frameLabel: msg.frames[node.frame],
        titleKind: 'text',
        titleValue: node.title,
        descKind: 'text',
        descValue: node.description,
        customNode: { tabId: tab.id, node },
      };
      allItems.push(item);
      return item;
    });

    categories.push({
      index,
      countKey,
      triggerId: 100 + index,
      label,
      color: 'gold',
      items,
    });
  }

  // 3. 外部データパック進捗カテゴリ
  for (const ext of project.externalPacks) {
    if (ext.entries.length === 0) continue;
    const index = categories.length;
    const countKey = `cat_${index}`;
    const label = ext.name;
    const items: TrackedAdvancement[] = ext.entries.map((entry, idx) => {
      const item: TrackedAdvancement = {
        advId: entry.advancementId,
        storageKey: allocateKey('e', `${ext.id}_${idx}`),
        source: 'external',
        catIndex: index,
        catCountKey: countKey,
        catLabel: label,
        icon: entry.icon,
        frame: entry.frame,
        frameLabel: msg.frames[entry.frame],
        titleKind: entry.titleTranslateKey ? 'translate' : 'text',
        titleValue: entry.titleTranslateKey ?? entry.title,
        descKind: entry.descriptionTranslateKey ? 'translate' : 'text',
        descValue: entry.descriptionTranslateKey ?? entry.description,
      };
      allItems.push(item);
      pollingItems.push(item);
      return item;
    });

    categories.push({
      index,
      countKey,
      triggerId: 100 + index,
      label,
      color: 'light_purple',
      items,
    });
  }

  return { categories, allItems, pollingItems };
}

/**
 * 10段階 ASCII プログレスバーの計算関数（絵文字不使用）を生成します。
 */
function buildProgressBarFunction(ns: string): string {
  const lines: string[] = [
    '# スコアボード #bar_num / #bar_den から達成率(%)と10段階プログレスバー文字列を算出',
    `scoreboard players set #bar_pct ${ns}.tmp 0`,
    `scoreboard players set #bar_seg ${ns}.tmp 0`,
    `execute if score #bar_den ${ns}.tmp matches 1.. run scoreboard players operation #bar_pct ${ns}.tmp = #bar_num ${ns}.tmp`,
    `execute if score #bar_den ${ns}.tmp matches 1.. run scoreboard players operation #bar_pct ${ns}.tmp *= #const_100 ${ns}.tmp`,
    `execute if score #bar_den ${ns}.tmp matches 1.. run scoreboard players operation #bar_pct ${ns}.tmp /= #bar_den ${ns}.tmp`,
    `execute if score #bar_den ${ns}.tmp matches 1.. run scoreboard players operation #bar_seg ${ns}.tmp = #bar_num ${ns}.tmp`,
    `execute if score #bar_den ${ns}.tmp matches 1.. run scoreboard players operation #bar_seg ${ns}.tmp *= #const_10 ${ns}.tmp`,
    `execute if score #bar_den ${ns}.tmp matches 1.. run scoreboard players operation #bar_seg ${ns}.tmp /= #bar_den ${ns}.tmp`,
    `execute store result storage ${ns}:ui bar.pct int 1 run scoreboard players get #bar_pct ${ns}.tmp`,
    `data modify storage ${ns}:ui bar.gauge set value "[----------]"`,
  ];

  for (let seg = 1; seg <= 10; seg += 1) {
    const filled = '#'.repeat(seg);
    const empty = '-'.repeat(10 - seg);
    const cond = seg === 10 ? 'matches 10..' : `matches ${seg}`;
    lines.push(
      `execute if score #bar_seg ${ns}.tmp ${cond} run data modify storage ${ns}:ui bar.gauge set value "[${filled}${empty}]"`,
    );
  }
  return lines.join('\n');
}

/**
 * 進捗1件の記録用リクエスト構築コマンド（共通）を生成します。
 */
function buildTrackReqCommand(ns: string, item: TrackedAdvancement): string {
  const titleComp = snbtTextComponent(item.titleKind, item.titleValue);
  return `data modify storage ${ns}:tmp req set value {key:${snbtString(item.storageKey)},adv_id:${snbtString(item.advId)},cat_key:${snbtString(item.catCountKey)},title_kind:${snbtString(item.titleKind)},title_val:${snbtString(item.titleValue)},title_comp:${titleComp}}`;
}

/**
 * 共通プロジェクト定義（AdvancementProject）から Minecraft Java Edition データパック一式を生成します。
 */
export function generateDatapackFiles(project: AdvancementProject): GeneratedDatapack {
  const validation = validateProject(project);
  if (!validation.valid) {
    throw new DatapackGenerationError(validation.errors);
  }

  const files: Record<string, string> = {};
  const ns = project.pack.namespace;
  const triggerObj = project.settings.triggerName;
  const profile = getVersionProfile(project.pack.targetVersion);
  const msg = getDatapackMessages(project.settings.language);
  const pageSize = project.settings.pageSize;
  const pollBatchSize = project.settings.pollBatchSize;
  const advMsgRule = profile.advancementMessageGamerule;
  const cmdFbRule = profile.commandFeedbackGamerule;

  const { categories, allItems, pollingItems } = buildTrackedCatalog(project, msg);
  const totalDefined = allItems.length;

  // 1. pack.mcmeta
  putJson(files, 'pack.mcmeta', buildPackMcmeta(project.pack.targetVersion, project.pack.description));

  // 2. Minecraft 標準タグ（load / tick / dialog）
  putJson(files, 'data/minecraft/tags/function/load.json', {
    values: [`${ns}:load`],
  });
  putJson(files, 'data/minecraft/tags/function/tick.json', {
    values: [`${ns}:tick`],
  });
  if (project.settings.enablePauseScreenButton) {
    putJson(files, 'data/minecraft/tags/dialog/pause_screen_additions.json', {
      values: [`${ns}:launcher`],
    });
  }
  if (project.settings.enableQuickActionsKey) {
    putJson(files, 'data/minecraft/tags/dialog/quick_actions.json', {
      values: [`${ns}:launcher`],
    });
  }

  // 3. 静的ランチャーダイアログ（ポーズ画面・任意Gキー導線 / クライアント単体即時クローズ）
  const launcherActions: Array<Record<string, unknown>> = [
    {
      label: { text: msg.launcherOpenHubLabel, color: 'green', bold: true },
      tooltip: { text: msg.launcherOpenHubTooltip, color: 'gray' },
      width: 240,
      action: { type: 'run_command', command: `trigger ${triggerObj} set 1` },
    },
  ];
  for (const cat of categories.slice(0, 6)) {
    launcherActions.push({
      label: { text: cat.label, color: cat.color },
      tooltip: { text: `${cat.label} (${cat.items.length})`, color: 'gray' },
      width: 240,
      action: { type: 'run_command', command: `trigger ${triggerObj} set ${cat.triggerId}` },
    });
  }

  putJson(files, `data/${ns}/dialog/launcher.json`, {
    type: 'minecraft:multi_action',
    title: { text: `${project.pack.name}${msg.hubTitleSuffix}`, color: 'gold', bold: true },
    external_title: { text: msg.launcherExternalTitle, color: 'gold' },
    body: [
      {
        type: 'minecraft:plain_message',
        width: 280,
        contents: { text: msg.launcherBodyLine1, color: 'white' },
      },
      {
        type: 'minecraft:plain_message',
        width: 280,
        contents: {
          text: `${msg.launcherBodyLine2Prefix}/trigger ${triggerObj} set 1`,
          color: 'gray',
        },
      },
    ],
    pause: false,
    after_action: 'close',
    columns: 1,
    actions: launcherActions,
    exit_action: {
      label: { text: msg.closeLabel, color: 'white' },
      width: 160,
    },
  });

  // 4. プレイヤー名取得用ルートテーブル（world-atlas-datapack 実動パターン準拠）
  putJson(files, `data/${ns}/loot_table/player_head.json`, {
    type: 'minecraft:generic',
    pools: [
      {
        rolls: 1,
        entries: [
          {
            type: 'minecraft:item',
            name: 'minecraft:player_head',
            functions: [
              {
                function: 'minecraft:fill_player_head',
                entity: 'this',
              },
            ],
          },
        ],
      },
    ],
  });

  // 5. オリジナル進捗 JSON および rewards.function ハンドラ生成
  for (const tab of project.customTabs) {
    putJson(files, `data/${ns}/advancement/custom/${tab.id}/root.json`, compileCustomTabRoot(tab));
    for (const node of tab.nodes) {
      putJson(
        files,
        `data/${ns}/advancement/custom/${tab.id}/${node.id}.json`,
        compileCustomAdvancement(node, tab.id, ns, project.pack.targetVersion),
      );
    }
  }

  for (const item of allItems) {
    if (item.source !== 'custom' || !item.customNode) continue;
    const { tabId, node } = item.customNode;
    const lines: string[] = [
      `# オリジナル進捗達成ハンドラ: ${item.advId}`,
      `execute if score #granting_lock ${ns}.tmp matches 1 run return 0`,
      buildTrackReqCommand(ns, item),
      `function ${ns}:track/record_entry`,
    ];
    if (node.rewards?.items) {
      for (const rwItem of node.rewards.items) {
        lines.push(`give @s ${rwItem.id} ${rwItem.count}`);
      }
    }
    if (node.rewards?.commands) {
      for (const cmd of node.rewards.commands) {
        lines.push(cmd.trim());
      }
    }
    putText(files, `data/${ns}/function/track/custom/${tabId}/${node.id}.mcfunction`, lines.join('\n'));
  }

  // 6. コアライフサイクル関数（load / init_storage / tick）
  const pollChunks: TrackedAdvancement[][] = [];
  for (let i = 0; i < pollingItems.length; i += pollBatchSize) {
    pollChunks.push(pollingItems.slice(i, i + pollBatchSize));
  }

  const initSyncBit = project.settings.syncToPlayers ? '1b' : '0b';
  const initNotifyBit = project.settings.notifyFirstClear ? '1b' : '0b';

  putText(
    files,
    `data/${ns}/function/load.mcfunction`,
    [
      `# ${project.pack.name} 初期化処理（リロード安全）`,
      `scoreboard objectives add ${triggerObj} trigger`,
      `scoreboard objectives add ${ns}.tmp dummy`,
      `scoreboard objectives add ${ns}.ver dummy`,
      `scoreboard objectives add ${ns}.cat dummy`,
      `scoreboard objectives add ${ns}.filter dummy`,
      `scoreboard objectives add ${ns}.page dummy`,
      `scoreboard players set #const_10 ${ns}.tmp 10`,
      `scoreboard players set #const_100 ${ns}.tmp 100`,
      `scoreboard players set #page_size ${ns}.tmp ${pageSize}`,
      `scoreboard players set #poll_cursor ${ns}.tmp 0`,
      `scoreboard players set #granting_lock ${ns}.tmp 0`,
      `function ${ns}:init_storage`,
      `scoreboard players enable @a ${triggerObj}`,
    ].join('\n'),
  );

  const catZeroSnbt = categories.map((c) => `${c.countKey}:0`).join(',');
  const initLines: string[] = [
    '# 永続ストレージ非破壊初期化（既存記録は保持し不足キーのみ補完）',
    `execute unless data storage ${ns}:state initialized run data merge storage ${ns}:state {initialized:1b,sync_version:1,config:{sync_to_players:${initSyncBit},notify_first_clear:${initNotifyBit}},counts:{total_achieved:0,order_seq:0${catZeroSnbt ? `,${catZeroSnbt}` : ''}},records:{}}`,
    `execute unless data storage ${ns}:state sync_version run data modify storage ${ns}:state sync_version set value 1`,
    `execute unless data storage ${ns}:state config run data modify storage ${ns}:state config set value {sync_to_players:${initSyncBit},notify_first_clear:${initNotifyBit}}`,
    `execute unless data storage ${ns}:state config.sync_to_players run data modify storage ${ns}:state config.sync_to_players set value ${initSyncBit}`,
    `execute unless data storage ${ns}:state config.notify_first_clear run data modify storage ${ns}:state config.notify_first_clear set value ${initNotifyBit}`,
    `execute unless data storage ${ns}:state counts run data modify storage ${ns}:state counts set value {total_achieved:0,order_seq:0}`,
    `execute unless data storage ${ns}:state counts.total_achieved run data modify storage ${ns}:state counts.total_achieved set value 0`,
    `execute unless data storage ${ns}:state counts.order_seq run data modify storage ${ns}:state counts.order_seq set value 0`,
    `execute unless data storage ${ns}:state records run data modify storage ${ns}:state records set value {}`,
    `execute store result score #server_ver ${ns}.tmp run data get storage ${ns}:state sync_version`,
    `execute store result score #sync_enabled ${ns}.tmp run data get storage ${ns}:state config.sync_to_players`,
    `execute store result score #notify_enabled ${ns}.tmp run data get storage ${ns}:state config.notify_first_clear`,
  ];

  for (const cat of categories) {
    initLines.push(
      `execute unless data storage ${ns}:state counts.${cat.countKey} run data modify storage ${ns}:state counts.${cat.countKey} set value 0`,
    );
  }
  for (const item of allItems) {
    initLines.push(
      `execute unless data storage ${ns}:state records.${item.storageKey} run data modify storage ${ns}:state records.${item.storageKey} set value {achieved:0b,order:0,first_player:"",first_day:0,achiever_count:0,achievers_text:"",achievers:[],achiever_map:{}}`,
    );
  }
  putText(files, `data/${ns}/function/init_storage.mcfunction`, initLines.join('\n'));

  const tickLines: string[] = [
    '# 毎tick処理: トリガー維持、分散ポーリング1チャンク、O(1)共有同期チェック、UI操作ディスパッチ',
    `scoreboard players enable @a ${triggerObj}`,
  ];
  if (pollChunks.length > 0) {
    tickLines.push(`function ${ns}:track/poll_step`);
  }
  tickLines.push(
    `execute if score #sync_enabled ${ns}.tmp matches 1 as @a unless score @s ${ns}.ver = #server_ver ${ns}.tmp run function ${ns}:sync/player`,
    `execute as @a[scores={${triggerObj}=1..}] run function ${ns}:ui/dispatch`,
  );
  putText(files, `data/${ns}/function/tick.mcfunction`, tickLines.join('\n'));

  // 7. プレイヤー名抽出
  putText(
    files,
    `data/${ns}/function/player/extract_player_name.mcfunction`,
    [
      '# プレイヤー名取得: item_display + minecraft:fill_player_head 経由でプロファイル名を抽出',
      `data modify storage ${ns}:tmp player_name set value ${snbtString(msg.unknownPlayer)}`,
      `execute at @s run summon minecraft:item_display ~ ~ ~ {Tags:[${snbtString(`${ns}.name_probe`)}]}`,
      `execute at @s run loot replace entity @n[type=minecraft:item_display,tag=${ns}.name_probe,distance=..1] container.0 loot ${ns}:player_head`,
      `execute at @s run data modify storage ${ns}:tmp player_name set from entity @n[type=minecraft:item_display,tag=${ns}.name_probe,distance=..1] item.components."minecraft:profile".name`,
      `kill @e[type=minecraft:item_display,tag=${ns}.name_probe]`,
    ].join('\n'),
  );

  // 8. 分散バッチポーリング（バニラ＋外部データパック進捗の非侵襲検知）
  if (pollChunks.length > 0) {
    const pollStepLines: string[] = [
      `# 分散ポーリング: 1tick あたり最大 ${pollBatchSize} 件のみチェック（全 ${pollChunks.length} チャンク）`,
      `execute unless entity @a run return 0`,
      `execute unless data storage ${ns}:state initialized run function ${ns}:init_storage`,
    ];
    for (let cIdx = 0; cIdx < pollChunks.length; cIdx += 1) {
      pollStepLines.push(
        `execute if score #poll_cursor ${ns}.tmp matches ${cIdx} run function ${ns}:track/poll_chunk_${cIdx}`,
      );
    }
    pollStepLines.push(
      `scoreboard players add #poll_cursor ${ns}.tmp 1`,
      `execute if score #poll_cursor ${ns}.tmp matches ${pollChunks.length}.. run scoreboard players set #poll_cursor ${ns}.tmp 0`,
    );
    putText(files, `data/${ns}/function/track/poll_step.mcfunction`, pollStepLines.join('\n'));

    pollChunks.forEach((chunk, cIdx) => {
      const chunkLines: string[] = [
        `# ポーリングチャンク ${cIdx + 1}/${pollChunks.length} (${chunk.length}件)`,
      ];
      for (const item of chunk) {
        // 共有モードON時は既にサーバー達成済みの進捗をスキップし、共有付与された他プレイヤーの誤登録を防止かつ負荷削減
        chunkLines.push(
          `execute if score #sync_enabled ${ns}.tmp matches 1 unless data storage ${ns}:state records.${item.storageKey}{achieved:1b} as @a[advancements={${item.advId}=true}] run function ${ns}:track/poll_hit_${item.storageKey}`,
          `execute if score #sync_enabled ${ns}.tmp matches 0 as @a[advancements={${item.advId}=true}] run function ${ns}:track/poll_hit_${item.storageKey}`,
        );
        putText(
          files,
          `data/${ns}/function/track/poll_hit_${item.storageKey}.mcfunction`,
          [
            `# 進捗達成ポーリングヒット: ${item.advId}`,
            buildTrackReqCommand(ns, item),
            `function ${ns}:track/record_entry`,
          ].join('\n'),
        );
      }
      putText(files, `data/${ns}/function/track/poll_chunk_${cIdx}.mcfunction`, chunkLines.join('\n'));
    });
  }

  // 9. 進捗達成記録ロジック（初回達成者・達成日・達成順・達成者リスト・Lキー共有同期）
  putText(
    files,
    `data/${ns}/function/track/record_entry.mcfunction`,
    [
      '# 進捗達成の共通記録エントリーポイント（初回達成および2人目以降の達成者記録）',
      `execute unless data storage ${ns}:state initialized run function ${ns}:init_storage`,
      `function ${ns}:player/extract_player_name`,
      `execute store result storage ${ns}:tmp day int 1 run time query day`,
      `data modify storage ${ns}:tmp req.player_name set from storage ${ns}:tmp player_name`,
      `data modify storage ${ns}:tmp req.day set from storage ${ns}:tmp day`,
      `function ${ns}:track/record_entry_macro with storage ${ns}:tmp req`,
    ].join('\n'),
  );

  putText(
    files,
    `data/${ns}/function/track/record_entry_macro.mcfunction`,
    [
      '# 既に同一プレイヤーが記録済みならスキップし、未達成なら初回達成・達成済みなら達成者追記へ分岐',
      `$execute if data storage ${ns}:state records.$(key).achiever_map."$(player_name)" run return 0`,
      `$execute unless data storage ${ns}:state records.$(key){achieved:1b} run function ${ns}:track/record_first_macro with storage ${ns}:tmp req`,
      `$execute if data storage ${ns}:state records.$(key){achieved:1b} unless data storage ${ns}:state records.$(key).achiever_map."$(player_name)" run function ${ns}:track/record_additional_macro with storage ${ns}:tmp req`,
    ].join('\n'),
  );

  putText(
    files,
    `data/${ns}/function/track/record_first_macro.mcfunction`,
    [
      '# サーバー内初回達成の永続記録・カテゴリ集計・全体通知・Lキー全員自動付与',
      `scoreboard players set #calc ${ns}.tmp 0`,
      `execute store result score #calc ${ns}.tmp run data get storage ${ns}:state counts.total_achieved`,
      `scoreboard players add #calc ${ns}.tmp 1`,
      `execute store result storage ${ns}:state counts.total_achieved int 1 run scoreboard players get #calc ${ns}.tmp`,
      `scoreboard players set #calc ${ns}.tmp 0`,
      `execute store result score #calc ${ns}.tmp run data get storage ${ns}:state counts.order_seq`,
      `scoreboard players add #calc ${ns}.tmp 1`,
      `execute store result storage ${ns}:state counts.order_seq int 1 run scoreboard players get #calc ${ns}.tmp`,
      `execute store result storage ${ns}:tmp req.order int 1 run scoreboard players get #calc ${ns}.tmp`,
      `scoreboard players set #calc ${ns}.tmp 0`,
      `$execute store result score #calc ${ns}.tmp run data get storage ${ns}:state counts.$(cat_key)`,
      `scoreboard players add #calc ${ns}.tmp 1`,
      `$execute store result storage ${ns}:state counts.$(cat_key) int 1 run scoreboard players get #calc ${ns}.tmp`,
      `$data modify storage ${ns}:state records.$(key).achieved set value 1b`,
      `$data modify storage ${ns}:state records.$(key).order set from storage ${ns}:tmp req.order`,
      `$data modify storage ${ns}:state records.$(key).first_day set value $(day)`,
      `$data modify storage ${ns}:state records.$(key).first_player set from storage ${ns}:tmp player_name`,
      `$data modify storage ${ns}:state records.$(key).achiever_count set value 1`,
      `$data modify storage ${ns}:state records.$(key).achievers_text set from storage ${ns}:tmp player_name`,
      `$data modify storage ${ns}:state records.$(key).achievers append from storage ${ns}:tmp player_name`,
      `$data modify storage ${ns}:state records.$(key).achiever_map."$(player_name)" set value 1b`,
      `execute if score #notify_enabled ${ns}.tmp matches 1 run function ${ns}:track/notify_first_clear`,
      `execute if score #sync_enabled ${ns}.tmp matches 1 run function ${ns}:sync/grant_single_macro with storage ${ns}:tmp req`,
      `execute if score #sync_enabled ${ns}.tmp matches 1 run function ${ns}:sync/bump_version`,
    ].join('\n'),
  );

  putText(
    files,
    `data/${ns}/function/track/notify_first_clear.mcfunction`,
    [
      '# 初回達成時のサーバー全体チャット通知（translate / text 両対応）',
      `execute if data storage ${ns}:tmp req{title_kind:"translate"} run function ${ns}:track/notify_first_translate_macro with storage ${ns}:tmp req`,
      `execute if data storage ${ns}:tmp req{title_kind:"text"} run tellraw @a ["",{"text":${snbtString(msg.firstClearChatPrefix)},"color":"gold","bold":true},{"nbt":"player_name","storage":${snbtString(`${ns}:tmp`)},"color":"yellow"},{"text":${snbtString(msg.firstClearChatBody)},"color":"white"},{"nbt":"req.title_val","storage":${snbtString(`${ns}:tmp`)},"color":"green","bold":true}]`,
      `execute as @a at @s run playsound minecraft:entity.player.levelup master @s ~ ~ ~ 0.6 1.2`,
    ].join('\n'),
  );

  putText(
    files,
    `data/${ns}/function/track/notify_first_translate_macro.mcfunction`,
    [
      '# 翻訳キー進捗用の初回達成チャット通知マクロ',
      `$tellraw @a ["",{"text":${snbtString(msg.firstClearChatPrefix)},"color":"gold","bold":true},{"nbt":"player_name","storage":${snbtString(`${ns}:tmp`)},"color":"yellow"},{"text":${snbtString(msg.firstClearChatBody)},"color":"white"},{"translate":"$(title_val)","color":"green","bold":true}]`,
    ].join('\n'),
  );

  putText(
    files,
    `data/${ns}/function/track/record_additional_macro.mcfunction`,
    [
      '# 2人目以降の自力達成者を達成者リストへ追記（先頭5名まで表示文字列を連結しパケット肥大を防止）',
      `execute if score #sync_enabled ${ns}.tmp matches 1 run return 0`,
      `scoreboard players set #calc ${ns}.tmp 0`,
      `$execute store result score #calc ${ns}.tmp run data get storage ${ns}:state records.$(key).achiever_count`,
      `scoreboard players add #calc ${ns}.tmp 1`,
      `$execute store result storage ${ns}:state records.$(key).achiever_count int 1 run scoreboard players get #calc ${ns}.tmp`,
      `$data modify storage ${ns}:state records.$(key).achievers append from storage ${ns}:tmp player_name`,
      `$data modify storage ${ns}:state records.$(key).achiever_map."$(player_name)" set value 1b`,
      `$data modify storage ${ns}:tmp req.prev_text set from storage ${ns}:state records.$(key).achievers_text`,
      `execute if score #calc ${ns}.tmp matches ..5 run function ${ns}:track/append_achiever_text_macro with storage ${ns}:tmp req`,
      `execute if score #calc ${ns}.tmp matches 6 run function ${ns}:track/append_achiever_overflow_macro with storage ${ns}:tmp req`,
    ].join('\n'),
  );

  putText(
    files,
    `data/${ns}/function/track/append_achiever_text_macro.mcfunction`,
    [
      '# 達成者一覧表示文字列へプレイヤー名を連結（最大5名分）',
      `$data modify storage ${ns}:state records.$(key).achievers_text set value "$(prev_text), $(player_name)"`,
    ].join('\n'),
  );

  putText(
    files,
    `data/${ns}/function/track/append_achiever_overflow_macro.mcfunction`,
    [
      '# 6人目以降は省略記号を付与してパケット長肥大化を防止',
      `$data modify storage ${ns}:state records.$(key).achievers_text set value "$(prev_text), ..."`,
    ].join('\n'),
  );

  // 10. L キー進捗共有同期（O(1) バージョン同期 + ゲームルール退避復元）
  putText(
    files,
    `data/${ns}/function/sync/bump_version.mcfunction`,
    [
      '# 同期バージョンを更新してオフライン復帰含む全プレイヤーへの同期を促す',
      `scoreboard players add #server_ver ${ns}.tmp 1`,
      `execute store result storage ${ns}:state sync_version int 1 run scoreboard players get #server_ver ${ns}.tmp`,
    ].join('\n'),
  );

  putText(
    files,
    `data/${ns}/function/sync/grant_single_macro.mcfunction`,
    [
      `# 単一進捗を他プレイヤー全員へ共有付与（元々の ${advMsgRule} 設定を退避・復元して通知スパムを防止）`,
      `scoreboard players set #granting_lock ${ns}.tmp 1`,
      `execute store result score #prev_adv_rule ${ns}.tmp run gamerule ${advMsgRule}`,
      `gamerule ${advMsgRule} false`,
      `$advancement grant @a only $(adv_id)`,
      `execute if score #prev_adv_rule ${ns}.tmp matches 1 run gamerule ${advMsgRule} true`,
      `scoreboard players set #granting_lock ${ns}.tmp 0`,
    ].join('\n'),
  );

  const syncPlayerLines: string[] = [
    '# プレイヤー単位の L キー進捗一括同期（オフライン復帰・新規参加・共有ON切替時に O(1) 判定から起動）',
    `scoreboard players set #granting_lock ${ns}.tmp 1`,
    `execute store result score #prev_adv_rule ${ns}.tmp run gamerule ${advMsgRule}`,
    `gamerule ${advMsgRule} false`,
  ];
  for (const item of allItems) {
    syncPlayerLines.push(
      `execute if data storage ${ns}:state records.${item.storageKey}{achieved:1b} run advancement grant @s only ${item.advId}`,
    );
  }
  syncPlayerLines.push(
    `execute if score #prev_adv_rule ${ns}.tmp matches 1 run gamerule ${advMsgRule} true`,
    `scoreboard players set #granting_lock ${ns}.tmp 0`,
    `scoreboard players operation @s ${ns}.ver = #server_ver ${ns}.tmp`,
  );
  putText(files, `data/${ns}/function/sync/player.mcfunction`, syncPlayerLines.join('\n'));

  // 既達成進捗の一括再スキャン（OP管理用）
  const rescanLines: string[] = [
    '# オンライン全プレイヤーの既達成進捗を一括スキャンしてサーバー記録へ取り込む',
    `execute unless data storage ${ns}:state initialized run function ${ns}:init_storage`,
  ];
  for (const item of allItems) {
    if (item.source === 'custom') {
      rescanLines.push(
        `execute as @a[advancements={${item.advId}=true}] run function ${ns}:track/rescan_hit_${item.storageKey}`,
      );
      putText(
        files,
        `data/${ns}/function/track/rescan_hit_${item.storageKey}.mcfunction`,
        [
          `# 一括再スキャン用ヒットハンドラ: ${item.advId}`,
          buildTrackReqCommand(ns, item),
          `function ${ns}:track/record_entry`,
        ].join('\n'),
      );
    } else {
      rescanLines.push(
        `execute as @a[advancements={${item.advId}=true}] run function ${ns}:track/poll_hit_${item.storageKey}`,
      );
    }
  }
  putText(files, `data/${ns}/function/sync/rescan_online.mcfunction`, rescanLines.join('\n'));

  // 11. UI コア関数（dispatch / show_dialog_macro / progress_bar）
  const dispatchLines: string[] = [
    '# 非OPトリガー値に応じた画面ディスパッチ（未定義値は無視し意図しない再表示を防止）',
    `scoreboard players operation #action ${ns}.tmp = @s ${triggerObj}`,
    `scoreboard players set @s ${triggerObj} 0`,
    `execute if score #action ${ns}.tmp matches 1 run function ${ns}:ui/open_hub`,
    `execute if score #action ${ns}.tmp matches 10 run function ${ns}:ui/set_filter_all`,
    `execute if score #action ${ns}.tmp matches 11 run function ${ns}:ui/set_filter_achieved`,
    `execute if score #action ${ns}.tmp matches 12 run function ${ns}:ui/set_filter_unachieved`,
    `execute if score #action ${ns}.tmp matches 20 run function ${ns}:ui/page_prev`,
    `execute if score #action ${ns}.tmp matches 21 run function ${ns}:ui/page_next`,
    `execute if score #action ${ns}.tmp matches 99 run dialog clear @s`,
  ];
  for (const cat of categories) {
    dispatchLines.push(
      `execute if score #action ${ns}.tmp matches ${cat.triggerId} run function ${ns}:ui/select_cat_${cat.index}`,
    );
  }
  putText(files, `data/${ns}/function/ui/dispatch.mcfunction`, dispatchLines.join('\n'));

  putText(
    files,
    `data/${ns}/function/ui/show_dialog_macro.mcfunction`,
    ['# 完全な Dialog Compound をそのまま表示する汎用マクロ', '$dialog show @s $(render)'].join('\n'),
  );
  putText(files, `data/${ns}/function/ui/calc_progress_bar.mcfunction`, buildProgressBarFunction(ns));

  // フィルタ切替・ページ操作関数
  putText(
    files,
    `data/${ns}/function/ui/set_filter_all.mcfunction`,
    [`scoreboard players set @s ${ns}.filter 0`, `scoreboard players set @s ${ns}.page 0`, `function ${ns}:ui/open_category`].join('\n'),
  );
  putText(
    files,
    `data/${ns}/function/ui/set_filter_achieved.mcfunction`,
    [`scoreboard players set @s ${ns}.filter 1`, `scoreboard players set @s ${ns}.page 0`, `function ${ns}:ui/open_category`].join('\n'),
  );
  putText(
    files,
    `data/${ns}/function/ui/set_filter_unachieved.mcfunction`,
    [`scoreboard players set @s ${ns}.filter 2`, `scoreboard players set @s ${ns}.page 0`, `function ${ns}:ui/open_category`].join('\n'),
  );
  putText(
    files,
    `data/${ns}/function/ui/page_prev.mcfunction`,
    [
      `execute if score @s ${ns}.page matches 1.. run scoreboard players remove @s ${ns}.page 1`,
      `function ${ns}:ui/open_category`,
    ].join('\n'),
  );
  putText(
    files,
    `data/${ns}/function/ui/page_next.mcfunction`,
    [
      `scoreboard players add @s ${ns}.page 1`,
      `function ${ns}:ui/open_category`,
    ].join('\n'),
  );

  for (const cat of categories) {
    putText(
      files,
      `data/${ns}/function/ui/select_cat_${cat.index}.mcfunction`,
      [
        `# カテゴリ選択: ${cat.label}`,
        `scoreboard players set @s ${ns}.cat ${cat.index}`,
        `scoreboard players set @s ${ns}.page 0`,
        `function ${ns}:ui/open_category`,
      ].join('\n'),
    );
  }

  // 12. トップ画面（Hub）構築（world-atlas-datapack 準拠: init_storage ガード + render クリア + 既定値フォールバック）
  const openHubLines: string[] = [
    '# トップ画面（サーバー共有進捗ハブ）構築',
    `execute unless data storage ${ns}:state initialized run function ${ns}:init_storage`,
    `data remove storage ${ns}:ui render`,
    `scoreboard players set #bar_num ${ns}.tmp 0`,
    `execute store result score #bar_num ${ns}.tmp run data get storage ${ns}:state counts.total_achieved`,
    `scoreboard players set #bar_den ${ns}.tmp ${totalDefined}`,
    `function ${ns}:ui/calc_progress_bar`,
    `data modify storage ${ns}:ui hub set value {achieved:0,total:${totalDefined},pct:0,gauge:"[----------]",sync_text:${snbtString(msg.hubSyncOff)},sync_color:"gray"}`,
    `execute if data storage ${ns}:state counts.total_achieved run data modify storage ${ns}:ui hub.achieved set from storage ${ns}:state counts.total_achieved`,
    `data modify storage ${ns}:ui hub.pct set from storage ${ns}:ui bar.pct`,
    `data modify storage ${ns}:ui hub.gauge set from storage ${ns}:ui bar.gauge`,
    `execute if score #sync_enabled ${ns}.tmp matches 1 run data modify storage ${ns}:ui hub.sync_text set value ${snbtString(msg.hubSyncOn)}`,
    `execute if score #sync_enabled ${ns}.tmp matches 1 run data modify storage ${ns}:ui hub.sync_color set value "green"`,
    `function ${ns}:ui/build_hub_shell_macro with storage ${ns}:ui hub`,
  ];

  for (const cat of categories) {
    openHubLines.push(
      `data modify storage ${ns}:ui hub_cat set value {label:${snbtString(cat.label)},color:${snbtString(cat.color)},trigger_id:${cat.triggerId},total:${cat.items.length},achieved:0}`,
      `execute if data storage ${ns}:state counts.${cat.countKey} run data modify storage ${ns}:ui hub_cat.achieved set from storage ${ns}:state counts.${cat.countKey}`,
      `function ${ns}:ui/append_hub_cat_macro with storage ${ns}:ui hub_cat`,
    );
  }

  openHubLines.push(
    `data modify storage ${ns}:ui render.actions append value {label:{text:${snbtString(msg.hubRefreshLabel)},color:"gray"},width:260,tooltip:{text:${snbtString(msg.hubRefreshTooltip)},color:"gray"},action:{type:"run_command",command:${snbtString(`trigger ${triggerObj} set 1`)}}}`,
    `execute if data storage ${ns}:ui render run function ${ns}:ui/show_dialog_macro with storage ${ns}:ui`,
  );
  putText(files, `data/${ns}/function/ui/open_hub.mcfunction`, openHubLines.join('\n'));

  putText(
    files,
    `data/${ns}/function/ui/build_hub_shell_macro.mcfunction`,
    [
      '# サーバー進捗ハブのシェル構築マクロ（マクロ改行なし / after_action none）',
      `$data modify storage ${ns}:ui render set value {type:"minecraft:multi_action",title:{text:${snbtString(`${project.pack.name}${msg.hubTitleSuffix}`)},color:"gold",bold:true},body:[{type:"minecraft:plain_message",width:300,contents:{text:"$(gauge) $(pct)% ($(achieved) / $(total))",color:"green",bold:true}},{type:"minecraft:plain_message",width:300,contents:{text:"L-Key Sync: $(sync_text)",color:"$(sync_color)"}},{type:"minecraft:plain_message",width:300,contents:{text:${snbtString(msg.hubHint)},color:"gray"}}],pause:false,after_action:"none",columns:1,actions:[],exit_action:{label:{text:${snbtString(msg.closeLabel)},color:"white"},width:160,action:{type:"run_command",command:${snbtString(`trigger ${triggerObj} set 99`)}}}}`,
    ].join('\n'),
  );

  putText(
    files,
    `data/${ns}/function/ui/append_hub_cat_macro.mcfunction`,
    [
      '# ハブ画面へカテゴリ進捗ボタンを1件追記するマクロ（カテゴリ名はNBTコピーでSNBT安全化）',
      `$data modify storage ${ns}:ui tmp_hub_btn set value {label:{text:"",color:"$(color)",extra:[{text:" ($(achieved) / $(total))",color:"$(color)"}]},width:260,tooltip:{text:"",color:"$(color)",extra:[{text:" | $(achieved) / $(total)",color:"gray"}]},action:{type:"run_command",command:"trigger ${triggerObj} set $(trigger_id)"}}`,
      `data modify storage ${ns}:ui tmp_hub_btn.label.text set from storage ${ns}:ui hub_cat.label`,
      `data modify storage ${ns}:ui tmp_hub_btn.tooltip.text set from storage ${ns}:ui hub_cat.label`,
      `data modify storage ${ns}:ui render.actions append from storage ${ns}:ui tmp_hub_btn`,
    ].join('\n'),
  );

  // 13. カテゴリ別進捗一覧画面（動的フィルタ + ページネーション + show_dialog インライン詳細埋め込み）
  const openCatLines: string[] = [
    '# カテゴリ別進捗一覧画面の動的構築（フィルタ・ページネーション・インライン詳細対応）',
    `execute unless data storage ${ns}:state initialized run function ${ns}:init_storage`,
    `data remove storage ${ns}:ui render`,
    `execute unless score @s ${ns}.cat matches 0..${Math.max(0, categories.length - 1)} run scoreboard players set @s ${ns}.cat 0`,
    `execute unless score @s ${ns}.filter matches 0..2 run scoreboard players set @s ${ns}.filter 0`,
    `execute unless score @s ${ns}.page matches 0.. run scoreboard players set @s ${ns}.page 0`,
    `scoreboard players operation #cur_cat ${ns}.tmp = @s ${ns}.cat`,
    `scoreboard players operation #cur_filter ${ns}.tmp = @s ${ns}.filter`,
    `scoreboard players operation #cur_page ${ns}.tmp = @s ${ns}.page`,
    `scoreboard players operation #start_idx ${ns}.tmp = #cur_page ${ns}.tmp`,
    `scoreboard players operation #start_idx ${ns}.tmp *= #page_size ${ns}.tmp`,
    `scoreboard players operation #end_idx ${ns}.tmp = #start_idx ${ns}.tmp`,
    `scoreboard players operation #end_idx ${ns}.tmp += #page_size ${ns}.tmp`,
    `scoreboard players set #match_cnt ${ns}.tmp 0`,
    `scoreboard players set #shown_cnt ${ns}.tmp 0`,
  ];

  for (const cat of categories) {
    openCatLines.push(
      `execute if score #cur_cat ${ns}.tmp matches ${cat.index} run function ${ns}:ui/cat/cat_${cat.index}`,
    );
  }

  openCatLines.push(
    // ページ番号がフィルタ後件数を超過している場合はページ0へ丸めて再描画
    `execute if score #match_cnt ${ns}.tmp matches 1.. if score #shown_cnt ${ns}.tmp matches 0 if score @s ${ns}.page matches 1.. run scoreboard players set @s ${ns}.page 0`,
    `execute if score #match_cnt ${ns}.tmp matches 1.. if score #shown_cnt ${ns}.tmp matches 0 run function ${ns}:ui/open_category`,
    `execute if score #match_cnt ${ns}.tmp matches 1.. if score #shown_cnt ${ns}.tmp matches 0 run return 0`,
    // 一致件数が0件の場合の空表示ボタン
    `execute if score #match_cnt ${ns}.tmp matches 0 run data modify storage ${ns}:ui render.actions append value {label:{text:${snbtString(msg.emptyPageMessage)},color:"gray"},width:300,tooltip:{text:${snbtString(msg.backToHubTooltip)},color:"gray"},action:{type:"run_command",command:${snbtString(`trigger ${triggerObj} set 1`)}}}`,
    // ナビゲーション行（前ページ / 次ページ / トップへ戻る）
    `function ${ns}:ui/append_cat_footer`,
    `execute if data storage ${ns}:ui render run function ${ns}:ui/show_dialog_macro with storage ${ns}:ui`,
  );
  putText(files, `data/${ns}/function/ui/open_category.mcfunction`, openCatLines.join('\n'));

  // カテゴリ画面ヘッダーシェル構築マクロ
  putText(
    files,
    `data/${ns}/function/ui/build_cat_shell_macro.mcfunction`,
    [
      '# カテゴリ一覧画面のシェル構築マクロ（2列レイアウト / マクロ改行なし / カテゴリ名はNBTコピー）',
      `$data modify storage ${ns}:ui render set value {type:"minecraft:multi_action",title:{text:"",color:"$(color)",bold:true,extra:[{text:" ($(achieved) / $(total))",color:"$(color)",bold:true}]},body:[{type:"minecraft:plain_message",width:300,contents:{text:"$(gauge) $(pct)% | Page $(page_disp)",color:"white"}},{type:"minecraft:plain_message",width:300,contents:{text:${snbtString(msg.hubHint)},color:"gray"}}],pause:false,after_action:"none",columns:2,actions:[],exit_action:{label:{text:${snbtString(msg.closeLabel)},color:"white"},width:160,action:{type:"run_command",command:${snbtString(`trigger ${triggerObj} set 99`)}}}}`,
      `data modify storage ${ns}:ui render.title.text set from storage ${ns}:ui cat_hdr.label`,
    ].join('\n'),
  );

  // フィルタタブ行（すべて / 達成済み / 未達成 + トップへ戻る を2列×2行で綺麗に整列）
  putText(
    files,
    `data/${ns}/function/ui/append_filter_bar.mcfunction`,
    [
      '# フィルタ切替ボタン行の追加（現在アクティブなフィルタを水色太字でハイライト）',
      `execute if score #cur_filter ${ns}.tmp matches 0 run data modify storage ${ns}:ui render.actions append value {label:{text:${snbtString(`[ ${msg.filterAll} ]`)},color:"aqua",bold:true},width:145,tooltip:{text:${snbtString(msg.filterAll)},color:"aqua"}}`,
      `execute unless score #cur_filter ${ns}.tmp matches 0 run data modify storage ${ns}:ui render.actions append value {label:{text:${snbtString(msg.filterAll)},color:"yellow"},width:145,tooltip:{text:${snbtString(msg.filterAll)},color:"gray"},action:{type:"run_command",command:${snbtString(`trigger ${triggerObj} set 10`)}}}`,
      `execute if score #cur_filter ${ns}.tmp matches 1 run data modify storage ${ns}:ui render.actions append value {label:{text:${snbtString(`[ ${msg.filterAchieved} ]`)},color:"aqua",bold:true},width:145,tooltip:{text:${snbtString(msg.filterAchieved)},color:"aqua"}}`,
      `execute unless score #cur_filter ${ns}.tmp matches 1 run data modify storage ${ns}:ui render.actions append value {label:{text:${snbtString(msg.filterAchieved)},color:"yellow"},width:145,tooltip:{text:${snbtString(msg.filterAchieved)},color:"gray"},action:{type:"run_command",command:${snbtString(`trigger ${triggerObj} set 11`)}}}`,
      `execute if score #cur_filter ${ns}.tmp matches 2 run data modify storage ${ns}:ui render.actions append value {label:{text:${snbtString(`[ ${msg.filterUnachieved} ]`)},color:"aqua",bold:true},width:145,tooltip:{text:${snbtString(msg.filterUnachieved)},color:"aqua"}}`,
      `execute unless score #cur_filter ${ns}.tmp matches 2 run data modify storage ${ns}:ui render.actions append value {label:{text:${snbtString(msg.filterUnachieved)},color:"yellow"},width:145,tooltip:{text:${snbtString(msg.filterUnachieved)},color:"gray"},action:{type:"run_command",command:${snbtString(`trigger ${triggerObj} set 12`)}}}`,
      `data modify storage ${ns}:ui render.actions append value {label:{text:${snbtString(msg.backToHubLabel)},color:"gold"},width:145,tooltip:{text:${snbtString(msg.backToHubTooltip)},color:"gray"},action:{type:"run_command",command:${snbtString(`trigger ${triggerObj} set 1`)}}}`,
    ].join('\n'),
  );

  putText(
    files,
    `data/${ns}/function/ui/append_cat_footer.mcfunction`,
    [
      '# ページネーションボタン行の追加（前ページ / 次ページ）',
      `execute if score #cur_page ${ns}.tmp matches 1.. run data modify storage ${ns}:ui render.actions append value {label:{text:${snbtString(msg.prevPageLabel)},color:"yellow"},width:145,tooltip:{text:${snbtString(msg.prevPageLabel)},color:"gray"},action:{type:"run_command",command:${snbtString(`trigger ${triggerObj} set 20`)}}}`,
      `execute if score #match_cnt ${ns}.tmp > #end_idx ${ns}.tmp run data modify storage ${ns}:ui render.actions append value {label:{text:${snbtString(msg.nextPageLabel)},color:"yellow"},width:145,tooltip:{text:${snbtString(msg.nextPageLabel)},color:"gray"},action:{type:"run_command",command:${snbtString(`trigger ${triggerObj} set 21`)}}}`,
    ].join('\n'),
  );

  // 個別進捗のフィルタ判定＋インライン詳細付きボタン構築（共通化）
  putText(
    files,
    `data/${ns}/function/ui/check_and_append_item.mcfunction`,
    [
      '# フィルタ条件を評価し、現在ページ範囲内であればインライン詳細付きボタンを追加する',
      `scoreboard players set #item_match ${ns}.tmp 0`,
      `execute if score #cur_filter ${ns}.tmp matches 0 run scoreboard players set #item_match ${ns}.tmp 1`,
      `execute if score #cur_filter ${ns}.tmp matches 1 run function ${ns}:ui/check_achieved_macro with storage ${ns}:tmp req`,
      `execute if score #cur_filter ${ns}.tmp matches 2 run function ${ns}:ui/check_unachieved_macro with storage ${ns}:tmp req`,
      `execute if score #item_match ${ns}.tmp matches 1 if score #match_cnt ${ns}.tmp >= #start_idx ${ns}.tmp if score #match_cnt ${ns}.tmp < #end_idx ${ns}.tmp run function ${ns}:ui/append_item_button`,
      `execute if score #item_match ${ns}.tmp matches 1 if score #match_cnt ${ns}.tmp >= #start_idx ${ns}.tmp if score #match_cnt ${ns}.tmp < #end_idx ${ns}.tmp run scoreboard players add #shown_cnt ${ns}.tmp 1`,
      `execute if score #item_match ${ns}.tmp matches 1 run scoreboard players add #match_cnt ${ns}.tmp 1`,
    ].join('\n'),
  );

  putText(
    files,
    `data/${ns}/function/ui/check_achieved_macro.mcfunction`,
    `$execute if data storage ${ns}:state records.$(key){achieved:1b} run scoreboard players set #item_match ${ns}.tmp 1`,
  );
  putText(
    files,
    `data/${ns}/function/ui/check_unachieved_macro.mcfunction`,
    `$execute unless data storage ${ns}:state records.$(key){achieved:1b} run scoreboard players set #item_match ${ns}.tmp 1`,
  );

  putText(
    files,
    `data/${ns}/function/ui/append_item_button.mcfunction`,
    `function ${ns}:ui/append_item_dispatch_macro with storage ${ns}:tmp req`,
  );

  putText(
    files,
    `data/${ns}/function/ui/append_item_dispatch_macro.mcfunction`,
    [
      '# 達成状態に応じて詳細ダイアログ・ホバーツールチップ付きボタンを構築',
      `$execute if data storage ${ns}:state records.$(key){achieved:1b} run function ${ns}:ui/append_item_achieved_macro with storage ${ns}:tmp req`,
      `$execute unless data storage ${ns}:state records.$(key){achieved:1b} run function ${ns}:ui/append_item_unachieved_macro with storage ${ns}:tmp req`,
    ].join('\n'),
  );

  // 達成済み進捗ボタン＆インライン詳細ダイアログ（SNBT安全: 文字列はすべてNBTコピー、整数・固定識別子のみマクロ展開）
  putText(
    files,
    `data/${ns}/function/ui/append_item_achieved_macro.mcfunction`,
    [
      '# 達成済み進捗のインライン詳細ダイアログおよびボタン構築（マクロ改行なし / show_decoration 単数形）',
      `$data modify storage ${ns}:ui tmp_detail set value {type:"minecraft:multi_action",title:{text:"",color:"green",bold:true},body:[{type:"minecraft:item",item:{id:"$(icon)"},description:{contents:{text:"",color:"green"}},show_decoration:false},{type:"minecraft:plain_message",width:280,contents:{text:"",color:"white"}},{type:"minecraft:plain_message",width:280,contents:{text:${snbtString(`${msg.statusAchieved} | ${msg.labelCategory}: `)},color:"green",extra:[{text:"",color:"white"},{text:${snbtString(` | ${msg.labelFrame}: $(frame_label)`)},color:"green"}]}},{type:"minecraft:plain_message",width:280,contents:{text:${snbtString(`${msg.labelFirstClear}: `)},color:"gray",extra:[{text:"",color:"aqua"}]}},{type:"minecraft:plain_message",width:280,contents:{text:"info",color:"yellow"}},{type:"minecraft:plain_message",width:280,contents:{text:${snbtString(`${msg.labelAchievers}: `)},color:"gray",extra:[{text:"",color:"white"}]}}],pause:false,after_action:"none",columns:2,actions:[{label:{text:${snbtString(msg.backToListLabel)},color:"white"},width:130,tooltip:{text:${snbtString(msg.backToListTooltip)},color:"gray"},action:{type:"run_command",command:"trigger ${triggerObj} set $(cat_trigger)"}},{label:{text:${snbtString(msg.backToHubLabel)},color:"yellow"},width:130,tooltip:{text:${snbtString(msg.backToHubTooltip)},color:"gray"},action:{type:"run_command",command:${snbtString(`trigger ${triggerObj} set 1`)}}}],exit_action:{label:{text:${snbtString(msg.closeLabel)},color:"white"},width:160,action:{type:"run_command",command:${snbtString(`trigger ${triggerObj} set 99`)}}}}`,
      `data modify storage ${ns}:ui tmp_detail.title set from storage ${ns}:tmp req.title_comp`,
      `data modify storage ${ns}:ui tmp_detail.title.color set value "green"`,
      `data modify storage ${ns}:ui tmp_detail.title.bold set value true`,
      `data modify storage ${ns}:ui tmp_detail.body[0].description.contents set from storage ${ns}:tmp req.title_comp`,
      `data modify storage ${ns}:ui tmp_detail.body[0].description.contents.color set value "green"`,
      `data modify storage ${ns}:ui tmp_detail.body[1].contents set from storage ${ns}:tmp req.desc_comp`,
      `data modify storage ${ns}:ui tmp_detail.body[1].contents.color set value "white"`,
      `data modify storage ${ns}:ui tmp_detail.body[2].contents.extra[0].text set from storage ${ns}:tmp req.cat_label`,
      `$data modify storage ${ns}:ui tmp_detail.body[3].contents.extra[0].text set from storage ${ns}:state records.$(key).first_player`,
      `$data modify storage ${ns}:ui tmp_detail.body[5].contents.extra[0].text set from storage ${ns}:state records.$(key).achievers_text`,
      `data modify storage ${ns}:ui tmp_btn set value {label:{text:"[OK] ",color:"green",extra:[{text:""}]},width:145,tooltip:{text:"",color:"green",bold:true,extra:[{text:""},{text:${snbtString(` | ${msg.labelFirstClear}: `)},color:"gray",bold:false},{text:"",color:"aqua",bold:false},{text:"",color:"yellow",bold:false}]},action:{type:"show_dialog",dialog:{}}}`,
      `data modify storage ${ns}:ui tmp_btn.label.extra[0] set from storage ${ns}:tmp req.title_comp`,
      `data modify storage ${ns}:ui tmp_btn.label.extra[0].color set value "green"`,
      `data modify storage ${ns}:ui tmp_btn.tooltip.extra[0] set from storage ${ns}:tmp req.title_comp`,
      `data modify storage ${ns}:ui tmp_btn.tooltip.extra[0].color set value "green"`,
      `data modify storage ${ns}:ui tmp_btn.tooltip.extra[0].bold set value true`,
      `$data modify storage ${ns}:ui tmp_btn.tooltip.extra[2].text set from storage ${ns}:state records.$(key).first_player`,
      `$function ${ns}:ui/fill_achieved_numbers_macro with storage ${ns}:state records.$(key)`,
      `data modify storage ${ns}:ui tmp_btn.action.dialog set from storage ${ns}:ui tmp_detail`,
      `data modify storage ${ns}:ui render.actions append from storage ${ns}:ui tmp_btn`,
    ].join('\n'),
  );

  putText(
    files,
    `data/${ns}/function/ui/fill_achieved_numbers_macro.mcfunction`,
    [
      '# 達成済みレコードの整数メタ情報（達成順・達成日・達成人数）を詳細画面およびツールチップへ反映',
      `$data modify storage ${ns}:ui tmp_detail.body[4].contents.text set value "${escapeSnbtContent(msg.labelOrderPrefix)}$(order)${escapeSnbtContent(msg.labelOrderSuffix)} | ${escapeSnbtContent(msg.labelFirstDay)}: $(first_day)${escapeSnbtContent(msg.labelDaySuffix)} | $(achiever_count)${escapeSnbtContent(msg.labelAchieverCountUnit)}"`,
      `$data modify storage ${ns}:ui tmp_btn.tooltip.extra[3].text set value " | $(achiever_count)${escapeSnbtContent(msg.labelAchieverCountUnit)}"`,
    ].join('\n'),
  );

  // 未達成進捗ボタン＆インライン詳細ダイアログ
  putText(
    files,
    `data/${ns}/function/ui/append_item_unachieved_macro.mcfunction`,
    [
      '# 未達成進捗のインライン詳細ダイアログおよびボタン構築（マクロ改行なし / show_decoration 単数形）',
      `$data modify storage ${ns}:ui tmp_detail set value {type:"minecraft:multi_action",title:{text:"",color:"gray",bold:true},body:[{type:"minecraft:item",item:{id:"$(icon)"},description:{contents:{text:"",color:"gray"}},show_decoration:false},{type:"minecraft:plain_message",width:280,contents:{text:"",color:"gray"}},{type:"minecraft:plain_message",width:280,contents:{text:${snbtString(`${msg.statusUnachieved} | ${msg.labelCategory}: `)},color:"gray",extra:[{text:"",color:"white"},{text:${snbtString(` | ${msg.labelFrame}: $(frame_label)`)},color:"gray"}]}},{type:"minecraft:plain_message",width:280,contents:{text:${snbtString(msg.unachievedDescriptionNote)},color:"gray"}}],pause:false,after_action:"none",columns:2,actions:[{label:{text:${snbtString(msg.backToListLabel)},color:"white"},width:130,tooltip:{text:${snbtString(msg.backToListTooltip)},color:"gray"},action:{type:"run_command",command:"trigger ${triggerObj} set $(cat_trigger)"}},{label:{text:${snbtString(msg.backToHubLabel)},color:"yellow"},width:130,tooltip:{text:${snbtString(msg.backToHubTooltip)},color:"gray"},action:{type:"run_command",command:${snbtString(`trigger ${triggerObj} set 1`)}}}],exit_action:{label:{text:${snbtString(msg.closeLabel)},color:"white"},width:160,action:{type:"run_command",command:${snbtString(`trigger ${triggerObj} set 99`)}}}}`,
      `data modify storage ${ns}:ui tmp_detail.title set from storage ${ns}:tmp req.title_comp`,
      `data modify storage ${ns}:ui tmp_detail.title.color set value "gray"`,
      `data modify storage ${ns}:ui tmp_detail.title.bold set value true`,
      `data modify storage ${ns}:ui tmp_detail.body[0].description.contents set from storage ${ns}:tmp req.title_comp`,
      `data modify storage ${ns}:ui tmp_detail.body[0].description.contents.color set value "gray"`,
      `data modify storage ${ns}:ui tmp_detail.body[1].contents set from storage ${ns}:tmp req.desc_comp`,
      `data modify storage ${ns}:ui tmp_detail.body[1].contents.color set value "gray"`,
      `data modify storage ${ns}:ui tmp_detail.body[2].contents.extra[0].text set from storage ${ns}:tmp req.cat_label`,
      `data modify storage ${ns}:ui tmp_btn set value {label:{text:"[--] ",color:"gray",extra:[{text:""}]},width:145,tooltip:{text:"",color:"gray",extra:[{text:""},{text:${snbtString(` | ${msg.statusUnachieved}`)},color:"gray"}]},action:{type:"show_dialog",dialog:{}}}`,
      `data modify storage ${ns}:ui tmp_btn.label.extra[0] set from storage ${ns}:tmp req.title_comp`,
      `data modify storage ${ns}:ui tmp_btn.label.extra[0].color set value "gray"`,
      `data modify storage ${ns}:ui tmp_btn.tooltip.extra[0] set from storage ${ns}:tmp req.title_comp`,
      `data modify storage ${ns}:ui tmp_btn.tooltip.extra[0].color set value "gray"`,
      `data modify storage ${ns}:ui tmp_btn.action.dialog set from storage ${ns}:ui tmp_detail`,
      `data modify storage ${ns}:ui render.actions append from storage ${ns}:ui tmp_btn`,
    ].join('\n'),
  );

  // 各カテゴリごとのリスト評価関数
  for (const cat of categories) {
    const catLines: string[] = [
      `# カテゴリ一覧構築: ${cat.label} (${cat.items.length}件)`,
      `scoreboard players set #bar_num ${ns}.tmp 0`,
      `execute store result score #bar_num ${ns}.tmp run data get storage ${ns}:state counts.${cat.countKey}`,
      `scoreboard players set #bar_den ${ns}.tmp ${cat.items.length}`,
      `function ${ns}:ui/calc_progress_bar`,
      `scoreboard players operation #page_disp ${ns}.tmp = #cur_page ${ns}.tmp`,
      `scoreboard players add #page_disp ${ns}.tmp 1`,
      `data modify storage ${ns}:ui cat_hdr set value {label:${snbtString(cat.label)},color:${snbtString(cat.color)},achieved:0,total:${cat.items.length},pct:0,gauge:"[----------]",page_disp:1}`,
      `execute if data storage ${ns}:state counts.${cat.countKey} run data modify storage ${ns}:ui cat_hdr.achieved set from storage ${ns}:state counts.${cat.countKey}`,
      `data modify storage ${ns}:ui cat_hdr.pct set from storage ${ns}:ui bar.pct`,
      `data modify storage ${ns}:ui cat_hdr.gauge set from storage ${ns}:ui bar.gauge`,
      `execute store result storage ${ns}:ui cat_hdr.page_disp int 1 run scoreboard players get #page_disp ${ns}.tmp`,
      `function ${ns}:ui/build_cat_shell_macro with storage ${ns}:ui cat_hdr`,
      `function ${ns}:ui/append_filter_bar`,
    ];

    for (const item of cat.items) {
      const titleComp = snbtTextComponent(item.titleKind, item.titleValue);
      const descComp = snbtTextComponent(item.descKind, item.descValue);
      catLines.push(
        `data modify storage ${ns}:tmp req set value {key:${snbtString(item.storageKey)},icon:${snbtString(item.icon)},cat_label:${snbtString(item.catLabel)},cat_trigger:${cat.triggerId},frame_label:${snbtString(item.frameLabel)},title_comp:${titleComp},desc_comp:${descComp}}`,
        `function ${ns}:ui/check_and_append_item`,
      );
    }

    putText(files, `data/${ns}/function/ui/cat/cat_${cat.index}.mcfunction`, catLines.join('\n'));
  }

  // 14. 管理者（OP専用）メニューおよび管理ユーティリティ関数群（/function 経由でのみ実行可）
  putText(
    files,
    `data/${ns}/function/admin/menu.mcfunction`,
    [
      '# OP専用 管理者メニュー表示（/function 権限レベル2以上でのみ実行可能）',
      `execute unless data storage ${ns}:state initialized run function ${ns}:init_storage`,
      `data remove storage ${ns}:ui render`,
      `data modify storage ${ns}:ui admin set value {sync_state:"OFF",notify_state:"OFF"}`,
      `execute if score #sync_enabled ${ns}.tmp matches 1 run data modify storage ${ns}:ui admin.sync_state set value "ON"`,
      `execute if score #notify_enabled ${ns}.tmp matches 1 run data modify storage ${ns}:ui admin.notify_state set value "ON"`,
      `function ${ns}:admin/build_menu_macro with storage ${ns}:ui admin`,
      `execute if data storage ${ns}:ui render run function ${ns}:ui/show_dialog_macro with storage ${ns}:ui`,
    ].join('\n'),
  );

  putText(
    files,
    `data/${ns}/function/admin/build_menu_macro.mcfunction`,
    [
      '# OP専用 管理者メニュー Dialog 構築マクロ（マクロ改行なし / after_action none）',
      `$data modify storage ${ns}:ui render set value {type:"minecraft:multi_action",title:{text:${snbtString(msg.adminMenuTitle)},color:"red",bold:true},body:[{type:"minecraft:plain_message",width:300,contents:{text:"L-Key Auto Sync: $(sync_state) | First Clear Notify: $(notify_state)",color:"yellow"}}],pause:false,after_action:"none",columns:1,actions:[{label:{text:"${escapeSnbtContent(msg.adminToggleSyncLabel)} [$(sync_state)]",color:"green"},width:260,tooltip:{text:${snbtString(msg.adminToggleSyncLabel)},color:"gray"},action:{type:"run_command",command:${snbtString(`function ${ns}:admin/toggle_sync`)}}},{label:{text:"${escapeSnbtContent(msg.adminToggleNotifyLabel)} [$(notify_state)]",color:"aqua"},width:260,tooltip:{text:${snbtString(msg.adminToggleNotifyLabel)},color:"gray"},action:{type:"run_command",command:${snbtString(`function ${ns}:admin/toggle_notify`)}}},{label:{text:${snbtString(msg.adminRescanLabel)},color:"yellow"},width:260,tooltip:{text:${snbtString(msg.adminRescanLabel)},color:"gray"},action:{type:"run_command",command:${snbtString(`function ${ns}:admin/rescan`)}}},{label:{text:${snbtString(msg.adminFeedbackOffLabel)},color:"gray"},width:260,tooltip:{text:${snbtString(cmdFbRule)},color:"gray"},action:{type:"run_command",command:${snbtString(`function ${ns}:admin/feedback_off`)}}},{label:{text:${snbtString(msg.adminFeedbackOnLabel)},color:"gray"},width:260,tooltip:{text:${snbtString(cmdFbRule)},color:"gray"},action:{type:"run_command",command:${snbtString(`function ${ns}:admin/feedback_on`)}}},{label:{text:${snbtString(msg.adminResetLabel)},color:"red"},width:260,tooltip:{text:${snbtString(msg.adminResetConfirmTitle)},color:"red"},action:{type:"run_command",command:${snbtString(`function ${ns}:admin/confirm_reset`)}}}],exit_action:{label:{text:${snbtString(msg.closeLabel)},color:"white"},width:160,action:{type:"run_command",command:${snbtString(`trigger ${triggerObj} set 99`)}}}}`,
    ].join('\n'),
  );

  putText(
    files,
    `data/${ns}/function/admin/toggle_sync.mcfunction`,
    [
      '# Lキー進捗の全員自動付与 ON/OFF 切替',
      `execute unless data storage ${ns}:state initialized run function ${ns}:init_storage`,
      `execute if score #sync_enabled ${ns}.tmp matches 1 run scoreboard players set #next_sync ${ns}.tmp 0`,
      `execute unless score #sync_enabled ${ns}.tmp matches 1 run scoreboard players set #next_sync ${ns}.tmp 1`,
      `scoreboard players operation #sync_enabled ${ns}.tmp = #next_sync ${ns}.tmp`,
      `execute if score #sync_enabled ${ns}.tmp matches 1 run data modify storage ${ns}:state config.sync_to_players set value 1b`,
      `execute if score #sync_enabled ${ns}.tmp matches 0 run data modify storage ${ns}:state config.sync_to_players set value 0b`,
      `execute if score #sync_enabled ${ns}.tmp matches 1 run function ${ns}:sync/bump_version`,
      `execute if score #sync_enabled ${ns}.tmp matches 1 run tellraw @s {"text":${snbtString(msg.adminSyncToggledOn)},"color":"green"}`,
      `execute if score #sync_enabled ${ns}.tmp matches 0 run tellraw @s {"text":${snbtString(msg.adminSyncToggledOff)},"color":"yellow"}`,
      `function ${ns}:admin/menu`,
    ].join('\n'),
  );

  putText(
    files,
    `data/${ns}/function/admin/toggle_notify.mcfunction`,
    [
      '# 初回達成チャット通知 ON/OFF 切替',
      `execute unless data storage ${ns}:state initialized run function ${ns}:init_storage`,
      `execute if score #notify_enabled ${ns}.tmp matches 1 run scoreboard players set #next_notify ${ns}.tmp 0`,
      `execute unless score #notify_enabled ${ns}.tmp matches 1 run scoreboard players set #next_notify ${ns}.tmp 1`,
      `scoreboard players operation #notify_enabled ${ns}.tmp = #next_notify ${ns}.tmp`,
      `execute if score #notify_enabled ${ns}.tmp matches 1 run data modify storage ${ns}:state config.notify_first_clear set value 1b`,
      `execute if score #notify_enabled ${ns}.tmp matches 0 run data modify storage ${ns}:state config.notify_first_clear set value 0b`,
      `execute if score #notify_enabled ${ns}.tmp matches 1 run tellraw @s {"text":${snbtString(msg.adminNotifyToggledOn)},"color":"green"}`,
      `execute if score #notify_enabled ${ns}.tmp matches 0 run tellraw @s {"text":${snbtString(msg.adminNotifyToggledOff)},"color":"yellow"}`,
      `function ${ns}:admin/menu`,
    ].join('\n'),
  );

  putText(
    files,
    `data/${ns}/function/admin/rescan.mcfunction`,
    [
      '# オンライン全員の既達成進捗を一括再スキャン',
      `function ${ns}:sync/rescan_online`,
      `tellraw @s {"text":${snbtString(msg.adminRescanDone)},"color":"green"}`,
      `function ${ns}:admin/menu`,
    ].join('\n'),
  );

  putText(
    files,
    `data/${ns}/function/admin/confirm_reset.mcfunction`,
    [
      '# サーバー進捗データ初期化の確認ダイアログ（誤操作防止）',
      `data remove storage ${ns}:ui render`,
      `data modify storage ${ns}:ui render set value {type:"minecraft:confirmation",title:{text:${snbtString(msg.adminResetConfirmTitle)},color:"red",bold:true},body:[{type:"minecraft:plain_message",width:300,contents:{text:${snbtString(msg.adminResetConfirmBody)},color:"white"}}],pause:false,after_action:"none",yes:{label:{text:${snbtString(msg.adminResetConfirmYes)},color:"red",bold:true},width:140,action:{type:"run_command",command:${snbtString(`function ${ns}:admin/reset`)}}},no:{label:{text:${snbtString(msg.adminResetConfirmNo)},color:"white"},width:140,action:{type:"run_command",command:${snbtString(`function ${ns}:admin/menu`)}}}}`,
      `execute if data storage ${ns}:ui render run function ${ns}:ui/show_dialog_macro with storage ${ns}:ui`,
    ].join('\n'),
  );

  putText(
    files,
    `data/${ns}/function/admin/reset.mcfunction`,
    [
      '# サーバー進捗データの完全初期化（パス引数必須の /data remove 規約遵守）',
      `data remove storage ${ns}:state initialized`,
      `data remove storage ${ns}:state sync_version`,
      `data remove storage ${ns}:state config`,
      `data remove storage ${ns}:state counts`,
      `data remove storage ${ns}:state records`,
      `function ${ns}:init_storage`,
      `function ${ns}:sync/bump_version`,
      `tellraw @s {"text":${snbtString(msg.adminResetDone)},"color":"yellow"}`,
      `dialog clear @s`,
    ].join('\n'),
  );

  putText(
    files,
    `data/${ns}/function/admin/feedback_off.mcfunction`,
    [
      `# コマンドフィードバックを OFF（対象バージョン: ${project.pack.targetVersion} / ${cmdFbRule}）`,
      `gamerule ${cmdFbRule} false`,
      `tellraw @s {"text":${snbtString(msg.adminFeedbackOffDone)},"color":"yellow"}`,
    ].join('\n'),
  );

  putText(
    files,
    `data/${ns}/function/admin/feedback_on.mcfunction`,
    [
      `# コマンドフィードバックを ON（対象バージョン: ${project.pack.targetVersion} / ${cmdFbRule}）`,
      `gamerule ${cmdFbRule} true`,
      `tellraw @s {"text":${snbtString(msg.adminFeedbackOnDone)},"color":"green"}`,
    ].join('\n'),
  );

  const vanillaCount = allItems.filter((i) => i.source === 'vanilla').length;
  const customCount = allItems.filter((i) => i.source === 'custom').length;
  const externalCount = allItems.filter((i) => i.source === 'external').length;

  return {
    files,
    stats: {
      targetVersion: project.pack.targetVersion,
      namespace: ns,
      totalTrackedAdvancements: totalDefined,
      categoryCount: categories.length,
      vanillaCount,
      customCount,
      externalCount,
      pollChunkCount: pollChunks.length,
      fileCount: Object.keys(files).length,
    },
  };
}
