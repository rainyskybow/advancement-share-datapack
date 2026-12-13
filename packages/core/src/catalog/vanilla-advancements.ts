/**
 * バージョン別公式バニラ進捗カタログ（Minecraft Java Edition 1.21.6 - 26.4）。
 * データ作成元: https://github.com/misode/mcmeta (1.21.6-summary - 26.4-summary の data/advancement/data.min.json)
 * 詳細な出典・権利表記は packages/core/src/catalog/data/DATA_SOURCES.md を参照してください。
 */

import type {
  AdvancementFrame,
  SupportedMinecraftVersion,
  VanillaCategoryKey,
  VanillaCategorySettings,
} from '../schema/types.js';
import { compareMinecraftVersions } from './versions.js';
import rawVanillaAdvancements from './data/vanilla-advancements.json' with { type: 'json' };

/** バニラ進捗1件のメタデータ */
export interface VanillaAdvancementMeta {
  /** 完全修飾リソースID（例: minecraft:story/mine_diamond） */
  id: string;
  /** ストレージ・関数名用の安全な一意キー（例: story_mine_diamond） */
  key: string;
  /** 所属するバニラカテゴリ */
  category: VanillaCategoryKey;
  /** 親進捗リソースID（ルート進捗の場合は null） */
  parent: string | null;
  /** 表示アイコンアイテムID */
  icon: string;
  /** 進捗フレーム形状 */
  frame: AdvancementFrame;
  /** クライアント多言語翻訳用タイトルキー */
  titleKey: string;
  /** クライアント多言語翻訳用説明キー */
  descriptionKey: string;
  /** バニラで未達成時非表示かどうか */
  hidden: boolean;
  /** この進捗が導入された最小対応バージョン */
  minVersion: SupportedMinecraftVersion;
}

/** バニラ進捗カテゴリのメタ情報 */
export interface VanillaCategoryMeta {
  key: VanillaCategoryKey;
  labelJa: string;
  labelEn: string;
  color: string;
  icon: string;
  rootId: string;
}

/** バニラ5カテゴリの定義一覧 */
export const VANILLA_CATEGORIES: readonly VanillaCategoryMeta[] = [
  {
    key: 'story',
    labelJa: 'Minecraft (ストーリー)',
    labelEn: 'Minecraft (Story)',
    color: 'green',
    icon: 'minecraft:grass_block',
    rootId: 'minecraft:story/root',
  },
  {
    key: 'nether',
    labelJa: 'ネザー',
    labelEn: 'Nether',
    color: 'red',
    icon: 'minecraft:red_nether_bricks',
    rootId: 'minecraft:nether/root',
  },
  {
    key: 'end',
    labelJa: 'ジ・エンド',
    labelEn: 'The End',
    color: 'light_purple',
    icon: 'minecraft:end_stone',
    rootId: 'minecraft:end/root',
  },
  {
    key: 'adventure',
    labelJa: '冒険',
    labelEn: 'Adventure',
    color: 'aqua',
    icon: 'minecraft:map',
    rootId: 'minecraft:adventure/root',
  },
  {
    key: 'husbandry',
    labelJa: '農業',
    labelEn: 'Husbandry',
    color: 'yellow',
    icon: 'minecraft:hay_block',
    rootId: 'minecraft:husbandry/root',
  },
] as const;

/** 全バニラ表示進捗カタログ（26.4 基準・全127件） */
export const ALL_VANILLA_ADVANCEMENTS: readonly VanillaAdvancementMeta[] =
  rawVanillaAdvancements as VanillaAdvancementMeta[];

/**
 * 指定された Minecraft バージョンに存在するすべてのバニラ表示進捗を返します。
 */
export function getVanillaAdvancementsForVersion(
  version: SupportedMinecraftVersion,
): VanillaAdvancementMeta[] {
  return ALL_VANILLA_ADVANCEMENTS.filter(
    (entry) => compareMinecraftVersions(entry.minVersion, version) <= 0,
  );
}

/**
 * 指定バージョンおよびカテゴリに属するバニラ表示進捗を返します。
 */
export function getVanillaAdvancementsByCategory(
  version: SupportedMinecraftVersion,
  category: VanillaCategoryKey,
): VanillaAdvancementMeta[] {
  return getVanillaAdvancementsForVersion(version).filter((entry) => entry.category === category);
}

/**
 * プロジェクト設定で有効化されているカテゴリのみを抽出したバニラ表示進捗一覧を返します。
 */
export function getEnabledVanillaAdvancements(
  version: SupportedMinecraftVersion,
  categories: VanillaCategorySettings,
): VanillaAdvancementMeta[] {
  return getVanillaAdvancementsForVersion(version).filter((entry) => categories[entry.category]);
}
