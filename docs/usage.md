# 使い方ガイド (`advancement-share-datapack`)

本ドキュメントでは、Minecraft Java Edition（`1.21.6` - `26.4`）サーバーへのデータパック導入方法、ゲーム内GUIの操作方法、管理者向け機能、AIスキル（`SKILL.md`）を使った自然言語でのオリジナル進捗作成手順、外部データパック取り込み、および CLI コマンドの使い方を解説します。

---

## 1. クイックスタート（最短でデータパックを作る）

Node.js 20 以上がインストールされた環境で、以下のコマンドを実行すると、サンプルのオリジナル進捗を含むサーバー導入用データパック `.zip` をすぐに生成できます。

```bash
# 1. リポジトリを取得してビルド
git clone https://github.com/rainyskybow/advancement-share-datapack.git
cd advancement-share-datapack
npm install
npm run build

# 2. サンプルプロジェクトから Minecraft 26.4 用データパックZIPを生成
npm run cli -- build examples/sample-project.json --out output/adv_share-26.4.zip
```

生成された `output/adv_share-26.4.zip` を Minecraft サーバーの `<ワールドフォルダ>/datapacks/` へ配置し、サーバーを再起動（またはワールドを開き直し）すると利用できます。

---

## 2. Minecraft サーバーへの導入手順

### 2.1 対応環境
- **対応バージョン**: Minecraft Java Edition `1.21.6` - `26.4`（ビルド時に `pack.targetVersion` で対象バージョンを指定）
- **対応サーバー**: バニラ公式サーバー、Paper、Spigot、Fabric 等のデータパック互換サーバー
- **クライアント要件**: MOD・リソースパック不要（バニラクライアントのまま動作）

### 2.2 導入ステップ
1. 自分のサーバーのバージョンに合わせたプロジェクトJSONを用意し、`.zip` をビルドします。
   - 例（バージョン `1.21.11` 向けに初期化する場合）:
     ```bash
     npm run cli -- init my-project.json --version 1.21.11
     npm run cli -- build my-project.json --out output/adv_share-1.21.11.zip
     ```
2. サーバーを停止するか、稼働中の場合は `<サーバーディレクトリ>/<ワールド名>/datapacks/` フォルダへ生成した `.zip` ファイルをコピーします。
3. **サーバーを再起動します**（シングルプレイの場合は一度タイトル画面に戻ってワールドを開き直します）。
   - **重要**: 本データパックは公式 Dialog レジストリ（ポーズ画面の専用ボタン等）を登録するため、初回導入時やランチャー構成の変更時は `/reload` のみではなくサーバー再起動（ワールド開き直し）を推奨します。
   - シングルプレイで初回読み込み時に「実験的な設定（Experimental Settings）」のダイアログが表示される場合がありますが、公式 Dialog レジストリ利用に伴う正常な挙動のため「続行 / Load Anyway」を選択してください。
4. 既存ワールドへ途中導入した場合は、ログイン後に OP 権限で `/function adv_share:admin/rescan` を実行すると、オンライン中のプレイヤーがすでに達成している進捗をサーバー記録へ一括取り込みできます。

---

## 3. ゲーム内 GUI の操作ガイド（全プレイヤー向け・OP権限不要）

本データパックの閲覧画面はすべて非OPプレイヤーでも安全に操作できます。

### 3.1 GUI の開き方
- **標準（ポーズ画面ボタン）**:
  1. ゲーム中に `Esc` キーを押してポーズ画面を開きます。
  2. ポーズ画面に追加されている **「サーバー進捗一覧」** ボタンをクリックします。
  3. ランチャー画面が開くので、「サーバー進捗ハブを開く」または各カテゴリボタンをクリックします。
- **チャットコマンド（補助導線）**:
  - チャット欄で以下を実行します（`settings.triggerName` を変更した場合はその名称を使用）。
    ```text
    /trigger adv_share set 1
    ```
- **Quick Actions キー（任意オプション・既定OFF）**:
  - プロジェクト設定で `"enableQuickActionsKey": true` にしてビルドした場合のみ、`G` キー（クライアントの「設定 > 操作設定 > クイックアクション」で変更可能）からもランチャーを開けます。

### 3.2 ハブ画面（トップ画面）の見方
- 上部にサーバー全体の進捗達成率プログレスバー（例: `[#####-----] 50% (64 / 127)`）と、現在の `L` キー全員自動付与モード（ON / OFF）が表示されます。
- 中央にカテゴリ別のボタン（Minecraft / ネザー / ジ・エンド / 冒険 / 農業 / オリジナル進捗タブ / 取り込んだ外部パック）と各カテゴリの「達成数 / 総数」が並びます。
- 他のプレイヤーが新しく達成した内容を取り込み直す場合は「最新状態に更新」をクリックします。

### 3.3 カテゴリ別進捗一覧と詳細画面
- **フィルタ切替**: 上部のボタンで **「すべて」** / **「達成済み」** / **「未達成」** をワンクリックで切り替えられます。
- **ページ送り**: 1ページあたりの件数を超えるカテゴリでは下部に **「<< 前のページ」** / **「次のページ >>」** が表示されます。
- **ホバープレビュー**: 各進捗ボタンにカーソルを合わせると、ツールチップで初回達成者と達成人数を即座に確認できます。
- **詳細画面**: 進捗ボタンをクリックすると、チャットログを出さずに即座に詳細画面が開き、以下の情報を確認できます。
  - 進捗アイコン（`minecraft:item`）と説明文
  - 所属カテゴリ・種別（タスク / 目標 / 挑戦）
  - 達成済みの場合: 初回達成者（First Clear）、サーバー通算の達成順番号、初回達成日、達成人数、達成者一覧
- **閉じる操作**: どの画面でも `Esc` キーまたは下部「閉じる」ボタンで1回でゲーム画面へ戻れます。

### 3.4 `L` キー標準進捗画面との連携
- オリジナル進捗タブを追加した場合、通常の `L` キー進捗画面にも専用タブとツリーが表示されます。
- 管理者が `L` キー全員自動付与モードを **ON** にしている場合、サーバー内の誰かが達成した進捗はオンライン中の全員へ自動付与され、オフラインだったプレイヤーにも次回ログイン時に自動同期されます。
- **OFF** の場合は各プレイヤーの `L` キー進捗は独立のまま維持され、専用 Dialog GUI 上でサーバー全体の達成状況と達成者リストを共有閲覧できます。

---

## 4. サーバー管理者（OP）向け運用ガイド

管理機能は非OPプレイヤーからの誤操作・権限昇格を完全に防ぐため、`/trigger` ではなく権限レベル 2 以上が必要な `/function` コマンド専用としています。

### 4.1 管理メニューを開く
OP 権限を持つプレイヤーがチャット欄で以下を実行します（名前空間が `adv_share` の場合）。

```text
/function adv_share:admin/menu
```

### 4.2 管理メニューおよび管理コマンド一覧

| 操作 | ダイレクトコマンド | 内容 |
| :--- | :--- | :--- |
| 管理メニュー表示 | `/function adv_share:admin/menu` | 現在の共有・通知状態を確認し、ボタン操作で各種設定を実行 |
| `L` キー自動付与の切替 | `/function adv_share:admin/toggle_sync` | 誰かが達成した進捗を全員の `L` キー進捗へ自動付与する設定の ON/OFF 切替 |
| 初回達成通知の切替 | `/function adv_share:admin/toggle_notify` | サーバー初回達成時の全体チャット通知の ON/OFF 切替 |
| 既達成進捗の一括再スキャン | `/function adv_share:admin/rescan` | 現在オンラインの全プレイヤーが既に達成している進捗をサーバー記録へ取り込み |
| コマンドフィードバック OFF / ON | `/function adv_share:admin/feedback_off` / `feedback_on` | 対象バージョン対応の `sendCommandFeedback` / `send_command_feedback` を切替 |
| サーバー進捗データ初期化 | `/function adv_share:admin/confirm_reset` | 確認ダイアログ表示後、サーバー記録をすべて初期化（直接実行は `admin/reset`） |

---

## 5. AIスキルで自然言語からオリジナル進捗を作る

本プロジェクトは、生の Minecraft JSON やバージョンごとの破壊的変更を覚えなくても、**自然言語だけでオリジナル進捗を作成できる2種類の AI スキルファイル** を提供しています。

| 利用するAI環境 | 使用するファイル | 特徴 |
| :--- | :--- | :--- |
| **ChatGPT / Claude / Gemini 等の Web チャットAI** | [skills/minecraft-advancement-chat-ai.md](../skills/minecraft-advancement-chat-ai.md) | **単一ファイル完結版**。この1ファイルだけを添付して作りたい内容を送るだけで、インポート可能な `advancement-project.json` を生成（スキーマ・全12条件・日本語とMinecraft IDの対応辞書を1ファイルに内蔵） |
| **Antigravity / Claude Code / Cursor / Codex 等のコーディングAIエージェント** | [skills/minecraft-custom-advancement/SKILL.md](../skills/minecraft-custom-advancement/SKILL.md) | **Agent Skills 標準ディレクトリ版**。参照リファレンスと検証・ZIPビルドスクリプトを同梱し、JSON生成から自動検証・修正・`.zip` ビルドまで一気通貫で完了 |

### 5.1 パターンA: ChatGPT / Claude / Gemini 等の Web チャットAIで使う（単一 `.md` ファイル添付）

コマンド実行環境を持たない Web ブラウザ上のチャットAIでも、**`.md` ファイル1つとプロンプトを渡すだけ** でインポート可能なファイルを作成できます。

1. [skills/minecraft-advancement-chat-ai.md](../skills/minecraft-advancement-chat-ai.md) をダウンロード（または全文コピー）し、ChatGPT / Claude / Gemini のチャット欄へ添付します。
2. 作りたいオリジナル進捗の内容を自然言語で送信します。

#### プロンプト例 1（新規作成・最短）
```text
添付した md ファイルのルールに従って、Minecraft 26.4 向けの advancement-project.json を作成してください。
「建築と冒険の記録」というタブを追加して、次の4つの進捗を入れたいです。

1. 丸石マイスター: 丸石を64個同時に集める（task）
2. サクラ散歩: サクラの林バイオームを訪れる（親は丸石マイスター、task）
3. ネザーの覇者: ブレイズまたはウィザースケルトンを倒す（親はルート、goal、報酬に経験値150と金リンゴ2個）
4. ビーコン建築家: ビーコンを設置する（親はネザーの覇者、challenge、報酬に経験値500）
```

#### プロンプト例 2（既存プロジェクトJSONへの追記）
```text
添付した md ファイルのルールに従い、以下の既存プロジェクトJSONの customTabs に、
新しく「農業マスター」タブ（ニンジンを食べる、ウシを繁殖させる、村人と取引する、の3つの進捗）を追記した完全な advancement-project.json を出力してください。

（ここに現在のプロジェクトJSONを貼り付け）
```

3. チャットAIが出力した `advancement-project.json` をダウンロード（またはJSONコードブロックをコピー）し、静的Web GUI（GitHub Pages またはローカル起動）の **「AI連携」タブ** へ貼り付けてインポートするか、CLI で `.zip` を生成します。
   ```bash
   npm run cli -- validate advancement-project.json
   npm run cli -- build advancement-project.json --out output/my-pack.zip
   ```

### 5.2 パターンB: コーディングAIエージェントで自動ビルドまで行う

Antigravity、Claude Code、Cursor、Codex など Agent Skills（`SKILL.md`）対応エージェントでは、本リポジトリを開いた状態で自然言語の要望を伝えるだけで、以下の工程を自律的に実行できます。

1. `skills/minecraft-custom-advancement/SKILL.md` の読み込み
2. プロジェクトJSONの新規作成・編集
3. `node skills/minecraft-custom-advancement/scripts/build-datapack.mjs validate <project.json>` による厳密検証（エラーがあれば自動修正）
4. `node skills/minecraft-custom-advancement/scripts/build-datapack.mjs build <project.json> --out <output.zip>` によるデータパック `.zip` 生成

---

## 6. 外部データパック（他作の進捗パック等）の取り込み手順

BlazeandCave's Advancements Pack など、他の作者が作成した進捗データパック（`.zip`）を本データパックのGUI監視対象へ統合できます。

1. 対象の外部データパック `.zip` を用意し、CLI の `import-zip` コマンドを実行します。
   ```bash
   # 新規プロジェクトJSONへ取り込む場合
   npm run cli -- import-zip path/to/other-datapack.zip --out merged-project.json

   # 既存のプロジェクトJSONへ追記マージする場合
   npm run cli -- import-zip path/to/other-datapack.zip --project my-project.json --out my-project.json
   ```
2. 取り込み後のプロジェクトJSONを検証・ビルドします。
   ```bash
   npm run cli -- validate my-project.json
   npm run cli -- build my-project.json --out output/adv_share-with-ext.zip
   ```
3. サーバーの `world/datapacks/` へ **「元の外部データパック `.zip`」と「今回ビルドした `.zip`」の両方** を配置します。
   - 本データパックは外部データパックのJSONを一切上書きせず非侵襲で監視するため、元の進捗ツリーや報酬を壊さずに GUI へ統合できます。

---

## 7. CLI コマンド完全リファレンス

リポジトリルートからは `npm run cli -- <コマンド>`、またはスキル同梱ラッパー `node skills/minecraft-custom-advancement/scripts/build-datapack.mjs <コマンド>` で実行できます。

| コマンド | 説明 | 主なオプション |
| :--- | :--- | :--- |
| `init [出力JSON]` | デフォルト設定のプロジェクトJSONを作成 | `--version <1.21.6..26.4>`, `--namespace <ns>`, `--name <名前>`, `--force` |
| `validate <project.json>` | プロジェクトJSONを厳密検証（異常時終了コード 1） | `--json`（JSON形式で結果を出力） |
| `build <project.json>` | データパックをビルドして出力 | `--out <出力先>`, `--format zip\|dir`（既定 `zip`） |
| `import-zip <external.zip>` | 外部データパックZIPから進捗を安全抽出・マージ | `--project <既存JSON>`, `--out <出力JSON>`, `--include-minecraft` |
| `versions` | サポート対象の全11バージョンと仕様を表形式で表示 | なし |
| `help` | ヘルプを表示 | なし |

---

## 8. 静的 Web GUI の利用および GitHub Pages 公開手順

### 8.1 Web GUI でできること
- **進捗ツリービジュアルエディタ**: 単一統合ヘッダーと左サイドバー（オリジナルタブ・JSON保存/読込/サンプル/初期化・ショートカット凡例）を備え、16px 製図盤グリッド上で Minecraft 進捗フレーム造形（起点・タスク・目標・挑戦）のノードをドラッグ配置・キーボード矢印キー／ツールバー移動ボタン・自動整列・ズームしながら直感的に編集
- **初心者向けノーコード編集とバージョン仕様表示**: アイテム/モブ/バイオームの日本語検索ピッカー、全12種条件テンプレート、AND/OR/custom 判定、報酬設定に加え、「基本設定」タブ上部のバージョン互換仕様ストリップで `pack_format`・通知ゲームルール・監視進捗数を一覧確認可能
- **外部データパックZIP取り込み**: `.zip` をドラッグ＆ドロップし、必要な進捗だけをチェックボックス選択して監視対象へ統合
- **AIスキル連携**: 単一完結スキル（`minecraft-advancement-chat-ai.md`）のダウンロード・全文コピー・プロンプト例コピー・AI出力JSONの貼り付け検証＆マージインポート
- **誤操作防止とアクセシビリティ対応**: タブ削除・初期化・サンプル上書き・外部パック削除時のネイティブ確認ダイアログ、キーボード操作・高コントラスト配色・狭幅画面対応テーブルを備え、右上の「データパック書き出し」ボタンから対象バージョン（`1.21.6` - `26.4`）のサーバー導入用 `.zip` をダウンロード可能（編集内容は `localStorage` へ自動保存、プロジェクトデータ・外部ZIPの外部送信なし。表示用 Web フォント `Noto Sans JP` / `JetBrains Mono` のみ Google Fonts から `no-referrer` で読み込み、遮断時はシステムフォントへフォールバック）

### 8.2 GitHub Pages への自動デプロイ有効化手順（初回1回のみ）
本リポジトリには `.github/workflows/deploy-pages.yml` が組み込み済みです。以下の1手順のみで自動公開が有効になります。

1. GitHub のリポジトリページで **Settings** → 左メニュー **Pages** を開きます。
2. **Build and deployment** の **Source** を **GitHub Actions** へ変更します。
3. `main` ブランチへマージ・プッシュ（または **Actions** タブから `Deploy Web GUI to GitHub Pages` を手動実行）すると、数分で `https://rainyskybow.github.io/advancement-share-datapack/` が公開されます。

### 8.3 GitHub Pages 上で直接配信される静的ファイル
- Web GUI 本体: `https://rainyskybow.github.io/advancement-share-datapack/`
- WebチャットAI用 単一完結スキル: `https://rainyskybow.github.io/advancement-share-datapack/minecraft-advancement-chat-ai.md`
- Agent Skills 版スキル定義: `https://rainyskybow.github.io/advancement-share-datapack/SKILL.md`
- 共通プロジェクト JSON Schema: `https://rainyskybow.github.io/advancement-share-datapack/advancement-project.schema.json`
- サンプルプロジェクト JSON: `https://rainyskybow.github.io/advancement-share-datapack/sample-project.json`

---

## 9. トラブルシューティング（FAQ）

### Q1. 導入したのにポーズ画面（`Esc`）にボタンが表示されない
- 初回導入時や `launcher.json` 変更時は `/reload` だけではクライアント側へ Dialog レジストリが再同期されないことがあります。**サーバーを再起動**（シングルプレイはワールドを開き直し）してください。
- プロジェクトの `settings.enablePauseScreenButton` が `true` になっているか、`pack.targetVersion` がサーバーの Minecraft バージョンと一致しているかを確認してください。

### Q2. 非OPプレイヤーがボタンを押しても反応しない・`/trigger` が使えない
- サーバー側でデータパックが有効になっているか `/datapack list` で確認し、念のため `/reload` または `/function <namespace>:load` を実行してください。

### Q3. 既存のワールドへ途中導入したところ、既に達成済みの進捗が「未達成」になっている
- バニラ進捗の分散ポーリングはオンライン中のプレイヤーを順次自動検知しますが、導入直後に全オンラインプレイヤーの進捗を即座に取り込みたい場合は、OP 権限で `/function <namespace>:admin/rescan` を実行してください。

### Q4. `G` キー（Quick Actions）からも開けるようにしたい
- プロジェクトJSONの `settings.enableQuickActionsKey` を `true` へ変更し、再ビルドしてサーバーへ入れ直してください。

### Q5. Minecraft サーバーを新しいバージョン（例: `26.3` から `26.4`）へアップデートした
- プロジェクトJSONの `pack.targetVersion` を新しいバージョンへ変更して再ビルドし、古い `.zip` と差し替えてください。
- 永続ストレージ（`<namespace>:state`）は非破壊初期化されるため、過去の達成記録・初回達成者・達成者一覧を失わずに新バージョンの追加進捗のみが自動補完されます。

---

## 作業情報

- ドキュメント作成担当モデル: Gemini 4 Neon
