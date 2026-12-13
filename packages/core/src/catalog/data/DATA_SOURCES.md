# データ出典・参照リポジトリ情報

本ディレクトリに格納されている公式バニラ進捗カタログおよびバージョンプロファイルデータの作成元、ならびに設計参照元リポジトリを以下の通り明記します。

## 1. バニラ進捗カタログ・バージョンプロファイルのデータ作成元

- **リポジトリ**: `misode/mcmeta`
- **URL**: https://github.com/misode/mcmeta
- **参照したブランチ / タグ**:
  - `1.21.6-summary` / `1.21.7-summary` / `1.21.8-summary` / `1.21.9-summary` / `1.21.10-summary` / `1.21.11-summary`
  - `26.1-summary` / `26.1.2-summary` / `26.2-summary` / `26.3-summary` / `26.4-summary`
- **参照ファイル**:
  - `version.json`（各バージョンの `data_pack_version` / `data_pack_version_minor` 算出元）
  - `data/advancement/data.min.json`（全127件の公式バニラ表示進捗ID、親進捗、アイコン、フレーム、翻訳キー、バージョン別追加差分、および Predicate/Criteria 構文差分の抽出元）
- **生成先ファイル**:
  - `packages/core/src/catalog/data/vanilla-advancements.json`
  - `packages/core/src/catalog/versions.ts`

## 2. ゲーム内公式 Dialog GUI 設計リファレンス元

- **リポジトリ**: `rainyskybow/world-atlas-datapack`
- **URL**: https://github.com/rainyskybow/world-atlas-datapack
- **参照範囲**:
  - ポーズ画面ランチャー（`#minecraft:pause_screen_additions`）および動的 Dialog（`pause: false`、`after_action: "none"`、`exit_action` クローズ統一）の遷移設計
  - マクロ展開時の改行（`\n`）禁止規約、一覧から詳細画面へのインライン `show_dialog` 埋め込みパターン、SNBT インジェクション防止の NBT コピー方式
  - `loot_table`（`minecraft:fill_player_head`）+ `item_display` によるプレイヤー名取得および O(1) 進捗同期アーキテクチャ

## 3. 権利表記および免責事項

- `misode/mcmeta` に含まれる Minecraft のゲームデータ、進捗定義、リソースID、翻訳キー等の著作権および知的財産権は **Mojang AB / Microsoft** に帰属します。
- 本プロジェクト（`advancement-share-datapack`）は非公式のコミュニティツールであり、Mojang AB または Microsoft による承認・提携を受けたものではありません。
