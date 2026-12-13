# advancement-share-datapack

Minecraft Java Edition（`1.21.6` - `26.4`）サーバー向けに、サーバー内で達成したすべての進捗を全プレイヤーがゲーム内公式GUIで閲覧・共有できるデータパック、ノーコードでオリジナル進捗を作成・編集できる静的Web GUI、および他のAIへ自然言語で進捗作成を依頼できるAIスキル（`SKILL.md`）を提供するプロジェクトです。

## 主な特徴

- **完全バニラ対応・公式ゲーム内GUI**: クライアントMODやサーバープラグイン不要。`1.21.6` 以降の公式 `/dialog` システムを利用し、全プレイヤー（非OP含む）がポーズ画面（`Esc` キー）の専用ボタンや `/trigger` コマンドからサーバー全体の進捗一覧・達成率・初回達成者・達成者リストを閲覧できます（`G` キーの Quick Actions 登録はデフォルトOFFの任意オプション）。
- **`L` キー進捗共有のON/OFF切替**: 専用GUIでの閲覧に加え、誰かが達成した進捗をサーバー全員の `L` キー標準進捗画面へ自動付与する共有モードを管理者がON/OFFできます（オフライン復帰プレイヤーへの自動同期対応）。
- **静的Web GUI（ノーコード進捗エディタ）**: ブラウザ完結（GitHub Pages等で配信可能）のWeb UIで、進捗ツリーのビジュアル編集、日本語テンプレートによる条件設定、外部データパックZIPの取り込み、サーバー導入用 `.zip` のワンクリック生成を行えます。
- **AIスキル（`SKILL.md`）による自然言語生成**: Agent Skills 仕様に準拠したスキルファイルを提供。コーディングAIエージェントでの自動ビルドだけでなく、ChatGPT / Claude / Gemini 等のチャットAIへMarkdownファイルを渡して生成したJSONを Web GUI へ取り込む運用にも対応します。
- **幅広い最新バージョン対応**: Minecraft Java Edition `1.21.6` から最新 `26.4` までの `pack_format` / `min_format`、ゲームルール名変更、Predicate / Criteria 構文変更、および公式バニラ進捗差分（124 - 127種）をバージョンプロファイルで自動吸収します。

## リポジトリ構成

```text
advancement-share-datapack/
├── AGENTS.md                           # 開発ガイドライン・規約
├── README.md                           # 本ドキュメント
├── package.json                        # npm workspaces モノレポ設定
├── tsconfig.base.json                  # 共通 TypeScript コンパイラ設定
├── docs/
│   ├── requirements.md                 # 要件定義書
│   └── architecture.md                 # 詳細設計書
├── packages/
│   └── core/                           # 共通スキーマ・バリデータ・バージョンプロファイル・バニラ進捗カタログ
│       ├── schemas/advancement-project.schema.json
│       ├── src/
│       └── tests/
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

- [要件定義書（docs/requirements.md）](./docs/requirements.md)
- [詳細設計書（docs/architecture.md）](./docs/architecture.md)
- [共通プロジェクトスキーマ（packages/core/schemas/advancement-project.schema.json）](./packages/core/schemas/advancement-project.schema.json)
- [開発ガイドライン（AGENTS.md）](./AGENTS.md)

## プロジェクトステータス

- Phase 1: 要件定義フェーズ（完了・マージ済み）
- Phase 2: 詳細設計・共通プロジェクトスキーマ・バージョンプロファイル・公式バニラ進捗カタログ整備（完了・PRレビュー待ち）
- Phase 3 以降: コアデータパック生成エンジン、CLI・AIスキル（`SKILL.md`）、静的Web GUI を順次開発予定

## 作業情報

- 要件定義・詳細設計・コア基盤構築・ドキュメント作成担当モデル: Gemini 4 Neon
