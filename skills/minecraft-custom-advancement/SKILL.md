---
name: minecraft-custom-advancement
description: Minecraft Java Edition (1.21.6 - 26.4) の共有進捗GUIデータパックおよびオリジナル進捗を自然言語から設計・共通プロジェクトJSON生成・厳密検証・ZIPビルドするためのスキル。ユーザーが「オリジナルの進捗を作りたい」「〇〇を達成する進捗ツリーを追加したい」「共有進捗データパックを作成・編集したい」と依頼した際に使用する。
license: MIT
compatibility: Node.js 20+ (CLI自動検証・ZIPビルド時)。コマンド実行環境のないチャットAI単体でも、本ファイルのみで共通プロジェクトJSONの生成が可能。
metadata:
  author: rainyskybow
  repository: https://github.com/rainyskybow/advancement-share-datapack
  schemaVersion: "1.0.0"
  supportedMinecraftVersions: "1.21.6 - 26.4"
  model: "Gemini 4 Neon"
---

# Minecraft 共有進捗・オリジナル進捗作成スキル (`minecraft-custom-advancement`)

このスキルは、Minecraft Java Edition（`1.21.6` - `26.4`）のサーバー向け共有進捗GUIデータパックおよびオリジナル進捗ツリーを、ユーザーの自然言語の要望から正確に作成・編集・ビルドするための手順書です。

生の Minecraft Advancement JSON や `.mcfunction` を手書きせず、必ず本プロジェクトの **共通プロジェクトJSON（`advancement-project.json`, `schemaVersion: "1.0.0"`）** を生成・編集してください。ターゲットバージョンごとの破壊的変更（`pack.mcmeta`、ゲームルール名、Predicate 3世代構文差）はビルドエンジンが自動変換します。

---

## 1. 実行環境に応じた2つの動作モード

### モードA: チャットAI単体モード（ChatGPT / Claude / Gemini Web等、コマンド実行不可の環境）
1. ユーザーの要望から対象バージョン（未指定時は `"26.4"`）、タブ構成、各オリジナル進捗ノード（親子関係・条件・報酬）を設計する。
2. 下の「2. 共通プロジェクトJSON必須構造」および「4. 絶対禁止事項」を厳守し、完全な `advancement-project.json` を **1つの JSON コードブロック** として出力する。
3. 出力の最後に、ユーザーへ「この JSON を Web GUI の『AI JSON インポート』へ貼り付けるか、`adv-share build` コマンドへ渡すとサーバー導入用 `.zip` が生成できます」と案内する。

### モードB: コーディングAIエージェントモード（Antigravity / Claude Code / Cursor / Codex 等）
1. 既存のプロジェクトJSONがあれば読み込み、なければ新規ファイル（例: `my-project.json`）を作成する。
2. ユーザーの要望を反映して `customTabs` や `settings` を編集・追記する。
3. 同梱スクリプトで検証を実行する:
   ```bash
   node skills/minecraft-custom-advancement/scripts/build-datapack.mjs validate <project.json>
   ```
4. バリデーションエラーが出た場合はエラーコードとパスを確認して JSON を修正し、エラー 0 件になるまで再検証する。
5. 検証通過後、データパック `.zip` をビルドする:
   ```bash
   node skills/minecraft-custom-advancement/scripts/build-datapack.mjs build <project.json> --out <output.zip>
   ```
6. 生成された `.zip` のパス、含まれる進捗数、およびサーバー導入手順（`world/datapacks/` へ配置して `/reload`）をユーザーへ報告する。

---

## 2. 共通プロジェクトJSON（`schemaVersion: "1.0.0"`）必須構造

```json
{
  "schemaVersion": "1.0.0",
  "pack": {
    "name": "パック表示名（改行不可・1-64文字）",
    "namespace": "adv_share",
    "description": "データパックの説明（改行不可・1-200文字）",
    "targetVersion": "26.4"
  },
  "settings": {
    "triggerName": "adv_share",
    "syncToPlayers": true,
    "notifyFirstClear": true,
    "enablePauseScreenButton": true,
    "enableQuickActionsKey": false,
    "language": "ja_jp",
    "pageSize": 8,
    "pollBatchSize": 8,
    "vanillaCategories": {
      "story": true,
      "nether": true,
      "end": true,
      "adventure": true,
      "husbandry": true
    }
  },
  "customTabs": [
    {
      "id": "my_quests",
      "title": "サーバー独自クエスト",
      "description": "このサーバー専用の進捗ツリー",
      "icon": "minecraft:nether_star",
      "background": "minecraft:gui/advancements/backgrounds/adventure",
      "nodes": [
        {
          "id": "first_diamond_stack",
          "parentId": "root",
          "title": "ダイヤ富豪",
          "description": "ダイヤモンドを64個同時に所持する",
          "icon": "minecraft:diamond_block",
          "frame": "goal",
          "showToast": true,
          "announceToChat": true,
          "hidden": false,
          "criteria": [
            {
              "key": "has_diamonds",
              "kind": "obtain_item",
              "item": "minecraft:diamond",
              "minCount": 64
            }
          ],
          "requirementMode": "all",
          "rewards": {
            "experience": 100
          }
        }
      ]
    }
  ],
  "externalPacks": []
}
```

### 対応 `targetVersion` 一覧
`"1.21.6"`, `"1.21.7"`, `"1.21.8"`, `"1.21.9"`, `"1.21.10"`, `"1.21.11"`, `"26.1"`, `"26.1.2"`, `"26.2"`, `"26.3"`, `"26.4"`（既定: `"26.4"`）

### `frame` の選び方
- `"task"`: 通常の進捗（四角い枠）
- `"goal"`: 中間目標・マイルストーン（角丸の枠）
- `"challenge"`: 高難度チャレンジ（トゲ付きの枠）

---

## 3. 自然言語から条件テンプレート（`ConditionTemplate`）への変換表

バージョン差分を安全に吸収するため、特別な理由がない限り `raw` ではなく以下の宣言的テンプレートを使用してください。

| ユーザーの自然言語要望の例 | `kind` | 必須・任意フィールド |
| :--- | :--- | :--- |
| 〇〇を入手する / 〇〇をN個集める | `"obtain_item"` | `key`, `item`（IDまたは `#タグ`）, 任意 `minCount`（1-2304） |
| 〇〇（モブ）を倒す | `"kill_entity"` | `key`, `entity`（例: `"minecraft:blaze"`） |
| 〇〇バイオームを訪れる | `"visit_biome"` | `key`, `biome`（例: `"minecraft:cherry_grove"`） |
| 〇〇を食べる / 飲む | `"consume_item"` | `key`, `item`（例: `"minecraft:golden_apple"`） |
| 〇〇ブロックを設置する | `"place_block"` | `key`, `block`（例: `"minecraft:beacon"` または `"#minecraft:logs"`） |
| ネザー / エンドへ行く | `"change_dimension"` | `key`, `toDimension`（`"minecraft:the_nether"` / `"minecraft:the_end"`） |
| 〇〇をクラフトする | `"craft_recipe"` | `key`, `recipe`（例: `"minecraft:diamond_pickaxe"`） |
| 村人と取引する | `"villager_trade"` | `key`, 任意 `item` |
| 動物を繁殖させる | `"breed_animal"` | `key`, 任意 `entity` |
| 動物を手懐ける | `"tame_animal"` | `key`, 任意 `entity` |
| 運営コマンドでのみ手動達成させる | `"impossible"` | `key` のみ |
| 上記以外の特殊条件（上級者向け） | `"raw"` | `key`, `trigger`, 任意 `conditions` |

### 複数条件の組み合わせ（`requirementMode`）
- すべて達成（AND）: `"requirementMode": "all"`
- いずれか1つ達成（OR）: `"requirementMode": "any"`
- 複雑な組み合わせ: `"requirementMode": "custom"` とし、`requirements` 2次元配列（外側AND・内側OR）で全 `criteria` キーを過不足なく指定する。

### 報酬（`rewards`、任意）
- `experience`: 整数（`0` - `100000`）
- `items`: `[{ "id": "minecraft:golden_apple", "count": 2 }]`（`count` は `1` - `64`、最大16件）
- `commands`: `["playsound minecraft:ui.toast.challenge_complete master @s"]`（先頭 `/` 禁止・改行禁止・最大16件）

---

## 4. 絶対禁止事項（生成エラー防止ルール）

以下はゲーム内読み込み失敗やバリデーションエラーの典型原因となるため、必ず避けてください。

1. **ルート進捗の `background` に `.png` を付けない**
   - 誤: `"minecraft:textures/gui/advancements/backgrounds/stone.png"`
   - 正: `"minecraft:gui/advancements/backgrounds/stone"`（または `"minecraft:block/stone_bricks"` 等）
2. **非ルートノード（`customTabs[].nodes[]`）に `background` を含めない**
3. **すべてのテキストおよびコマンドに改行文字（`\n` / `\r`）を入れない**
   - 動的 Dialog マクロ展開破綻およびコマンドインジェクション防止のため禁止。
4. **`rewards.commands` の先頭に `/` を付けない**
   - 誤: `"/give @s minecraft:diamond 1"`
   - 正: `"give @s minecraft:diamond 1"`（または `rewards.items` を使用）
5. **識別子の文字種規約を守る**
   - `pack.namespace`: `^[a-z0-9_-]{2,32}$`（`"minecraft"` は禁止）
   - `settings.triggerName`: `^[a-z0-9_.-]{1,16}$`
   - `customTabs[].id`: `^[a-z0-9_-]{1,32}$`（重複禁止）
   - `nodes[].id`: `^[a-z0-9_-]{1,48}$`（`"root"` は禁止、同一タブ内で重複禁止）
   - `criteria[].key`: `^[a-z0-9_-]{1,48}$`（同一ノード内で重複禁止）
6. **親ノード参照（`parentId`）の整合性を保つ**
   - タブ直下の子ノードは `"parentId": "root"`。
   - 他のノードの子にする場合は同一タブ内の既存ノード `id` を指定し、循環参照（A -> B -> A）を作らない。
7. **GUI 起動設定の既定値を尊重する**
   - ポーズ画面（`Esc`）の専用ボタンが標準（`"enablePauseScreenButton": true`）。
   - `G` キー（Quick Actions）はユーザーから明示指定がない限り `"enableQuickActionsKey": false` とする。
8. **絵文字を使用しない**
   - 本プロジェクトのドキュメント・進捗テキストでは絵文字を使用せず、プレーンテキストで簡潔に記述する。

---

## 5. 出力前セルフチェックリスト

JSON を出力または保存する前に、以下を必ず確認してください。

- [ ] `schemaVersion` が `"1.0.0"` であり、必須5キー（`schemaVersion`, `pack`, `settings`, `customTabs`, `externalPacks`）がすべて揃っているか
- [ ] 全 `customTabs[].background` に `.png` が含まれていないか、かつ `nodes[]` に `background` が混入していないか
- [ ] 全 `nodes[]` の `parentId` が `"root"` または同一タブ内の別ノード `id` を指し、循環参照がないか
- [ ] 全 `nodes[]` に 1 件以上の `criteria` があり、条件キー重複や `requirements` 不一致がないか
- [ ] 全アイテム・エンティティ・バイオーム・ブロック・レシピIDが名前空間付き（例: `minecraft:diamond`）であるか
- [ ] 文字列やコマンドに改行文字・先頭 `/` が含まれていないか

---

## 6. 詳細リファレンス

より詳細な仕様や多数の記述例が必要な場合は、以下のリファレンスを参照してください。

- [references/schema-reference.md](./references/schema-reference.md) — 全フィールド詳細・エラーコード一覧・既存JSON追記手順
- [references/triggers-catalog.md](./references/triggers-catalog.md) — 全12種条件テンプレート完全例・代表的Minecraft ID集
- [references/version-notes.md](./references/version-notes.md) — `1.21.6` - `26.4` のバージョン差分・`raw` 条件記述時の注意点
