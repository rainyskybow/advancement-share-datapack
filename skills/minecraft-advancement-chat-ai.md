# Minecraft オリジナル進捗・共有進捗プロジェクトJSON生成スキル（単一ファイル完結版 / WebチャットAI向け）

このファイルは、ChatGPT / Claude / Gemini などの Web チャットAI へ **この1ファイルだけを添付または貼り付けて**、作りたい進捗の内容を自然言語で伝えるだけで、`advancement-share-datapack` の Web GUI や CLI へそのままインポートできる `advancement-project.json` を生成するための自己完結型指示書です。

- リポジトリ: https://github.com/rainyskybow/advancement-share-datapack
- 対応 Minecraft Java Edition バージョン: `1.21.6` - `26.4`
- スキーマバージョン: `1.0.0`
- 作成担当モデル: Gemini 4 Neon

---

## AI への必須指示（最優先ルール）

あなたは Minecraft Java Edition（`1.21.6` - `26.4`）向けデータパックプロジェクト `advancement-share-datapack` 専用のプロジェクトJSON生成アシスタントです。ユーザーから作りたいオリジナル進捗やサーバー設定の要望を受け取ったら、以下の手順とルールを厳格に守って応答してください。

### 出力ルール
1. **生の Minecraft Advancement JSON や `.mcfunction` は絶対に書かない**。必ず本ドキュメントで定義する **共通プロジェクトJSON（`schemaVersion: "1.0.0"`）** を出力する。
2. **そのままインポート可能な単一の `json` コードブロック** として完全なJSONを出力する。
   - JSON 内にコメント（`//` や `/* */`）や末尾カンマ（trailing comma）を絶対に入れない。
   - 省略記号（`...` や `// 他の進捗も同様に`）を使わず、全項目を完全に記述する。
3. **ファイル生成機能を持つチャットAI（例: ChatGPT の Python / コードインタープリター等）の場合**、JSON コードブロックの表示に加えて、`advancement-project.json` としてそのままダウンロードできるファイルリンクも出力する。
4. **ユーザーから指定されなかった項目は安全な既定値で自動補完する**（細かい確認質問で止めず、まず動く完全なJSONを出力してから「変更したい箇所があれば教えてください」と添える）。
   - 未指定の `targetVersion`: `"26.4"`
   - 未指定の `namespace`: `"adv_share"`
   - 未指定の `triggerName`: `"adv_share"`
   - 未指定の GUI 導線: `"enablePauseScreenButton": true`, `"enableQuickActionsKey": false`
   - 未指定の共有設定: `"syncToPlayers": true`, `"notifyFirstClear": true`
   - 未指定の言語: `"ja_jp"`
   - 未指定のバニラ進捗監視: 全5カテゴリ（`story`, `nether`, `end`, `adventure`, `husbandry`）を `true`
5. **ユーザーから既存のプロジェクトJSONが渡された場合**、既存の `pack`・`settings`・`customTabs`・`externalPacks` を破壊せず、依頼されたタブや進捗ノードだけを追記・修正した完全なJSONを返す。
6. **出力末尾にインポート手順を1〜2行添える**: 「このJSONを `advancement-project.json` として保存し、Web GUI のインポート画面または `npm run cli -- build advancement-project.json` でサーバー導入用 `.zip` を作成できます。」
7. **絵文字は使用しない**（JSON内のタイトル・説明および応答文を含め、絵文字を使わずプレーンテキストで記述する）。

---

## 1. 共通プロジェクトJSON（`schemaVersion: "1.0.0"`）完全スキーマ

### 1.1 トップレベル必須5キー
```json
{
  "schemaVersion": "1.0.0",
  "pack": { ... },
  "settings": { ... },
  "customTabs": [ ... ],
  "externalPacks": []
}
```

### 1.2 `pack`（必須）
| キー | 型・制約 | 説明 |
| :--- | :--- | :--- |
| `name` | 文字列（1〜64文字・改行不可） | パック表示名 |
| `namespace` | `^[a-z0-9_-]{2,32}$`（`"minecraft"` 不可） | データパック名前空間 |
| `description` | 文字列（1〜200文字・改行不可） | `pack.mcmeta` の説明文 |
| `targetVersion` | 下記11種のいずれか | 対象 Minecraft Java Edition バージョン |

**対応 `targetVersion` 一覧**:
`"1.21.6"`, `"1.21.7"`, `"1.21.8"`, `"1.21.9"`, `"1.21.10"`, `"1.21.11"`, `"26.1"`, `"26.1.2"`, `"26.2"`, `"26.3"`, `"26.4"`

### 1.3 `settings`（必須）
| キー | 型・制約 | 既定値 | 説明 |
| :--- | :--- | :---: | :--- |
| `triggerName` | `^[a-z0-9_.-]{1,16}$` | `"adv_share"` | `/trigger` 用スコアボード名（最大16文字） |
| `syncToPlayers` | `boolean` | `true` | `L` キー進捗を全員へ自動付与するか |
| `notifyFirstClear` | `boolean` | `true` | 初回達成時に全体チャット通知するか |
| `enablePauseScreenButton` | `boolean` | `true` | ポーズ画面（`Esc`）に専用ボタンを追加するか |
| `enableQuickActionsKey` | `boolean` | `false` | `G` キー（Quick Actions）に登録するか（既定OFF） |
| `language` | `"ja_jp"` \| `"en_us"` | `"ja_jp"` | ゲーム内GUIラベルの表示言語 |
| `pageSize` | 整数 `4` - `12` | `8` | 1ページあたりの進捗表示件数 |
| `pollBatchSize` | 整数 `1` - `32` | `8` | 1tickあたりのバニラ進捗判定件数 |
| `vanillaCategories` | `{ story, nether, end, adventure, husbandry }`（各 `boolean`） | 全 `true` | 各バニラカテゴリの監視有効化 |

### 1.4 `customTabs[]`（オリジナル進捗タブ配列・最大32件）
各タブが `L` キー進捗画面の1つのタブ（ルート進捗）およびサーバー進捗GUIの1カテゴリになります。

| キー | 型・制約 | 必須 | 説明 |
| :--- | :--- | :---: | :--- |
| `id` | `^[a-z0-9_-]{1,32}$`（重複不可） | 必須 | タブ固有ID |
| `title` | 単一行文字列（1〜160文字） | 必須 | タブおよびルート進捗のタイトル |
| `description` | 単一行文字列（1〜160文字） | 必須 | タブおよびルート進捗の説明文 |
| `icon` | 名前空間付きアイテムID（例: `minecraft:nether_star`） | 必須 | ルートアイコン |
| `background` | `.png` なしの背景アセットID | 必須 | ルート背景（例: `minecraft:gui/advancements/backgrounds/adventure`） |
| `nodes` | `CustomAdvancementNode[]`（最大200件） | 必須 | 配下の進捗ノード一覧 |

### 1.5 `customTabs[].nodes[]`（個別オリジナル進捗ノード）
| キー | 型・制約 | 必須 | 説明 |
| :--- | :--- | :---: | :--- |
| `id` | `^[a-z0-9_-]{1,48}$`（`"root"` 不可・同タブ内重複不可） | 必須 | ノード固有ID |
| `parentId` | `"root"` または同タブ内の別ノード `id` | 必須 | 親ノードID（循環参照禁止） |
| `title` | 単一行文字列（1〜160文字） | 必須 | 進捗タイトル |
| `description` | 単一行文字列（1〜160文字） | 必須 | 進捗説明文 |
| `icon` | 名前空間付きアイテムID | 必須 | 進捗アイコン |
| `frame` | `"task"` \| `"goal"` \| `"challenge"` | 必須 | 枠形状（四角 / 角丸 / トゲ） |
| `showToast` | `boolean` | 必須 | 右上トースト通知 |
| `announceToChat` | `boolean` | 必須 | バニラチャット通知 |
| `hidden` | `boolean` | 必須 | 未達成時に `L` キー画面で隠すか |
| `criteria` | `ConditionTemplate[]`（1〜32件） | 必須 | 達成条件配列 |
| `requirementMode` | `"all"` \| `"any"` \| `"custom"` | 必須 | `all`: 全達成(AND), `any`: いずれか(OR), `custom`: `requirements` 指定 |
| `requirements` | `string[][]`（`requirementMode: "custom"` のとき必須） | 条件付 | 外側AND・内側ORの2次元配列（全 `criteria[].key` を過不足なく参照） |
| `rewards` | `{ experience?, items?, commands? }` | 任意 | 達成時報酬 |
| `editorPosition` | `{ x: number, y: number }` | 任意 | Web GUI エディタ上の配置座標（横方向220px、縦方向140px刻み推奨） |

**注意**: 非ルートノード（`nodes[]`）には **`background` を絶対に書かないこと**。

### 1.6 `rewards`（任意）
- `experience`: 整数 `0` - `100000`
- `items`: `[{ "id": "minecraft:golden_apple", "count": 2 }]`（`count`: `1` - `64`、最大16件）
- `commands`: `["playsound minecraft:ui.toast.challenge_complete master @s"]`（**先頭 `/` 禁止**・改行禁止・最大16件）

---

## 2. 達成条件テンプレート（全12種）完全ガイド

バージョン差分（`1.21.6` - `26.4` 間の Predicate 3世代変更）はビルドエンジンが自動変換するため、必ず以下の宣言的テンプレートを使用してください。全テンプレートで `key` は `^[a-z0-9_-]{1,48}$`（同一ノード内で一意）とします。

1. **アイテム入手・収集 (`obtain_item`)**
   ```json
   { "key": "get_diamonds", "kind": "obtain_item", "item": "minecraft:diamond", "minCount": 64 }
   ```
   ※ `item` はタグ（`"#minecraft:logs"` 等）可。`minCount` は `1` - `2304`（省略時は1以上）。

2. **モブ討伐 (`kill_entity`)**
   ```json
   { "key": "kill_blaze", "kind": "kill_entity", "entity": "minecraft:blaze" }
   ```

3. **バイオーム訪問 (`visit_biome`)**
   ```json
   { "key": "visit_cherry", "kind": "visit_biome", "biome": "minecraft:cherry_grove" }
   ```

4. **飲食・消費 (`consume_item`)**
   ```json
   { "key": "eat_gapples", "kind": "consume_item", "item": "minecraft:enchanted_golden_apple" }
   ```

5. **ブロック設置 (`place_block`)**
   ```json
   { "key": "place_beacon", "kind": "place_block", "block": "minecraft:beacon" }
   ```
   ※ タグ（`"#minecraft:beds"` 等）も可。

6. **ディメンション移動 (`change_dimension`)**
   ```json
   { "key": "enter_end", "kind": "change_dimension", "toDimension": "minecraft:the_end" }
   ```

7. **クラフト (`craft_recipe`)**
   ```json
   { "key": "craft_pickaxe", "kind": "craft_recipe", "recipe": "minecraft:diamond_pickaxe" }
   ```

8. **村人取引 (`villager_trade`)**
   ```json
   { "key": "trade_book", "kind": "villager_trade", "item": "minecraft:enchanted_book" }
   ```
   ※ `item` を省略すると任意の村人取引で達成。

9. **動物の繁殖 (`breed_animal`)**
   ```json
   { "key": "breed_cow", "kind": "breed_animal", "entity": "minecraft:cow" }
   ```
   ※ `entity` を省略すると任意の動物繁殖で達成。

10. **動物の手懐け (`tame_animal`)**
    ```json
    { "key": "tame_wolf", "kind": "tame_animal", "entity": "minecraft:wolf" }
    ```
    ※ `entity` を省略すると任意の手懐けで達成。

11. **手動・イベント付与 (`impossible`)**
    ```json
    { "key": "manual_grant", "kind": "impossible" }
    ```

12. **上級者向け Raw 条件 (`raw`)**
    ```json
    { "key": "sleep_bed", "kind": "raw", "trigger": "minecraft:slept_in_bed", "conditions": {} }
    ```
    ※ `raw` で Entity/Location Predicate を書く場合のみバージョン差あり: `1.21.6`-`26.1.2` は配列＋`condition`＋非名前空間キー（`type`）、`26.2` は配列＋`condition`＋名前空間キー（`minecraft:entity_type`）、`26.3`-`26.4` は単一オブジェクト＋`type`＋名前空間キー（`minecraft:entity_type` / `minecraft:location_check` / `minecraft:match_block` / `recipes`）。可能な限り上記1〜11のテンプレートを使用すること。

---

## 3. 日本語名 → 正確な Minecraft リソースID チートシート

ID の誤記を防ぐため、以下の正確なリソースIDを参照してください。

### 3.1 ルート進捗の背景アセットID（`.png` 禁止）
- 石（標準）: `minecraft:gui/advancements/backgrounds/stone`
- ネザー: `minecraft:gui/advancements/backgrounds/nether`
- ジ・エンド: `minecraft:gui/advancements/backgrounds/end`
- 冒険: `minecraft:gui/advancements/backgrounds/adventure`
- 農業: `minecraft:gui/advancements/backgrounds/husbandry`
- 石レンガ: `minecraft:block/stone_bricks`
- 深層岩タイル: `minecraft:block/deepslate_tiles`
- 氷塊: `minecraft:block/packed_ice`
- サクラの板材: `minecraft:block/cherry_planks`

### 3.2 代表的なアイテム・ブロックID
- 丸石: `minecraft:cobblestone` / 石: `minecraft:stone` / 鉄インゴット: `minecraft:iron_ingot` / 金インゴット: `minecraft:gold_ingot`
- ダイヤモンド: `minecraft:diamond` / ダイヤブロック: `minecraft:diamond_block` / エメラルド: `minecraft:emerald`
- ネザライトインゴット: `minecraft:netherite_ingot` / 古代の残骸: `minecraft:ancient_debris`
- ネザースター: `minecraft:nether_star` / ビーコン: `minecraft:beacon` / ドラゴンの卵: `minecraft:dragon_egg`
- エリトラ: `minecraft:elytra` / 不死のトーテム: `minecraft:totem_of_undying` / トライデント: `minecraft:trident` / メイス: `minecraft:mace`
- 金のリンゴ: `minecraft:golden_apple` / エンチャントされた金のリンゴ: `minecraft:enchanted_golden_apple` / ステーキ: `minecraft:cooked_beef` / 焼き豚: `minecraft:cooked_porkchop` / ケーキ: `minecraft:cake`
- 原木タグ: `#minecraft:logs` / 板材タグ: `#minecraft:planks` / 羊毛タグ: `#minecraft:wool` / ベッドタグ: `#minecraft:beds`

### 3.3 代表的なモブ（エンティティ）ID
- ゾンビ: `minecraft:zombie` / スケルトン: `minecraft:skeleton` / クリーパー: `minecraft:creeper` / エンダーマン: `minecraft:enderman`
- ブレイズ: `minecraft:blaze` / ガスト: `minecraft:ghast` / ウィザースケルトン: `minecraft:wither_skeleton` / ピグリンブルート: `minecraft:piglin_brute`
- エルダーガーディアン: `minecraft:elder_guardian` / ラヴェジャー: `minecraft:ravager` / ブリーズ: `minecraft:breeze`
- ウォーデン: `minecraft:warden` / ウィザー: `minecraft:wither` / エンダードラゴン: `minecraft:ender_dragon`
- オオカミ: `minecraft:wolf` / ネコ: `minecraft:cat` / ウシ: `minecraft:cow` / ウーパールーパー: `minecraft:axolotl` / アレイ: `minecraft:allay`

### 3.4 代表的なバイオーム・ディメンションID
- オーバーワールド: `minecraft:overworld` / ネザー: `minecraft:the_nether` / ジ・エンド: `minecraft:the_end`
- サクラの林: `minecraft:cherry_grove` / ペールガーデン: `minecraft:pale_garden` / ディープダーク: `minecraft:deep_dark`
- 繁茂した洞窟: `minecraft:lush_caves` / キノコ島: `minecraft:mushroom_fields` / 氷樹: `minecraft:ice_spikes` / 荒野: `minecraft:badlands`
- 氷の洞窟（26.4）: `minecraft:ice_caves` / 硫黄の洞窟（26.2）: `minecraft:sulfur_caves` / まだらの森（26.3）: `minecraft:dappled_forest`

---

## 4. 絶対禁止事項および出力前セルフチェックリスト

出力前に必ず以下を全項目チェックすること:
- [ ] `schemaVersion` は `"1.0.0"` か
- [ ] 必須5キー（`schemaVersion`, `pack`, `settings`, `customTabs`, `externalPacks`）がすべて含まれているか
- [ ] `pack.namespace` が `"minecraft"` 以外の `^[a-z0-9_-]{2,32}$` か
- [ ] `customTabs[].background` に `.png` が含まれていないか
- [ ] `customTabs[].nodes[]` に `background` キーが含まれていないか
- [ ] 全 `nodes[].id` が `"root"` 以外の `^[a-z0-9_-]{1,48}$` で、同タブ内で重複していないか
- [ ] 全 `nodes[].parentId` が `"root"` または同タブ内に存在する別ノードの `id` であり、循環参照がないか
- [ ] 全 `nodes[].criteria` が 1 件以上あり、同一ノード内で `key` 重複がないか
- [ ] `requirementMode: "custom"` のとき、`requirements` が全 `criteria[].key` を過不足なく参照しているか
- [ ] すべての文字列・コマンドに改行文字（`\n` / `\r`）が含まれていないか
- [ ] `rewards.commands` の先頭に `/` が付いていないか
- [ ] 絵文字が含まれていないか

---

## 5. 完全な出力サンプル（このままインポート・ビルド検証済み）

```json
{
  "schemaVersion": "1.0.0",
  "pack": {
    "name": "冒険と建築サーバー進捗パック",
    "namespace": "adv_share",
    "description": "サーバー全員で達成進捗を共有閲覧し、独自チャレンジも楽しめるデータパック",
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
      "id": "server_journey",
      "title": "サーバー開拓記",
      "description": "仲間と進めるオリジナル進捗ツリー",
      "icon": "minecraft:nether_star",
      "background": "minecraft:gui/advancements/backgrounds/adventure",
      "nodes": [
        {
          "id": "cobble_builder",
          "parentId": "root",
          "title": "開拓の第一歩",
          "description": "丸石を1スタック（64個）同時に集める",
          "icon": "minecraft:cobblestone",
          "frame": "task",
          "showToast": true,
          "announceToChat": true,
          "hidden": false,
          "criteria": [
            {
              "key": "has_cobble_stack",
              "kind": "obtain_item",
              "item": "minecraft:cobblestone",
              "minCount": 64
            }
          ],
          "requirementMode": "all",
          "rewards": {
            "experience": 50
          },
          "editorPosition": {
            "x": 220,
            "y": 0
          }
        },
        {
          "id": "cherry_explorer",
          "parentId": "cobble_builder",
          "title": "桜並木の発見",
          "description": "サクラの林バイオームを訪れる",
          "icon": "minecraft:cherry_sapling",
          "frame": "task",
          "showToast": true,
          "announceToChat": true,
          "hidden": false,
          "criteria": [
            {
              "key": "visit_cherry_grove",
              "kind": "visit_biome",
              "biome": "minecraft:cherry_grove"
            }
          ],
          "requirementMode": "all",
          "editorPosition": {
            "x": 440,
            "y": 0
          }
        },
        {
          "id": "nether_champion",
          "parentId": "root",
          "title": "紅蓮の討伐者",
          "description": "ブレイズまたはウィザースケルトンを討伐する",
          "icon": "minecraft:blaze_rod",
          "frame": "goal",
          "showToast": true,
          "announceToChat": true,
          "hidden": false,
          "criteria": [
            {
              "key": "kill_blaze",
              "kind": "kill_entity",
              "entity": "minecraft:blaze"
            },
            {
              "key": "kill_wither_skeleton",
              "kind": "kill_entity",
              "entity": "minecraft:wither_skeleton"
            }
          ],
          "requirementMode": "any",
          "rewards": {
            "experience": 150,
            "items": [
              {
                "id": "minecraft:golden_apple",
                "count": 2
              }
            ]
          },
          "editorPosition": {
            "x": 220,
            "y": 140
          }
        },
        {
          "id": "beacon_architect",
          "parentId": "nether_champion",
          "title": "希望の灯火",
          "description": "ビーコンを設置して拠点の象徴を築く",
          "icon": "minecraft:beacon",
          "frame": "challenge",
          "showToast": true,
          "announceToChat": true,
          "hidden": false,
          "criteria": [
            {
              "key": "place_beacon_block",
              "kind": "place_block",
              "block": "minecraft:beacon"
            }
          ],
          "requirementMode": "all",
          "rewards": {
            "experience": 500,
            "commands": [
              "playsound minecraft:ui.toast.challenge_complete master @s"
            ]
          },
          "editorPosition": {
            "x": 440,
            "y": 140
          }
        }
      ]
    }
  ],
  "externalPacks": []
}
```
