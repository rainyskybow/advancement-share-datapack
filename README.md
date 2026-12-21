# advancement-share-datapack

Minecraft Java Edition（`1.21.6` - `26.4`）サーバー向けに、サーバー内で達成したすべての進捗を全プレイヤーがゲーム内公式GUIで閲覧・共有できるデータパック、ノーコードでオリジナル進捗を作成・編集できる静的Web GUI、および他のAIへ自然言語で進捗作成を依頼できるAIスキル（`SKILL.md`）を提供するプロジェクトです。

## 主な特徴

- **完全バニラ対応・公式ゲーム内GUI**: クライアントMODやサーバープラグイン不要。`1.21.6` 以降の公式 `/dialog` システムを利用し、全プレイヤー（非OP含む）がポーズ画面（`Esc` キー）の専用ボタンや `/trigger` コマンドからサーバー全体の進捗一覧・達成率・初回達成者・達成者リストを閲覧できます（`G` キーの Quick Actions 登録はデフォルトOFFの任意オプション）。
- **`L` キー進捗共有のON/OFF切替**: 専用GUIでの閲覧に加え、誰かが達成した進捗をサーバー全員の `L` キー標準進捗画面へ自動付与する共有モードを管理者がON/OFFできます（オフライン復帰プレイヤーへの自動同期対応）。
- **静的Web GUI（ノーコード進捗エディタ）**: ブラウザ上でデータ処理を完結できる（GitHub Pages 等で配信可能な）静的 Web UI で、進捗ツリーのビジュアル編集、日本語テンプレートによる条件設定、外部データパックZIPのローカル解析・取り込み、サーバー導入用 `.zip` のワンクリック生成を行えます（プロジェクトデータやZIPファイルは外部送信されません。表示用 Web フォントの `Noto Sans JP` / `JetBrains Mono` のみ Google Fonts から `no-referrer` で読み込み、オフライン・遮断環境ではシステムフォントへ自動フォールバックします）。
- **AIスキル（`SKILL.md`）による自然言語生成**: Agent Skills 仕様に準拠したスキルファイルを提供。コーディングAIエージェントでの自動ビルドだけでなく、ChatGPT / Claude / Gemini 等のチャットAIへMarkdownファイルを渡して生成したJSONを Web GUI へ取り込む運用にも対応します。
- **幅広い最新バージョン対応**: Minecraft Java Edition `1.21.6` から最新 `26.4` までの `pack_format` / `min_format`、ゲームルール名変更、Predicate / Criteria 構文変更、および公式バニラ進捗差分（124 - 127種）をバージョンプロファイルで自動吸収します。

## クイックスタート

### 方法 1: Web GUI（ブラウザ完結・GitHub Pages）

ブラウザ上で進捗ツリー編集・外部ZIP取り込み・AIスキル連携・`.zip` ダウンロードをすべて完結できます。

- 公開URL（GitHub Pages）: https://rainyskybow.github.io/advancement-share-datapack/
  - 単一ファイル完結型 Web チャットAIスキル直リンク: `https://rainyskybow.github.io/advancement-share-datapack/minecraft-advancement-chat-ai.md`
  - JSON Schema 直リンク: `https://rainyskybow.github.io/advancement-share-datapack/advancement-project.schema.json`
  - サンプルJSON直リンク: `https://rainyskybow.github.io/advancement-share-datapack/sample-project.json`

ローカルで Web GUI を起動する場合:
```bash
npm install
npm run build
npm run dev:web
```

### 方法 2: CLI でビルドする

```bash
npm install
npm run build
npm run cli -- build examples/sample-project.json --out output/adv_share-26.4.zip
```

生成された `.zip` を Minecraft サーバーの `<ワールド>/datapacks/` へ配置してサーバーを再起動すると、ポーズ画面（`Esc` キー）の「サーバー進捗一覧」ボタンや `/trigger adv_share set 1` からGUIを開けます。詳しい導入手順・操作方法・AIスキルを使ったオリジナル進捗作成手順・GitHub Pages デプロイ手順は [使い方ガイド（docs/usage.md）](./docs/usage.md) を参照してください。

## リポジトリ構成

```text
advancement-share-datapack/
├── .agents/
│   └── skills/
│       └── unslop/                           # Antigravity ワークスペーススキル（UIデザイン再設計ガイド・CC BY 4.0）
├── .github/
│   └── workflows/
│       ├── ci.yml                            # PR / main 向け自動型チェック・ビルド・テスト
│       └── deploy-pages.yml                  # GitHub Pages 自動デプロイ（Web GUI + 静的アセット）
├── AGENTS.md                           # 開発ガイドライン・規約
├── README.md                           # 本ドキュメント
├── package.json                        # npm workspaces モノレポ設定
├── tsconfig.base.json                  # 共通 TypeScript コンパイラ設定
├── docs/
│   ├── requirements.md                 # 要件定義書
│   ├── architecture.md                 # 詳細設計書
│   └── usage.md                        # 使い方ガイド（導入・操作・AI作成・CLI）
├── packages/
│   ├── core/                           # 共通コアパッケージ（@advancement-share/core）
│   │   ├── schemas/advancement-project.schema.json
│   │   ├── src/
│   │   │   ├── schema/                 # TypeScript型定義・厳密バリデータ
│   │   │   ├── catalog/                # 1.21.6-26.4 バージョンプロファイル・公式バニラ進捗カタログ
│   │   │   ├── compiler/               # Criteria 3世代トランスパイラ・オリジナル進捗JSON生成
│   │   │   ├── datapack/               # Dialog GUI・ハイブリッド検知・Lキー共有同期生成エンジン
│   │   │   └── zip/                    # 出力ZIPビルダー・外部データパックZIPパーサー
│   │   └── tests/                      # 自動単体・結合・セキュリティ・規約テスト
│   └── cli/                            # 検証・ビルド・外部ZIP取り込みCLI（@advancement-share/cli）
│       ├── src/
│       └── tests/
├── skills/
│   ├── minecraft-advancement-chat-ai.md      # WebチャットAI向け 単一ファイル完結型スキル（ChatGPT/Claude/Gemini等）
│   └── minecraft-custom-advancement/         # Agent Skills 準拠 AI スキル一式（コーディングエージェント向け）
│       ├── SKILL.md
│       ├── references/                       # スキーマ・トリガー・バージョン差分リファレンス
│       └── scripts/build-datapack.mjs        # 検証・ZIPビルドラッパースクリプト
├── web/                                # 静的Web GUI（React 19 + Vite 8 + TypeScript）
│   ├── vite.config.ts                  # GitHub Pages baseパス設定・静的アセット同期プラグイン
│   ├── src/
│   │   ├── components/                 # ツリーエディタ・統一ラインアイコン・ノーコード編集・確認モーダル・外部ZIP・AI連携・ガイド
│   │   ├── styles/                     # グラファイト製図盤デザインシステム CSS
│   │   ├── data/                       # Minecraft リソースIDプリセット辞書
│   │   └── utils/                      # 自動整列・localStorage永続化・ダウンロード
│   └── tests/                          # ビルド成果物・配布アセット・セキュリティ・デザイン規約テスト
└── examples/
    └── sample-project.json             # 共通プロジェクトJSONサンプル
```

## 開発コマンド

```bash
npm install
npm run build
npm test
```

## ドキュメント

- [使い方ガイド（docs/usage.md）](./docs/usage.md) — サーバー導入・ゲーム内GUI操作・OP管理・AIスキル作成・CLI手順
- [要件定義書（docs/requirements.md）](./docs/requirements.md)
- [詳細設計書（docs/architecture.md）](./docs/architecture.md)
- [WebチャットAI用 単一完結スキル（skills/minecraft-advancement-chat-ai.md）](./skills/minecraft-advancement-chat-ai.md) — ChatGPT等へ1ファイル添付するだけでインポート用JSONを作成
- [AIスキル定義 Agent Skills版（skills/minecraft-custom-advancement/SKILL.md）](./skills/minecraft-custom-advancement/SKILL.md)
- [共通プロジェクトスキーマ（packages/core/schemas/advancement-project.schema.json）](./packages/core/schemas/advancement-project.schema.json)
- [データ出典・参照リポジトリ詳細（packages/core/src/catalog/data/DATA_SOURCES.md）](./packages/core/src/catalog/data/DATA_SOURCES.md)
- [開発ガイドライン（AGENTS.md）](./AGENTS.md)

## データ出典・参照リポジトリ・権利表記

本プロジェクトのデータ作成および設計において、以下のリポジトリをデータソースおよびリファレンス元として使用しています。

- **バニラ進捗カタログ・バージョン仕様データ作成元**: [misode/mcmeta](https://github.com/misode/mcmeta)
  - `1.21.6-summary` から `26.4-summary` までの `version.json` および `data/advancement/data.min.json` をもとに、[vanilla-advancements.json](./packages/core/src/catalog/data/vanilla-advancements.json) および [versions.ts](./packages/core/src/catalog/versions.ts) を作成しました。
- **ゲーム内公式 Dialog GUI・データパック設計リファレンス元**: [rainyskybow/world-atlas-datapack](https://github.com/rainyskybow/world-atlas-datapack)
  - ポーズ画面ランチャー、動的 Dialog 遷移設計、マクロ改行禁止規約、インライン `show_dialog` 詳細表示、プレイヤー名取得、O(1) 進捗同期パターンのベースとして参照しています。
- **Web GUI デザイン再設計スキル（`.agents/skills/unslop/`）参照元**: [heydamir/unslop](https://github.com/heydamir/unslop)（Damir Sokolovsky / `@heydamir`, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)）
  - 原著の [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ライセンス（[同梱 LICENSE](./.agents/skills/unslop/LICENSE)）を保持したうえで日本語化・絵文字除去を行い、Antigravity ワークスペーススキルとして配置し、Web GUI のデザイン再設計に適用しています。
- **権利・非公式表記**:
  - Minecraft のゲーム内データ、進捗ID、アイテムID、翻訳キー等の権利は Mojang AB / Microsoft に帰属します。本プロジェクトは非公式ツールであり、Mojang AB または Microsoft の公式製品・提携製品ではありません。

## プロジェクトステータス

- Phase 1: 要件定義フェーズ（完了・マージ済み）
- Phase 2: 詳細設計・共通プロジェクトスキーマ・バージョンプロファイル・公式バニラ進捗カタログ整備（完了・マージ済み）
- Phase 3: 出典明記・Criteria 3世代トランスパイラ・コアデータパック生成エンジン・ZIP入出力および自動整合性テスト（完了・マージ済み）
- Phase 4: CLIツール（`packages/cli`）・Agent Skills 準拠 AI スキル・単一完結 Web チャットAIスキル・使い方ドキュメント（完了・マージ済み）
- Phase 5: 静的Web GUI（進捗ツリービジュアルエディタ・ノーコードフォーム・外部ZIP取り込み・AI連携・ワンクリックZIP生成・アクセシビリティ/モダンWeb対応）および GitHub Pages 自動デプロイ設定（完了・マージ済み）
- Phase 6: 実機 Minecraft サーバー総合検証チェックリスト・最終ドキュメント整備を予定

## 作業情報

- 要件定義・詳細設計・コア基盤構築・Web GUI再設計・ドキュメント作成担当モデル: Gemini 4 Neon
