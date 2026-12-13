/**
 * Minecraft Java Edition 1.21.6 - 26.4 のバージョンプロファイル定義。
 * データ作成元: https://github.com/misode/mcmeta (1.21.6-summary - 26.4-summary の version.json / data/advancement/data.min.json)
 * 詳細な出典・権利表記は packages/core/src/catalog/data/DATA_SOURCES.md を参照してください。
 */

import type { SupportedMinecraftVersion } from '../schema/types.js';

/** pack.mcmeta のバージョン表記方式 */
export type PackFormatMode = 'legacy' | 'range';

/** Advancement criteria / predicate の構文世代 */
export type PredicateGeneration = 'v1_21' | 'v26_2' | 'v26_3';

/** 対象Minecraftバージョン固有の技術プロファイル */
export interface MinecraftVersionProfile {
  /** バージョン文字列 */
  id: SupportedMinecraftVersion;
  /** UI表示用ラベル */
  label: string;
  /** リリース順序インデックス（バージョン比較用） */
  order: number;
  /** pack.mcmeta の生成モード */
  packFormatMode: PackFormatMode;
  /** 公式 data_pack_version ([major, minor]) */
  dataPackFormat: readonly [number, number];
  /** 進捗達成チャット通知を制御するゲームルール名 */
  advancementMessageGamerule: 'announceAdvancements' | 'show_advancement_messages';
  /** コマンドフィードバックを制御するゲームルール名 */
  commandFeedbackGamerule: 'sendCommandFeedback' | 'send_command_feedback';
  /** Advancement Predicate / Criteria の構文世代 */
  predicateGeneration: PredicateGeneration;
  /** 当該バージョンに存在する公式バニラ表示進捗の総数 */
  expectedVanillaAdvancementCount: number;
}

/** サポート対象バージョンの順序付き配列 */
export const SUPPORTED_MC_VERSIONS: readonly SupportedMinecraftVersion[] = [
  '1.21.6',
  '1.21.7',
  '1.21.8',
  '1.21.9',
  '1.21.10',
  '1.21.11',
  '26.1',
  '26.1.2',
  '26.2',
  '26.3',
  '26.4',
] as const;

/** デフォルトのターゲットバージョン（2026年12月時点最新リリース） */
export const DEFAULT_MC_VERSION: SupportedMinecraftVersion = '26.4';

/** バージョン別プロファイルマスタ */
export const VERSION_PROFILES: Record<SupportedMinecraftVersion, MinecraftVersionProfile> = {
  '1.21.6': {
    id: '1.21.6',
    label: 'Java Edition 1.21.6 (Chase the Skies)',
    order: 0,
    packFormatMode: 'legacy',
    dataPackFormat: [80, 0],
    advancementMessageGamerule: 'announceAdvancements',
    commandFeedbackGamerule: 'sendCommandFeedback',
    predicateGeneration: 'v1_21',
    expectedVanillaAdvancementCount: 124,
  },
  '1.21.7': {
    id: '1.21.7',
    label: 'Java Edition 1.21.7',
    order: 1,
    packFormatMode: 'legacy',
    dataPackFormat: [81, 0],
    advancementMessageGamerule: 'announceAdvancements',
    commandFeedbackGamerule: 'sendCommandFeedback',
    predicateGeneration: 'v1_21',
    expectedVanillaAdvancementCount: 124,
  },
  '1.21.8': {
    id: '1.21.8',
    label: 'Java Edition 1.21.8',
    order: 2,
    packFormatMode: 'legacy',
    dataPackFormat: [81, 0],
    advancementMessageGamerule: 'announceAdvancements',
    commandFeedbackGamerule: 'sendCommandFeedback',
    predicateGeneration: 'v1_21',
    expectedVanillaAdvancementCount: 124,
  },
  '1.21.9': {
    id: '1.21.9',
    label: 'Java Edition 1.21.9 (The Copper Age)',
    order: 3,
    packFormatMode: 'range',
    dataPackFormat: [88, 0],
    advancementMessageGamerule: 'announceAdvancements',
    commandFeedbackGamerule: 'sendCommandFeedback',
    predicateGeneration: 'v1_21',
    expectedVanillaAdvancementCount: 124,
  },
  '1.21.10': {
    id: '1.21.10',
    label: 'Java Edition 1.21.10',
    order: 4,
    packFormatMode: 'range',
    dataPackFormat: [88, 0],
    advancementMessageGamerule: 'announceAdvancements',
    commandFeedbackGamerule: 'sendCommandFeedback',
    predicateGeneration: 'v1_21',
    expectedVanillaAdvancementCount: 124,
  },
  '1.21.11': {
    id: '1.21.11',
    label: 'Java Edition 1.21.11',
    order: 5,
    packFormatMode: 'range',
    dataPackFormat: [94, 1],
    advancementMessageGamerule: 'show_advancement_messages',
    commandFeedbackGamerule: 'send_command_feedback',
    predicateGeneration: 'v1_21',
    expectedVanillaAdvancementCount: 125,
  },
  '26.1': {
    id: '26.1',
    label: 'Java Edition 26.1',
    order: 6,
    packFormatMode: 'range',
    dataPackFormat: [101, 1],
    advancementMessageGamerule: 'show_advancement_messages',
    commandFeedbackGamerule: 'send_command_feedback',
    predicateGeneration: 'v1_21',
    expectedVanillaAdvancementCount: 125,
  },
  '26.1.2': {
    id: '26.1.2',
    label: 'Java Edition 26.1.2',
    order: 7,
    packFormatMode: 'range',
    dataPackFormat: [101, 1],
    advancementMessageGamerule: 'show_advancement_messages',
    commandFeedbackGamerule: 'send_command_feedback',
    predicateGeneration: 'v1_21',
    expectedVanillaAdvancementCount: 125,
  },
  '26.2': {
    id: '26.2',
    label: 'Java Edition 26.2 (Chaos Cubed)',
    order: 8,
    packFormatMode: 'range',
    dataPackFormat: [107, 1],
    advancementMessageGamerule: 'show_advancement_messages',
    commandFeedbackGamerule: 'send_command_feedback',
    predicateGeneration: 'v26_2',
    expectedVanillaAdvancementCount: 126,
  },
  '26.3': {
    id: '26.3',
    label: 'Java Edition 26.3 (Wilderness Bound)',
    order: 9,
    packFormatMode: 'range',
    dataPackFormat: [121, 0],
    advancementMessageGamerule: 'show_advancement_messages',
    commandFeedbackGamerule: 'send_command_feedback',
    predicateGeneration: 'v26_3',
    expectedVanillaAdvancementCount: 126,
  },
  '26.4': {
    id: '26.4',
    label: 'Java Edition 26.4 (Deep Freeze)',
    order: 10,
    packFormatMode: 'range',
    dataPackFormat: [129, 0],
    advancementMessageGamerule: 'show_advancement_messages',
    commandFeedbackGamerule: 'send_command_feedback',
    predicateGeneration: 'v26_3',
    expectedVanillaAdvancementCount: 127,
  },
};

/**
 * 文字列がサポート対象の Minecraft バージョンかどうかを判定する型ガードです。
 */
export function isSupportedMinecraftVersion(value: unknown): value is SupportedMinecraftVersion {
  return typeof value === 'string' && value in VERSION_PROFILES;
}

/**
 * 指定バージョンのプロファイルを取得します。
 */
export function getVersionProfile(version: SupportedMinecraftVersion): MinecraftVersionProfile {
  return VERSION_PROFILES[version];
}

/**
 * 2つのサポートバージョン間の順序を比較します（a < b なら負、a == b なら 0、a > b なら正）。
 */
export function compareMinecraftVersions(
  a: SupportedMinecraftVersion,
  b: SupportedMinecraftVersion,
): number {
  return VERSION_PROFILES[a].order - VERSION_PROFILES[b].order;
}

/**
 * 対象バージョン仕様に厳密準拠した pack.mcmeta オブジェクトを生成します。
 * - 1.21.6 - 1.21.8: pack_format + supported_formats
 * - 1.21.9 - 26.4: min_format + max_format（非推奨の pack_format は含めない）
 */
export function buildPackMcmeta(
  version: SupportedMinecraftVersion,
  description: string,
): Record<string, unknown> {
  const profile = getVersionProfile(version);
  if (profile.packFormatMode === 'legacy') {
    const major = profile.dataPackFormat[0];
    return {
      pack: {
        description,
        pack_format: major,
        supported_formats: [major, major],
      },
    };
  }

  return {
    pack: {
      description,
      min_format: [...profile.dataPackFormat],
      max_format: [...profile.dataPackFormat],
    },
  };
}
