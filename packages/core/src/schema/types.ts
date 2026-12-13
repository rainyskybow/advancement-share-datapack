/**
 * 共通プロジェクトスキーマ（advancement-project.json）の TypeScript 型定義。
 * Web GUI・CLI・AIスキル（SKILL.md）のすべてで共通利用します。
 */

/** サポート対象の Minecraft Java Edition バージョン文字列 */
export type SupportedMinecraftVersion =
  | '1.21.6'
  | '1.21.7'
  | '1.21.8'
  | '1.21.9'
  | '1.21.10'
  | '1.21.11'
  | '26.1'
  | '26.1.2'
  | '26.2'
  | '26.3'
  | '26.4';

/** バニラ進捗の5カテゴリ識別子 */
export type VanillaCategoryKey = 'story' | 'nether' | 'end' | 'adventure' | 'husbandry';

/** 進捗ノードのフレーム形状 */
export type AdvancementFrame = 'task' | 'goal' | 'challenge';

/** 複数条件の判定モード */
export type RequirementMode = 'all' | 'any' | 'custom';

/** GUI表示言語 */
export type GuiLanguage = 'ja_jp' | 'en_us';

/** 生成データパックの基本メタ情報 */
export interface PackConfig {
  /** データパックの表示名（改行不可） */
  name: string;
  /** データパックの名前空間（英小文字・数字・アンダースコア・ハイフン、minecraft 不可） */
  namespace: string;
  /** pack.mcmeta へ書き出す説明文（改行不可） */
  description: string;
  /** ビルド対象の Minecraft Java Edition バージョン */
  targetVersion: SupportedMinecraftVersion;
}

/** バニラ進捗カテゴリ別の監視有効化設定 */
export interface VanillaCategorySettings {
  story: boolean;
  nether: boolean;
  end: boolean;
  adventure: boolean;
  husbandry: boolean;
}

/** ゲーム内GUIおよび進捗共有機能の動作設定 */
export interface ShareSettings {
  /** 非OPプレイヤー操作用の /trigger スコアボード目標名（最大16文字） */
  triggerName: string;
  /** 誰かが達成した進捗を全プレイヤーの L キー進捗へ自動付与する初期設定 */
  syncToPlayers: boolean;
  /** サーバー初回達成時に全体チャット通知を行う初期設定 */
  notifyFirstClear: boolean;
  /** ポーズ画面（Esc）への専用ボタン登録（#minecraft:pause_screen_additions、既定 true） */
  enablePauseScreenButton: boolean;
  /** Quick Actions キー（G キー、#minecraft:quick_actions）への登録（既定 false） */
  enableQuickActionsKey: boolean;
  /** データパックGUIの表示言語 */
  language: GuiLanguage;
  /** カテゴリ進捗一覧の1ページあたり表示件数（4 - 12） */
  pageSize: number;
  /** 分散ポーリングで1tickあたりに判定する進捗件数（1 - 32） */
  pollBatchSize: number;
  /** バニラ進捗カテゴリごとの監視有効化設定 */
  vanillaCategories: VanillaCategorySettings;
}

/** 宣言的条件テンプレート（バージョン差分をコアエンジンが自動変換） */
export type ConditionTemplate =
  | {
      key: string;
      kind: 'obtain_item';
      /** 対象アイテムIDまたはタグ（例: minecraft:diamond / #minecraft:logs） */
      item: string;
      /** 最低所持数（省略時は1以上） */
      minCount?: number;
    }
  | {
      key: string;
      kind: 'kill_entity';
      /** 討伐対象エンティティIDまたはタグ（例: minecraft:blaze） */
      entity: string;
    }
  | {
      key: string;
      kind: 'visit_biome';
      /** 訪問対象バイオームIDまたはタグ（例: minecraft:cherry_grove） */
      biome: string;
    }
  | {
      key: string;
      kind: 'consume_item';
      /** 消費対象アイテムIDまたはタグ（例: minecraft:golden_apple） */
      item: string;
    }
  | {
      key: string;
      kind: 'place_block';
      /** 設置対象ブロックIDまたはタグ（例: minecraft:beacon） */
      block: string;
    }
  | {
      key: string;
      kind: 'change_dimension';
      /** 移動先ディメンションID（例: minecraft:the_nether） */
      toDimension: string;
    }
  | {
      key: string;
      kind: 'craft_recipe';
      /** クラフト対象レシピID（例: minecraft:diamond_pickaxe） */
      recipe: string;
    }
  | {
      key: string;
      kind: 'villager_trade';
      /** 取引対象アイテムIDまたはタグ（省略時は任意の取引） */
      item?: string;
    }
  | {
      key: string;
      kind: 'breed_animal';
      /** 繁殖対象エンティティIDまたはタグ（省略時は任意の動物） */
      entity?: string;
    }
  | {
      key: string;
      kind: 'tame_animal';
      /** 手懐け対象エンティティIDまたはタグ（省略時は任意の動物） */
      entity?: string;
    }
  | {
      key: string;
      kind: 'impossible';
    }
  | {
      key: string;
      kind: 'raw';
      /** 上級者向け: 生の Minecraft トリガーID */
      trigger: string;
      /** 上級者向け: 生の conditions オブジェクト */
      conditions?: Record<string, unknown>;
    };

/** オリジナル進捗達成時の報酬設定 */
export interface AdvancementReward {
  /** 付与する経験値量 */
  experience?: number;
  /** 内部報酬関数で give 付与するアイテム一覧 */
  items?: Array<{
    id: string;
    count: number;
  }>;
  /** 達成時に実行する追加コマンド一覧（先頭スラッシュなし・改行不可） */
  commands?: string[];
}

/** Web GUI ツリーエディタ上のノード表示座標 */
export interface EditorPosition {
  x: number;
  y: number;
}

/** オリジナル進捗タブ配下の個別進捗ノード */
export interface CustomAdvancementNode {
  /** タブ内で一意なノードID（root 不可） */
  id: string;
  /** 親ノードID（タブ直下は "root"、子ノードは同一タブ内の他ノードID） */
  parentId: string;
  /** 進捗タイトル（改行不可） */
  title: string;
  /** 進捗説明文（改行不可） */
  description: string;
  /** 進捗アイコンのアイテムID */
  icon: string;
  /** フレーム形状 */
  frame: AdvancementFrame;
  /** トースト通知を表示するか */
  showToast: boolean;
  /** バニラチャット通知を表示するか */
  announceToChat: boolean;
  /** 未達成時に L キー画面で非表示にするか */
  hidden: boolean;
  /** 達成条件配列（1件以上必須） */
  criteria: ConditionTemplate[];
  /** 複数条件の判定方式 */
  requirementMode: RequirementMode;
  /** requirementMode が custom の場合の Minecraft requirements 2次元配列 */
  requirements?: string[][];
  /** 達成時報酬（任意） */
  rewards?: AdvancementReward;
  /** Web GUI エディタ上の配置座標（任意） */
  editorPosition?: EditorPosition;
}

/** オリジナル進捗タブ（Lキー画面の1ルート進捗タブおよびGUIの1カテゴリに対応） */
export interface CustomTab {
  /** タブ固有ID */
  id: string;
  /** タブおよびルート進捗のタイトル */
  title: string;
  /** タブおよびルート進捗の説明文 */
  description: string;
  /** ルート進捗のアイコンアイテムID */
  icon: string;
  /** ルート進捗の背景アセットID（.png 拡張子なし） */
  background: string;
  /** 配下のオリジナル進捗ノード配列 */
  nodes: CustomAdvancementNode[];
}

/** 外部データパックから取り込んだ個別進捗のメタデータ */
export interface ExternalAdvancementEntry {
  /** 元の外部データパックにおける進捗リソースID */
  advancementId: string;
  /** 表示タイトル（フォールバック文字列） */
  title: string;
  /** 翻訳キーが存在する場合のキー（任意） */
  titleTranslateKey?: string;
  /** 表示説明文（フォールバック文字列） */
  description: string;
  /** 説明文の翻訳キーが存在する場合のキー（任意） */
  descriptionTranslateKey?: string;
  /** アイコンアイテムID */
  icon: string;
  /** フレーム形状 */
  frame: AdvancementFrame;
}

/** 外部データパックZIPから取り込んだカテゴリ定義 */
export interface ExternalPackConfig {
  /** 外部パックカテゴリID */
  id: string;
  /** GUI上のカテゴリ表示名 */
  name: string;
  /** 監視対象とする進捗エントリ配列 */
  entries: ExternalAdvancementEntry[];
}

/** 共通プロジェクトスキーマのルート型 */
export interface AdvancementProject {
  schemaVersion: '1.0.0';
  pack: PackConfig;
  settings: ShareSettings;
  customTabs: CustomTab[];
  externalPacks: ExternalPackConfig[];
}

/** バリデーションエラーコード一覧 */
export type ValidationErrorCode =
  | 'INVALID_ROOT_TYPE'
  | 'INVALID_SCHEMA_VERSION'
  | 'UNSUPPORTED_MC_VERSION'
  | 'INVALID_NAMESPACE'
  | 'INVALID_TRIGGER_NAME'
  | 'INVALID_RESOURCE_ID'
  | 'INVALID_NODE_ID'
  | 'DUPLICATE_TAB_ID'
  | 'DUPLICATE_NODE_ID'
  | 'MISSING_ROOT_BACKGROUND'
  | 'FORBIDDEN_CHILD_BACKGROUND'
  | 'MISSING_PARENT_NODE'
  | 'CYCLIC_PARENT_REFERENCE'
  | 'EMPTY_CRITERIA'
  | 'DUPLICATE_CRITERION_KEY'
  | 'REQUIREMENTS_MISMATCH'
  | 'UNSAFE_TEXT_NEWLINE'
  | 'INVALID_SETTING_RANGE'
  | 'INVALID_COMMAND_SYNTAX'
  | 'INVALID_FIELD_TYPE'
  | 'DUPLICATE_EXTERNAL_ADVANCEMENT'
  | 'NO_TRACKED_ADVANCEMENTS';

/** 個別の検証メッセージ（エラーまたは警告） */
export interface ValidationIssue {
  severity: 'error' | 'warning';
  code: ValidationErrorCode;
  /** 問題箇所のJSONパス（例: customTabs[0].nodes[1].parentId） */
  path: string;
  /** ユーザー・AI向けの日本語説明メッセージ */
  message: string;
}

/** バリデーション結果 */
export interface ValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}
