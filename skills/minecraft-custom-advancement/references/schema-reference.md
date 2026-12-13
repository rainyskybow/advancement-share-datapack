# 共通プロジェクトスキーマ詳細リファレンス

対象スキーマバージョン: `1.0.0`
正式 JSON Schema: `packages/core/schemas/advancement-project.schema.json`

## 1. トップレベル構造

| フィールド | 型 | 必須 | 説明 |
| :--- | :--- | :---: | :--- |
| `schemaVersion` | `"1.0.0"` | 必須 | 現行固定値 `"1.0.0"` |
| `pack` | `PackConfig` | 必須 | パック名・名前空間・説明・対象Minecraftバージョン |
| `settings` | `ShareSettings` | 必須 | GUI起動導線・共有同期・言語・ページ件数・バニラ監視対象 |
| `customTabs` | `CustomTab[]` | 必須 | オリジナル進捗タブ配列（最大32件、0件可） |
| `externalPacks` | `ExternalPackConfig[]` | 必須 | 外部ZIPから取り込んだ進捗カテゴリ配列（最大32件、0件可） |

## 2. `pack` フィールド仕様

| フィールド | 制約 | 例 |
| :--- | :--- | :--- |
| `name` | 1-64文字・改行不可 | `"サーバー共有進捗パック"` |
| `namespace` | `^[a-z0-9_-]{2,32}$`（`minecraft` 不可） | `"adv_share"` |
| `description` | 1-200文字・改行不可 | `"サーバー全員で達成進捗を共有閲覧できるデータパック"` |
| `targetVersion` | `1.21.6` - `26.4` の11種いずれか | `"26.4"` |

## 3. `settings` フィールド仕様

| フィールド | 型・範囲 | 既定値 | 説明 |
| :--- | :--- | :---: | :--- |
| `triggerName` | `^[a-z0-9_.-]{1,16}$` | `"adv_share"` | `/trigger` 用スコアボード目標名 |
| `syncToPlayers` | `boolean` | `true` | `L` キー進捗の全員自動付与の初期設定 |
| `notifyFirstClear` | `boolean` | `true` | 初回達成時の全体チャット通知の初期設定 |
| `enablePauseScreenButton` | `boolean` | `true` | ポーズ画面（`Esc`）への専用ボタン登録 |
| `enableQuickActionsKey` | `boolean` | `false` | `G` キー（Quick Actions）への登録（任意オプション） |
| `language` | `"ja_jp"` \| `"en_us"` | `"ja_jp"` | ゲーム内GUIラベルの表示言語 |
| `pageSize` | 整数 `4` - `12` | `8` | カテゴリ進捗一覧の1ページあたり表示件数 |
| `pollBatchSize` | 整数 `1` - `32` | `8` | 1tickあたりの分散ポーリング判定件数 |
| `vanillaCategories` | 5ブール値オブジェクト | 全 `true` | `story`, `nether`, `end`, `adventure`, `husbandry` の有効/無効 |

## 4. 代表的なバリデーションエラーコードと修正方法

| エラーコード | 原因 | 修正方法 |
| :--- | :--- | :--- |
| `INVALID_SCHEMA_VERSION` | `schemaVersion` が `"1.0.0"` でない | `"schemaVersion": "1.0.0"` を設定する |
| `UNSUPPORTED_MC_VERSION` | `pack.targetVersion` が対応範囲外 | `"1.21.6"` - `"26.4"` のいずれかを指定する |
| `INVALID_NAMESPACE` | 大文字・記号・`"minecraft"` の指定 | 英小文字・数字・`_`・`-` の2-32文字へ変更する |
| `MISSING_ROOT_BACKGROUND` | タブの `background` 欠落または `.png` 付き | `"minecraft:gui/advancements/backgrounds/adventure"` 等へ修正する |
| `FORBIDDEN_CHILD_BACKGROUND` | `nodes[]` 要素に `background` を記載 | 子ノードから `background` キーを削除する |
| `MISSING_PARENT_NODE` | 存在しない `parentId` を指定 | `"root"` または同一タブ内に存在する別ノード `id` を指定する |
| `CYCLIC_PARENT_REFERENCE` | 親子関係がループしている | 循環している `parentId` を `"root"` 等の上位ノードへ修正する |
| `EMPTY_CRITERIA` | `criteria` が空配列 | 1件以上の条件オブジェクトを追加する |
| `DUPLICATE_CRITERION_KEY` | 同一ノード内で条件 `key` が重複 | 各条件に一意な `key` を割り当てる |
| `REQUIREMENTS_MISMATCH` | `custom` 時の `requirements` と `criteria` キー不一致 | すべての `criteria[].key` を過不足なく参照させるか `"all"` / `"any"` を使う |
| `UNSAFE_TEXT_NEWLINE` | テキストやコマンドに `\n` / `\r` が含まれる | 改行文字を除去して単一行にする |
| `INVALID_COMMAND_SYNTAX` | `rewards.commands` の先頭に `/` がある | 先頭の `/` を削除する |

## 5. 既存プロジェクトJSONへ進捗を追記する際のルール

- 既存の `pack`・`settings`・`externalPacks` および既存タブ・既存ノードはユーザーが明示的に変更を求めない限り保持する。
- 新規タブを追加する場合は既存の `customTabs[].id` および `externalPacks[].id` と重複しないIDを付ける。
- 既存タブへノードを追加する場合は、同一タブ内の `nodes[].id` と重複しないIDを付け、適切な `parentId`（既存ノードIDまたは `"root"`）へ接続する。
