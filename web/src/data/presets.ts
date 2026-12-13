/**
 * Web GUI の初心者向けノーコード編集フォーム用 Minecraft ID プリセット辞書。
 * 日本語名・英語IDの両方で絞り込み検索できるよう構成しています。
 */

import type { ConditionTemplate } from '@advancement-share/core';

export interface ResourcePreset {
  id: string;
  label: string;
  category: string;
}

/** 背景テクスチャアセットIDプリセット（.png なし） */
export const BACKGROUND_PRESETS: readonly ResourcePreset[] = [
  { id: 'minecraft:gui/advancements/backgrounds/adventure', label: '冒険（標準）', category: '標準' },
  { id: 'minecraft:gui/advancements/backgrounds/stone', label: '石（ストーリー標準）', category: '標準' },
  { id: 'minecraft:gui/advancements/backgrounds/nether', label: 'ネザー（標準）', category: '標準' },
  { id: 'minecraft:gui/advancements/backgrounds/end', label: 'ジ・エンド（標準）', category: '標準' },
  { id: 'minecraft:gui/advancements/backgrounds/husbandry', label: '農業（標準）', category: '標準' },
  { id: 'minecraft:block/stone_bricks', label: '石レンガ', category: 'ブロック' },
  { id: 'minecraft:block/deepslate_tiles', label: '深層岩タイル', category: 'ブロック' },
  { id: 'minecraft:block/packed_ice', label: '氷塊（26.4 Deep Freeze 向け）', category: 'ブロック' },
  { id: 'minecraft:block/cherry_planks', label: 'サクラの板材', category: 'ブロック' },
  { id: 'minecraft:block/purpur_block', label: 'プルプァブロック', category: 'ブロック' },
];

/** 代表的なアイテム・ブロックプリセット（アイコン選択・条件設定・報酬用） */
export const ITEM_PRESETS: readonly ResourcePreset[] = [
  { id: 'minecraft:diamond', label: 'ダイヤモンド', category: '鉱石・素材' },
  { id: 'minecraft:diamond_block', label: 'ダイヤモンドブロック', category: '鉱石・素材' },
  { id: 'minecraft:emerald', label: 'エメラルド', category: '鉱石・素材' },
  { id: 'minecraft:iron_ingot', label: '鉄インゴット', category: '鉱石・素材' },
  { id: 'minecraft:gold_ingot', label: '金インゴット', category: '鉱石・素材' },
  { id: 'minecraft:copper_ingot', label: '銅インゴット', category: '鉱石・素材' },
  { id: 'minecraft:netherite_ingot', label: 'ネザライトインゴット', category: '鉱石・素材' },
  { id: 'minecraft:ancient_debris', label: '古代の残骸', category: '鉱石・素材' },
  { id: 'minecraft:nether_star', label: 'ネザースター', category: '貴重品' },
  { id: 'minecraft:dragon_egg', label: 'ドラゴンの卵', category: '貴重品' },
  { id: 'minecraft:totem_of_undying', label: '不死のトーテム', category: '貴重品' },
  { id: 'minecraft:elytra', label: 'エリトラ', category: '装備・道具' },
  { id: 'minecraft:diamond_pickaxe', label: 'ダイヤモンドのツルハシ', category: '装備・道具' },
  { id: 'minecraft:diamond_sword', label: 'ダイヤモンドの剣', category: '装備・道具' },
  { id: 'minecraft:netherite_sword', label: 'ネザライトの剣', category: '装備・道具' },
  { id: 'minecraft:netherite_pickaxe', label: 'ネザライトのツルハシ', category: '装備・道具' },
  { id: 'minecraft:trident', label: 'トライデント', category: '装備・道具' },
  { id: 'minecraft:mace', label: 'メイス', category: '装備・道具' },
  { id: 'minecraft:iron_spear', label: '鉄の槍 (1.21.11+)', category: '装備・道具' },
  { id: 'minecraft:bow', label: '弓', category: '装備・道具' },
  { id: 'minecraft:shield', label: '盾', category: '装備・道具' },
  { id: 'minecraft:compass', label: 'コンパス', category: '装備・道具' },
  { id: 'minecraft:spyglass', label: '望遠鏡', category: '装備・道具' },
  { id: 'minecraft:clock', label: '時計', category: '装備・道具' },
  { id: 'minecraft:book', label: '本', category: 'その他' },
  { id: 'minecraft:enchanted_book', label: 'エンチャントの本', category: 'その他' },
  { id: 'minecraft:cobblestone', label: '丸石', category: '建築ブロック' },
  { id: 'minecraft:stone', label: '石', category: '建築ブロック' },
  { id: 'minecraft:obsidian', label: '黒曜石', category: '建築ブロック' },
  { id: 'minecraft:beacon', label: 'ビーコン', category: '建築ブロック' },
  { id: 'minecraft:enchanting_table', label: 'エンチャントテーブル', category: '建築ブロック' },
  { id: 'minecraft:anvil', label: '金床', category: '建築ブロック' },
  { id: 'minecraft:crafting_table', label: '作業台', category: '建築ブロック' },
  { id: 'minecraft:furnace', label: 'かまど', category: '建築ブロック' },
  { id: 'minecraft:crafter', label: 'クラフター', category: '建築ブロック' },
  { id: 'minecraft:jukebox', label: 'ジュークボックス', category: '建築ブロック' },
  { id: 'minecraft:tnt', label: 'TNT', category: '建築ブロック' },
  { id: 'minecraft:cherry_sapling', label: 'サクラの苗木', category: '自然' },
  { id: 'minecraft:oak_log', label: 'オークの原木', category: '自然' },
  { id: 'minecraft:grass_block', label: '草ブロック', category: '自然' },
  { id: 'minecraft:blaze_rod', label: 'ブレイズロッド', category: 'モブドロップ' },
  { id: 'minecraft:ender_pearl', label: 'エンダーパール', category: 'モブドロップ' },
  { id: 'minecraft:ender_eye', label: 'エンダーアイ', category: 'モブドロップ' },
  { id: 'minecraft:breeze_rod', label: 'ブリーズロッド', category: 'モブドロップ' },
  { id: 'minecraft:ice_ball', label: 'アイスボール (26.4+)', category: 'モブドロップ' },
  { id: 'minecraft:apple', label: 'リンゴ', category: '食料' },
  { id: 'minecraft:golden_apple', label: '金のリンゴ', category: '食料' },
  { id: 'minecraft:enchanted_golden_apple', label: 'エンチャントされた金のリンゴ', category: '食料' },
  { id: 'minecraft:cooked_beef', label: 'ステーキ', category: '食料' },
  { id: 'minecraft:cooked_porkchop', label: '焼き豚', category: '食料' },
  { id: 'minecraft:bread', label: 'パン', category: '食料' },
  { id: 'minecraft:cake', label: 'ケーキ', category: '食料' },
  { id: 'minecraft:carrot', label: 'ニンジン', category: '食料' },
  { id: 'minecraft:wheat', label: '小麦', category: '食料' },
  { id: '#minecraft:logs', label: '[タグ] 任意の原木', category: 'タグ' },
  { id: '#minecraft:planks', label: '[タグ] 任意の板材', category: 'タグ' },
  { id: '#minecraft:wool', label: '[タグ] 任意の羊毛', category: 'タグ' },
  { id: '#minecraft:beds', label: '[タグ] 任意のベッド', category: 'タグ' },
];

/** 代表的なモブ（エンティティ）プリセット */
export const ENTITY_PRESETS: readonly ResourcePreset[] = [
  { id: 'minecraft:zombie', label: 'ゾンビ', category: '敵対モブ' },
  { id: 'minecraft:skeleton', label: 'スケルトン', category: '敵対モブ' },
  { id: 'minecraft:creeper', label: 'クリーパー', category: '敵対モブ' },
  { id: 'minecraft:spider', label: 'クモ', category: '敵対モブ' },
  { id: 'minecraft:enderman', label: 'エンダーマン', category: '敵対モブ' },
  { id: 'minecraft:blaze', label: 'ブレイズ', category: 'ネザー' },
  { id: 'minecraft:ghast', label: 'ガスト', category: 'ネザー' },
  { id: 'minecraft:wither_skeleton', label: 'ウィザースケルトン', category: 'ネザー' },
  { id: 'minecraft:piglin_brute', label: 'ピグリンブルート', category: 'ネザー' },
  { id: 'minecraft:hoglin', label: 'ホグリン', category: 'ネザー' },
  { id: 'minecraft:breeze', label: 'ブリーズ', category: 'トライアル' },
  { id: 'minecraft:ravager', label: 'ラヴェジャー', category: '襲撃' },
  { id: 'minecraft:elder_guardian', label: 'エルダーガーディアン', category: 'ボス・強敵' },
  { id: 'minecraft:warden', label: 'ウォーデン', category: 'ボス・強敵' },
  { id: 'minecraft:wither', label: 'ウィザー', category: 'ボス・強敵' },
  { id: 'minecraft:ender_dragon', label: 'エンダードラゴン', category: 'ボス・強敵' },
  { id: 'minecraft:wolf', label: 'オオカミ', category: '友好・中立' },
  { id: 'minecraft:cat', label: 'ネコ', category: '友好・中立' },
  { id: 'minecraft:cow', label: 'ウシ', category: '友好・中立' },
  { id: 'minecraft:pig', label: 'ブタ', category: '友好・中立' },
  { id: 'minecraft:sheep', label: 'ヒツジ', category: '友好・中立' },
  { id: 'minecraft:chicken', label: 'ニワトリ', category: '友好・中立' },
  { id: 'minecraft:horse', label: 'ウマ', category: '友好・中立' },
  { id: 'minecraft:axolotl', label: 'ウーパールーパー', category: '友好・中立' },
  { id: 'minecraft:allay', label: 'アレイ', category: '友好・中立' },
  { id: 'minecraft:sniffer', label: 'スニッファー', category: '友好・中立' },
];

/** 代表的なバイオームプリセット */
export const BIOME_PRESETS: readonly ResourcePreset[] = [
  { id: 'minecraft:cherry_grove', label: 'サクラの林', category: 'オーバーワールド' },
  { id: 'minecraft:pale_garden', label: 'ペールガーデン', category: 'オーバーワールド' },
  { id: 'minecraft:deep_dark', label: 'ディープダーク', category: '洞窟' },
  { id: 'minecraft:lush_caves', label: '繁茂した洞窟', category: '洞窟' },
  { id: 'minecraft:dripstone_caves', label: '鍾乳洞', category: '洞窟' },
  { id: 'minecraft:sulfur_caves', label: '硫黄の洞窟 (26.2+)', category: '洞窟' },
  { id: 'minecraft:dappled_forest', label: 'まだらの森 (26.3+)', category: 'オーバーワールド' },
  { id: 'minecraft:ice_caves', label: '氷の洞窟 (26.4+)', category: '洞窟' },
  { id: 'minecraft:mushroom_fields', label: 'キノコ島', category: 'レア' },
  { id: 'minecraft:ice_spikes', label: '氷樹', category: '寒冷' },
  { id: 'minecraft:badlands', label: '荒野', category: '乾燥' },
  { id: 'minecraft:bamboo_jungle', label: '竹林', category: '温暖' },
  { id: 'minecraft:mangrove_swamp', label: 'マングローブの沼', category: '湿地' },
  { id: 'minecraft:meadow', label: '草地', category: '山岳' },
  { id: 'minecraft:jagged_peaks', label: '尖った山頂', category: '山岳' },
  { id: 'minecraft:crimson_forest', label: '真紅の森', category: 'ネザー' },
  { id: 'minecraft:warped_forest', label: '歪んだ森', category: 'ネザー' },
  { id: 'minecraft:soul_sand_valley', label: 'ソウルサンドの谷', category: 'ネザー' },
  { id: 'minecraft:basalt_deltas', label: '玄武岩の三角州', category: 'ネザー' },
  { id: 'minecraft:end_highlands', label: 'エンドの高地', category: 'エンド' },
];

/** ディメンションプリセット */
export const DIMENSION_PRESETS: readonly ResourcePreset[] = [
  { id: 'minecraft:overworld', label: 'オーバーワールド', category: 'ディメンション' },
  { id: 'minecraft:the_nether', label: 'ネザー', category: 'ディメンション' },
  { id: 'minecraft:the_end', label: 'ジ・エンド', category: 'ディメンション' },
];

/** 達成条件テンプレートの日本語ラベル定義 */
export const CONDITION_KIND_META: ReadonlyArray<{
  kind: ConditionTemplate['kind'];
  label: string;
  description: string;
}> = [
  { kind: 'obtain_item', label: 'アイテムを入手する', description: '指定アイテム（またはタグ）を所持数以上で入手' },
  { kind: 'kill_entity', label: 'モブを倒す', description: '指定した敵・モブを討伐' },
  { kind: 'visit_biome', label: 'バイオームを訪れる', description: '指定したバイオームに到達' },
  { kind: 'consume_item', label: '食べる・飲む', description: '食料やポーションを消費' },
  { kind: 'place_block', label: 'ブロックを設置する', description: '指定ブロックをワールドに配置' },
  { kind: 'change_dimension', label: 'ディメンション移動', description: 'ネザーやジ・エンド等へ移動' },
  { kind: 'craft_recipe', label: 'レシピをクラフト', description: '作業台等で指定レシピを作成' },
  { kind: 'villager_trade', label: '村人と取引する', description: '村人との取引（アイテム指定可）' },
  { kind: 'breed_animal', label: '動物を繁殖させる', description: '動物の繁殖（種類指定可）' },
  { kind: 'tame_animal', label: '動物を手懐ける', description: 'オオカミやネコ等の手懐け' },
  { kind: 'impossible', label: '手動・コマンド達成', description: '運営の /advancement grant でのみ達成' },
  { kind: 'raw', label: 'Raw JSON 条件 (上級)', description: '任意の Minecraft トリガーと conditions を直接記述' },
];

/**
 * 指定された条件種別に対する安全なデフォルト ConditionTemplate を生成します。
 */
export function createDefaultCondition(kind: ConditionTemplate['kind'], key: string): ConditionTemplate {
  switch (kind) {
    case 'obtain_item':
      return { key, kind: 'obtain_item', item: 'minecraft:diamond', minCount: 1 };
    case 'kill_entity':
      return { key, kind: 'kill_entity', entity: 'minecraft:zombie' };
    case 'visit_biome':
      return { key, kind: 'visit_biome', biome: 'minecraft:cherry_grove' };
    case 'consume_item':
      return { key, kind: 'consume_item', item: 'minecraft:golden_apple' };
    case 'place_block':
      return { key, kind: 'place_block', block: 'minecraft:beacon' };
    case 'change_dimension':
      return { key, kind: 'change_dimension', toDimension: 'minecraft:the_nether' };
    case 'craft_recipe':
      return { key, kind: 'craft_recipe', recipe: 'minecraft:diamond_pickaxe' };
    case 'villager_trade':
      return { key, kind: 'villager_trade' };
    case 'breed_animal':
      return { key, kind: 'breed_animal' };
    case 'tame_animal':
      return { key, kind: 'tame_animal' };
    case 'impossible':
      return { key, kind: 'impossible' };
    case 'raw':
      return { key, kind: 'raw', trigger: 'minecraft:slept_in_bed', conditions: {} };
  }
}
