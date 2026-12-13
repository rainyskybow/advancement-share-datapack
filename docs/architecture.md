# 詳細設計書: advancement-share-datapack

## ドキュメント管理情報

| 項目 | 内容 |
| :--- | :--- |
| プロジェクト名 | `advancement-share-datapack` |
| 対象プラットフォーム | Minecraft Java Edition `1.21.6` - `26.4` |
| 参照要件定義書 | [docs/requirements.md](./requirements.md) |
| GUI設計リファレンス | `https://github.com/rainyskybow/world-atlas-datapack` |
| バニラデータ検証元 | `https://github.com/misode/mcmeta`（`1.21.6-summary` - `26.4-summary`） |
| 版数 | 1.0.0 |
| 作成日 | 2026-12-13 |
| 関連Issue | #4 |
| 作業担当モデル | Gemini 4 Neon |

---

## 1. モノレポおよびシステムアーキテクチャ

本プロジェクトは、データパックのビルド・バリデーション・バージョン差分変換・外部ZIP解析のすべてを共通コアパッケージ（`packages/core`）に集約し、CLI（AIスキル同梱スクリプト）および静的Web GUI（`web/`）が同一エンジンを利用するモノレポ構成を採用します。

```mermaid
flowchart TD
    Core["packages/core (TypeScript / ランタイム依存最小)"]
    CoreSchema["schema: 型定義 + JSON Schema + 厳密バリデータ"]
    CoreCatalog["catalog: バージョンプロファイル(1.21.6-26.4) + バニラ進捗カタログ"]
    CoreCompiler["compiler: トリガー条件トランスパイラ + Advancement JSON生成"]
    CoreDatapack["datapack: Dialog GUI / 共有同期 / 検知mcfunction生成エンジン"]
    CoreZip["zip: 外部データパックZIPパーサー + 出力ZIPビルダー"]

    Core --> CoreSchema
    Core --> CoreCatalog
    Core --> CoreCompiler
    Core --> CoreDatapack
    Core --> CoreZip

    CLI["packages/cli (検証・ビルドCLI)"] --> Core
    Skill["skills/minecraft-custom-advancement (SKILL.md + scripts)"] --> CLI
    Web["web (静的Web GUI: React + Vite + TypeScript)"] --> Core
```

### 1.1 パッケージ責務

| パッケージ / ディレクトリ | 責務 | 主な技術要素 |
| :--- | :--- | :--- |
| `packages/core` | 共通プロジェクトスキーマ、厳密バリデータ、バージョンプロファイル（`1.21.6` - `26.4`）、バニラ進捗カタログ、データパック生成エンジン、外部ZIPパーサー | TypeScript, ESM, Node標準テスト（`node --test`） |
| `packages/cli` | プロジェクトJSONの検証、データパックフォルダ/ZIPの生成、外部ZIPインポート補助（Phase 4） | Node.js 20+, `@advancement-share/core` |
| `web` | ブラウザ完結の静的Web GUI（進捗ツリービジュアルエディタ、ノーコード編集、外部ZIP読み込み、AI JSON取り込み、ZIPダウンロード）（Phase 5） | React, TypeScript, Vite, `@advancement-share/core` |
| `skills/minecraft-custom-advancement` | Agent Skills 準拠スキル定義（`SKILL.md`）、スキーマ/トリガーリファレンス、検証・ビルド連携スクリプト（Phase 4） | Markdown, YAML frontmatter, Node.js |

---

## 2. ゲーム内データパック詳細設計

ゲーム内公式 Dialog GUI および永続ストレージ・同期機構の基本アーキテクチャは、`rainyskybow/world-atlas-datapack` で実機検証済みのパターンを標準ベースとして採用し、複数カテゴリ・フィルタ・ページネーション・達成者リスト・Lキー進捗共有ON/OFF切替へ拡張します。

### 2.1 生成データパックのディレクトリ構成

生成されるデータパックの名前空間はプロジェクト設定の `pack.namespace`（既定値例: `adv_share`）とし、Minecraft `1.21+` の単数形ディレクトリ規約を遵守します。

```text
<datapack_root>/
├── pack.mcmeta
└── data/
    ├── minecraft/
    │   └── tags/
    │       ├── dialog/
    │       │   ├── pause_screen_additions.json   # デフォルト有効（設定で無効化可）
    │       │   └── quick_actions.json            # デフォルト無効（任意オプションON時のみ生成）
    │       └── function/
    │           ├── load.json
    │           └── tick.json
    └── <namespace>/
        ├── advancement/
        │   └── custom/                           # オリジナル進捗（Lキー画面タブ＋ツリー表示）
        │       └── <tab_id>/
        │           ├── root.json
        │           └── <node_id>.json
        ├── dialog/
        │   └── launcher.json                     # ポーズ画面（および任意Gキー）用ランチャー
        ├── loot_table/
        │   └── player_head.json                  # fill_player_head によるプレイヤー名抽出用
        └── function/
            ├── load.mcfunction
            ├── init_storage.mcfunction
            ├── tick.mcfunction
            ├── player/
            │   ├── ensure_cached.mcfunction      # ログイン時 UUID -> プレイヤー名キャッシュ登録
            │   └── extract_player_name.mcfunction
            ├── track/
            │   ├── poll_step.mcfunction          # 分散バッチポーリングの1tick実行
            │   ├── poll_chunk_<k>.mcfunction     # 固定件数ごとの監視チャンク
            │   ├── record_entry.mcfunction       # 達成記録（初回達成者・達成者リスト更新）
            │   ├── record_entry_macro.mcfunction
            │   ├── append_achiever_macro.mcfunction
            │   └── custom/                       # オリジナル進捗 rewards.function ハンドラ群
            │       └── <tab_id>/<node_id>.mcfunction
            ├── sync/
            │   ├── bump_version.mcfunction       # O(1) 同期バージョンインクリメント
            │   ├── player.mcfunction             # プレイヤー単位のLキー進捗一括同期
            │   ├── grant_single_macro.mcfunction # 単一進捗の全員共有付与（通知制御付き）
            │   └── rescan_online.mcfunction      # オンラインプレイヤーの既達成進捗一括取込
            ├── ui/
            │   ├── dispatch.mcfunction           # /trigger ルーティング（未知値は無視）
            │   ├── show_dialog_macro.mcfunction  # $dialog show @s $(render)
            │   ├── open_hub.mcfunction
            │   ├── build_hub_shell_macro.mcfunction
            │   ├── open_category.mcfunction      # カテゴリ・フィルタ・ページ別の動的リスト構築
            │   ├── append_item_button.mcfunction # show_dialog インライン詳細埋め込みボタン構築
            │   ├── append_item_achieved.mcfunction
            │   ├── append_item_unachieved.mcfunction
            │   └── category/                     # カテゴリ別エントリー関数群
            └── admin/
                ├── menu.mcfunction               # OP専用管理Dialog（/function経由のみ実行可）
                ├── toggle_sync.mcfunction        # Lキー全員自動付与 ON/OFF 切替
                ├── toggle_notify.mcfunction      # 初回達成通知 ON/OFF 切替
                ├── rescan.mcfunction             # 既存進捗一括スキャン実行
                ├── confirm_reset.mcfunction      # リセット確認Dialog表示
                ├── reset.mcfunction              # サーバー進捗データ初期化
                ├── feedback_off.mcfunction       # send_command_feedback / sendCommandFeedback OFF
                └── feedback_on.mcfunction        # send_command_feedback / sendCommandFeedback ON
```

### 2.2 スコアボードおよび永続ストレージ設計

#### スコアボードオブジェクト一覧

| オブジェクト名 | クライテリア | 用途 |
| :--- | :--- | :--- |
| `<trigger_obj>`（既定 `adv_share`） | `trigger` | 非OPプレイヤーからのUI操作受付（権限レベル `0`） |
| `<ns>.tmp` | `dummy` | アクション番号・集計演算・`#server_ver`・`#poll_cursor`・`#sync_enabled`・`#notify_enabled`・`#granting_lock` 保持 |
| `<ns>.ver` | `dummy` | 各プレイヤーの `L` キー進捗同期済みバージョン（`#server_ver` と不一致時のみ同期実行） |
| `<ns>.cat` | `dummy` | 各プレイヤーが現在選択中のカテゴリ番号（`0` 始まり） |
| `<ns>.filter` | `dummy` | 各プレイヤーのフィルタ状態（`0`: すべて, `1`: 達成済みのみ, `2`: 未達成のみ） |
| `<ns>.page` | `dummy` | 各プレイヤーが現在閲覧中のページ番号（`0` 始まり） |
| `<ns>.init` | `dummy` | プレイヤーログイン時のキャッシュ初期化済みフラグ（`1`: 初期化済み） |

#### 永続ストレージ `<ns>:state` スキーマ

サーバー再起動や `/reload` を跨いでも既存の達成記録を破壊しないよう、`init_storage.mcfunction` では各トップレベルキーおよび各進捗キー単位で `execute unless data` チェックを行って非破壊初期化します。

```snbt
{
  initialized: 1b,
  sync_version: 1,
  config: {
    sync_to_players: 1b,
    notify_first_clear: 1b
  },
  counts: {
    total_defined: 127,
    total_achieved: 0,
    order_seq: 0,
    categories: {
      story: 0,
      nether: 0,
      end: 0,
      adventure: 0,
      husbandry: 0
    }
  },
  records: {
    "minecraft:story/mine_diamond": {
      achieved: 1b,
      order: 12,
      first_player: "Steve",
      first_day: 3,
      achiever_count: 2,
      achievers: ["Steve", "Alex"],
      achievers_summary: "Steve, Alex"
    }
  }
}
```

#### 一時ストレージ構造

- `<ns>:tmp`:
  - `player_name`: `loot_table/player_head.json` 経由で抽出したプレイヤー名（失敗時既定値 `"不明"`）
  - `day`: `time query day` の整数値
  - `req`: 進捗記録・UIボタン構築に渡すリクエスト構造体（`adv_id`, `cat_key`, `cat_label`, `icon`, `frame_label`, `title_type`, `title_val`, `desc_type`, `desc_val`）
- `<ns>:ui`:
  - `render`: 完全な Dialog Compound（`type: "minecraft:multi_action"` を含む）。全 `open_*` 冒頭で `data remove storage <ns>:ui render` を実行し、古い画面の再表示ループを防止する。
  - `hub`: Hub 構築マクロ用の集計値・プログレスバー文字列・設定状態文字列。事前に必ず既定値を設定した上で永続ストレージから上書きコピーする。
  - `tmp_detail`, `tmp_btn`: 一覧アイテムのインライン詳細ダイアログおよびボタン構築用ワーク領域。

### 2.3 Trigger ID ルーティング設計（非OP完全対応）

非OPプレイヤーが安全に画面遷移できるよう、`/trigger <trigger_obj> set <ID>` で受付ける値をホワイトリスト管理します。`world-atlas-datapack` の規約に準拠し、未定義の値は一切処理せず無視します（誤ってメニューが再表示されることを防ぎます）。

| ID 範囲 | 動作 | 備考 |
| :--- | :--- | :--- |
| `1` | トップ画面（Hub）を開く | 全体進捗率・カテゴリ別達成数一覧 |
| `10` | フィルタを「すべて」へ変更し現在カテゴリを再表示 | `<ns>.filter = 0`, `<ns>.page = 0` |
| `11` | フィルタを「達成済みのみ」へ変更し現在カテゴリを再表示 | `<ns>.filter = 1`, `<ns>.page = 0` |
| `12` | フィルタを「未達成のみ」へ変更し現在カテゴリを再表示 | `<ns>.filter = 2`, `<ns>.page = 0` |
| `20` | 前のページへ移動 | `<ns>.page > 0` のときデクリメント |
| `21` | 次のページへ移動 | 最終ページ未満のときインクリメント |
| `99` | Dialog を明示的に閉じる | `dialog clear @s` |
| `100` - `199` | 指定カテゴリの進捗一覧（ページ1）を開く | `categoryIndex = ID - 100`（最大100カテゴリ対応） |
| その他 | 無視 | 意図しないメニュー再表示を防止 |

#### 管理者操作の権限分離（最小権限の原則）

- バニラデータパックの `/trigger` 処理では非OPからの管理機能実行を確実に遮断するため、**管理設定・リセット・一括再スキャンは `/trigger` に公開しません**。
- OP権限（レベル2以上）を持つ管理者が `/function <ns>:admin/menu` を実行することで管理用 Dialog を開き、管理用 Dialog 内のボタンは直接 `run_command: "function <ns>:admin/..."` を実行します。これにより、Minecraft サーバー本体のコマンド権限チェックによって非OPプレイヤーによる実行がエンジンレベルで完全にブロックされます。

### 2.4 Dialog GUI 設計規約（`world-atlas-datapack` 準拠）

実機検証済みの以下の厳格な規約を、生成エンジンおよび自動テスト（Phase 3）で強制します。

1. **ランチャーと動的Dialogの `pause` / `after_action` 統一**
   - 静的ランチャー（`data/<ns>/dialog/launcher.json`、`#minecraft:pause_screen_additions` へデフォルト登録）は `pause: false`、`after_action: "close"` とし、`exit_action` には `action` を定義しません（サーバー通信なしでクライアント単体即時クローズ）。
   - 動的 Dialog（Hub・カテゴリ一覧・進捗詳細・管理画面）はすべて `pause: false`、`after_action: "none"` を採用し、画面切替時にゲーム画面へ一瞬戻るちらつきを防ぎます。
   - すべての動的 Dialog の `exit_action`（`Esc` キー）は「閉じる」（`trigger <trigger_obj> set 99` -> `dialog clear @s`）で統一し、各サブ画面の `actions` 内に「一覧へ戻る」「トップ画面へ戻る」ボタンを配置します。
2. **マクロ展開時の改行（`\n`）完全禁止**
   - `$dialog show @s $(render)` で文字列内に `\n` が混入すると単一行コマンドパーサーが破綻するため、動的UIビルダー内の文字列に `\n` を一切含めません。
   - 複数行表示は `body` 配列に複数の `minecraft:plain_message` 要素を並べて表現し、`tooltip` は ` | ` 区切りの単一行文字列とします。
3. **インライン `show_dialog` 埋め込みとページネーション**
   - カテゴリ一覧画面の1ページあたり表示件数は既定 `8` 件（設定範囲 `4` - `12` 件、2列レイアウト）とし、パケット長上限超過（`DecoderException`）を確実に回避します。
   - 各進捗ボタンの `action` に `{type:"show_dialog", dialog:{...}}` として進捗詳細ダイアログをインライン埋め込みします。これにより、詳細閲覧時に `/trigger` 実行やサーバー往復が発生せず即座に表示されます。
   - 進捗詳細ダイアログのアイコン要素 `minecraft:item` では必ず単数形 `show_decoration: false` を使用します（複数形 `show_decorations` は禁止）。
4. **SNBT インジェクション完全防止**
   - プレイヤー名などの実行時文字列をマクロ文字列内へ直接展開せず、あらかじめ `{text:"",color:"aqua"}` のテキストコンポーネント構造をストレージ上に作成し、`data modify storage ... set from storage ...` で NBT 値をコピーしてから親構造ごと `$dialog show @s $(render)` で展開します。
   - ビルド時に埋め込むオリジナル進捗タイトル・説明文も、改行・制御文字・不正エスケープを厳密にサニタイズした上で SNBT 文字列リテラルへシリアライズします。
5. **静的Dialogでの動的コンポーネント禁止**
   - 静的 `launcher.json` には `score` / `nbt` / `selector` テキストコンポーネントを一切含めません。
6. **達成率プログレスバー表現**
   - 絵文字禁止規約に従い、ASCII テキスト記号による10段階プログレスバー（例: `[#####-----] 50% (64/127)`）をスコアボード計算から選択・表示します。

### 2.5 ハイブリッド進捗検知・プレイヤー名取得・O(1) Lキー共有同期

#### ハイブリッド検知アルゴリズム

1. **バニラ進捗および取り込み済み外部データパック進捗（非侵襲・分散ポーリング）**
   - 元の進捗 JSON は一切上書きしません。
   - 監視対象となる全進捗（バニラ最大127件 + 外部進捗）を、ビルド時に固定サイズ（既定 `8` 件）のチャンク関数 `track/poll_chunk_0.mcfunction` ... `track/poll_chunk_<M-1>.mcfunction` へ分割生成します。
   - `tick.mcfunction` は毎tick `#poll_cursor`（`0` 〜 `M-1` のラウンドロビン）に対応する1チャンクのみを実行します。
     - バニラ127件（16チャンク）の場合、約 `0.8` 秒で全件を1周し、1tickあたりの評価コストは最大8条件のみとなります。
     - 外部データパック込みで 500 件（63チャンク）になっても 1tick のコストは一定（O(1)）で、TPS 20 を維持します。
   - 各チェックでは、対象プレイヤーが当該進捗を保持し、かつ `tag=!<ns>.synced_skip`（共有付与によるスキップ対象でない）場合に記録処理を呼び出します。
2. **オリジナル進捗（イベント駆動 `rewards.function` 即時フック）**
   - 生成するオリジナル進捗 JSON の `rewards.function` へ `track/custom/<tab_id>/<node_id>` を自動設定します。
   - ユーザーが報酬コマンド・報酬関数を設定している場合は、このラッパー関数内からサーバー記録処理とユーザー指定報酬の双方を安全に実行します。

#### プレイヤー名取得（`world-atlas-datapack` 実動パターン準拠）

- `data/<ns>/loot_table/player_head.json` に `minecraft:fill_player_head`（`entity: "this"`）を定義します。
- `player/extract_player_name.mcfunction` で一時的な `minecraft:item_display`（`Tags:["<ns>.name_probe"]`）をプレイヤー位置に召喚し、`loot replace entity ... container.0 loot <ns>:player_head` 実行後に `item.components."minecraft:profile".name` を `<ns>:tmp player_name` へコピーし、直後に `kill` で削除します。
- 進捗達成記録の発火時（達成イベント発生時のみ）に実行するため、毎tickのエンティティ生成は一切発生しません。

#### 達成者リスト管理と `L` キー共有モード（ON/OFF 切替）

- **自力達成と共有付与の分離**:
  - 進捗ごとに `records.<adv_key>.achievers` に自力達成したプレイヤー名を重複なく追記します（表示上限を超える場合は `achievers_summary` を `"Steve, Alex 他3名"` 形式に整形）。
  - `config.sync_to_players` が `1b`（ON）の状態で誰かが進捗を初達成した場合:
    1. 初回達成者（`first_player`）と `order`、`first_day` を記録します。
    2. 共有付与処理中フラグ（`#granting_lock = 1`）を立てます。
    3. 通知スパム抑制のため、バージョンに応じたゲームルール（`1.21.6` - `1.21.10`: `announceAdvancements` / `1.21.11` - `26.4`: `show_advancement_messages`）を制御した上で、他プレイヤーへ `/advancement grant @a only <adv_id>` を実行します。
    4. 同期バージョン `#server_ver` をインクリメント（`sync/bump_version`）し、オフラインだったプレイヤーが次回ログインした際に O(1) 判定（`unless score @s <ns>.ver = #server_ver <ns>.tmp`）で未付与の達成済み進捗を自動同期します。
    5. 初回達成通知（`config.notify_first_clear == 1b`）が有効な場合、`tellraw @a` で初回達成者名と進捗名（バニラは `translate`）をサーバー全員へ1回のみ通知します。
  - `config.sync_to_players` が `0b`（OFF）の場合:
    - `/advancement grant` は実行せず、個人の `L` キー進捗は独立のまま維持します。
    - 別のプレイヤーが同じ進捗を自力達成した際、そのプレイヤーを `achievers` リストへ追加記録します（初回達成者は最初に達成したプレイヤーのまま保持）。

---

## 3. バージョンプロファイルと互換性トランスパイル設計

`misode/mcmeta` の全11リリース公式データ検証結果に基づき、以下のバージョンプロファイル仕様を `packages/core/src/catalog/versions.ts` に定義します。

### 3.1 対応バージョンプロファイル一覧（公式 `version.json` 準拠）

| バージョンID | `pack.mcmeta` 方式 | `data_pack_version` | 進捗通知ゲームルール | コマンドフィードバックゲームルール | Predicate / Criteria 世代 | バニラ表示進捗総数 |
| :--- | :--- | :---: | :--- | :--- | :---: | :---: |
| `1.21.6` | `legacy` (`pack_format` + `supported_formats`) | `80` | `announceAdvancements` | `sendCommandFeedback` | `v1_21` | `124` |
| `1.21.7` | `legacy` | `81` | `announceAdvancements` | `sendCommandFeedback` | `v1_21` | `124` |
| `1.21.8` | `legacy` | `81` | `announceAdvancements` | `sendCommandFeedback` | `v1_21` | `124` |
| `1.21.9` | `range` (`min_format` / `max_format`) | `[88, 0]` | `announceAdvancements` | `sendCommandFeedback` | `v1_21` | `124` |
| `1.21.10` | `range` | `[88, 0]` | `announceAdvancements` | `sendCommandFeedback` | `v1_21` | `124` |
| `1.21.11` | `range` | `[94, 1]` | `show_advancement_messages` | `send_command_feedback` | `v1_21` | `125` |
| `26.1` | `range` | `[101, 1]` | `show_advancement_messages` | `send_command_feedback` | `v1_21` | `125` |
| `26.1.2` | `range` | `[101, 1]` | `show_advancement_messages` | `send_command_feedback` | `v1_21` | `125` |
| `26.2` | `range` | `[107, 1]` | `show_advancement_messages` | `send_command_feedback` | `v26_2` | `126` |
| `26.3` | `range` | `[121, 0]` | `show_advancement_messages` | `send_command_feedback` | `v26_3` | `126` |
| `26.4` | `range` | `[129, 0]` | `show_advancement_messages` | `send_command_feedback` | `v26_3` | `127` |

### 3.2 `pack.mcmeta` 生成規則

- `legacy`（`1.21.6` - `1.21.8`）:
  ```json
  {
    "pack": {
      "description": "<pack.description>",
      "pack_format": 81,
      "supported_formats": [80, 81]
    }
  }
  ```
- `range`（`1.21.9` - `26.4`）: 非推奨の `pack_format` キーは出力せず、`min_format` / `max_format` のみを出力します。
  ```json
  {
    "pack": {
      "description": "<pack.description>",
      "min_format": [129, 0],
      "max_format": [129, 0]
    }
  }
  ```

### 3.3 Criteria / Predicate 3世代トランスパイル規則

共通プロジェクトスキーマの宣言的条件（`ConditionTemplate`）を、ターゲットバージョンの `predicateGeneration` に応じて以下の通り自動変換します。

| 宣言的条件 (`kind`) | `v1_21` (`1.21.6` - `26.1.2`) | `v26_2` (`26.2`) | `v26_3` (`26.3` - `26.4`) |
| :--- | :--- | :--- | :--- |
| `kill_entity` | `entity: [{condition:"minecraft:entity_properties", entity:"this", predicate:{type:"<id>"}}]` | `entity: [{condition:"minecraft:entity_properties", entity:"this", predicate:{"minecraft:entity_type":"<id>"}}]` | `entity: {type:"minecraft:entity_properties", entity:"this", predicate:{"minecraft:entity_type":"<id>"}}` |
| `visit_biome` | `player: [{condition:"minecraft:entity_properties", entity:"this", predicate:{location:{biomes:"<id>"}}}]` | `player: [{condition:"minecraft:entity_properties", entity:"this", predicate:{"minecraft:location":{biomes:"<id>"}}}]` | `player: {type:"minecraft:location_check", predicate:{biomes:"<id>"}}` |
| `place_block` | `location: [{condition:"minecraft:block_state_property", block:"<id>"}]` | `location: [{condition:"minecraft:block_state_property", block:"<id>"}]` | `location: {type:"minecraft:match_block", blocks:"<id>"}` |
| `craft_recipe` | `recipe_id: "<id>"` | `recipe_id: "<id>"` | `recipes: "<id>"` |
| `breed_animal` | `child: [{condition:"minecraft:entity_properties", entity:"this", predicate:{type:"<id>"}}]` | `child: [{condition:"minecraft:entity_properties", entity:"this", predicate:{"minecraft:entity_type":"<id>"}}]` | `child: {type:"minecraft:entity_properties", entity:"this", predicate:{"minecraft:entity_type":"<id>"}}` |
| `tame_animal` | `entity: [{condition:"minecraft:entity_properties", entity:"this", predicate:{type:"<id>"}}]` | `entity: [{condition:"minecraft:entity_properties", entity:"this", predicate:{"minecraft:entity_type":"<id>"}}]` | `entity: {type:"minecraft:entity_properties", entity:"this", predicate:{"minecraft:entity_type":"<id>"}}` |
| `obtain_item` | `items: [{items:"<id>", count?...}]`（全世代共通） | 同左 | 同左 |
| `consume_item` | `item: {items:"<id>"}`（全世代共通） | 同左 | 同左 |
| `change_dimension` | `to: "<dim>"`（全世代共通） | 同左 | 同左 |
| `villager_trade` | `item?: {items:"<id>"}`（全世代共通） | 同左 | 同左 |
| `impossible` | `trigger: "minecraft:impossible"`（全世代共通） | 同左 | 同左 |
| `raw` | ユーザー指定の `trigger` と `conditions` をそのまま出力 | 同左 | 同左 |

### 3.4 バニラ進捗のバージョン差分（公式 `misode/mcmeta` 確認済み）

| 追加バージョン | 進捗リソースID | カテゴリ | 親進捗 | アイコン | フレーム |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `1.21.6` 基準 | 124種（Story 16 / Nether 23 / End 9 / Adventure 46 / Husbandry 30） | 全5カテゴリ | 各ツリー定義 | 公式アイコン | 公式フレーム |
| `1.21.11` 追加 | `minecraft:adventure/spear_many_mobs` | `adventure` | `minecraft:adventure/kill_a_mob` | `minecraft:iron_spear` | `goal` |
| `26.2` 追加 | `minecraft:husbandry/uh_oh` | `husbandry` | `minecraft:husbandry/root` | `minecraft:tnt` | `task` |
| `26.4` 追加 | `minecraft:adventure/what_goes_around_comes_around` | `adventure` | `minecraft:adventure/kill_a_mob` | `minecraft:ice_ball` | `task` |

---

## 4. 共通プロジェクトスキーマ詳細仕様

JSON Schema Draft 2020-12 定義ファイルは [packages/core/schemas/advancement-project.schema.json](../packages/core/schemas/advancement-project.schema.json) に配置し、Web GUI・CLI・AIスキル（`SKILL.md`）のすべてで共通利用します。

### 4.1 トップレベル構造（`AdvancementProject`）

```json
{
  "schemaVersion": "1.0.0",
  "pack": {
    "name": "サーバー共有進捗パック",
    "namespace": "adv_share",
    "description": "サーバー全員で進捗を共有閲覧できるデータパック",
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
  "customTabs": [],
  "externalPacks": []
}
```

### 4.2 バリデーションルールおよびエラーコード体系

`packages/core/src/schema/validator.ts` で以下の検証を実施し、機械判定可能な `code`・該当JSONパス `path`・日本語メッセージ `message` の配列を返却します。

| エラーコード | 検証内容 |
| :--- | :--- |
| `INVALID_SCHEMA_VERSION` | `schemaVersion` が `"1.0.0"` でない |
| `UNSUPPORTED_MC_VERSION` | `pack.targetVersion` が対応バージョン一覧（`1.21.6` - `26.4`）に含まれない |
| `INVALID_NAMESPACE` | 名前空間が `^[a-z0-9_-]{2,32}$` に一致しない、または予約名 `minecraft` を指定している |
| `INVALID_TRIGGER_NAME` | `settings.triggerName` が `^[a-z0-9_.-]{1,16}$`（スコアボード目標名の安全長）に一致しない |
| `INVALID_RESOURCE_ID` | アイテムID・エンティティID・バイオームID・背景パス等が Minecraft リソースID形式に違反（`.png` 拡張子混入含む） |
| `INVALID_NODE_ID` | タブIDまたはノードIDが `^[a-z0-9_/-]{1,64}$` に違反、またはパストラバーサル（`..`）を含む |
| `DUPLICATE_TAB_ID` | `customTabs` 内で `id` が重複している |
| `DUPLICATE_NODE_ID` | 同一タブ内でノード `id` が重複している |
| `MISSING_ROOT_BACKGROUND` | ルート進捗（タブ定義）に `background` が指定されていない、または `.png` を含んでいる |
| `FORBIDDEN_CHILD_BACKGROUND` | 非ルート進捗ノードに `background` が指定されている |
| `MISSING_PARENT_NODE` | ノードの `parentId` が存在しないノード（`root` または同一タブ内ノード以外）を参照している |
| `CYCLIC_PARENT_REFERENCE` | ノード間の `parentId` 参照に循環（サイクル）が存在する |
| `EMPTY_CRITERIA` | 進捗ノードの `criteria` が0件である |
| `DUPLICATE_CRITERION_KEY` | 同一進捗ノード内で条件キーが重複している |
| `REQUIREMENTS_MISMATCH` | カスタム `requirements` が `criteria` のキー集合と整合していない |
| `UNSAFE_TEXT_NEWLINE` | タイトル・説明・コマンド等にマクロ展開破綻や `.mcfunction` インジェクションを起こす改行文字（`\r` / `\n`）が含まれている |
| `INVALID_SETTING_RANGE` | `pageSize`（`4` - `12`）や `pollBatchSize`（`1` - `32`）が許容範囲外である |
| `DUPLICATE_EXTERNAL_ADVANCEMENT` | 外部データパック進捗IDが重複または不正形式である |

---

## 5. 外部データパックZIPパーサー設計（Phase 3/5 実装指針）

### 5.1 セキュリティ制限

ブラウザ上での DoS（ZIPボム）や不正パス処理を防止するため、展開前に以下を厳格にチェックします。

- 圧縮ZIPファイル上限サイズ: `20 MB`
- 展開後総サイズ上限: `50 MB`
- エントリ（ファイル）総数上限: `5,000` 件
- 単一進捗 JSON ファイルサイズ上限: `2 MB`
- パストラバーサル（`../`、先頭 `/`、バックスラッシュ混入）を含むエントリの即時拒否

### 5.2 進捗抽出アルゴリズム

1. ZIP 内の全エントリから `^data/([a-z0-9_.-]+)/advancement/([a-z0-9_./-]+)\.json$` に一致するファイルを抽出する（1.20以前の複数形 `advancements/` のみ存在する場合は警告付きで検出）。
2. `recipes/` 配下（レシピ解放用隠し進捗）および `display` プロパティを持たない内部検知用進捗はデフォルトで除外する。
3. 各進捗 JSON からリソースID（`<namespace>:<path>`）、`parent`、`display.icon.id`、`display.frame`、`display.title`（`text` または `translate`）、`display.description` を抽出し、`ExternalPackEntry` 構造へ変換する。

---

## 6. 今後のフェーズとの接続

- **Phase 2（本フェーズ）**: `docs/architecture.md`、`packages/core` の基盤・JSON Schema・TypeScript型定義・厳密バリデータ・全11バージョンプロファイル・公式 `misode/mcmeta` 由来バニラ進捗カタログ（127種）・単体テスト・サンプルJSONを完成させる。
- **Phase 3**: `packages/core` に Criteria トランスパイラ、Dialog GUI / 共有同期 / ハイブリッド検知のデータパック生成エンジン、外部ZIPパーサー、出力ZIPビルダー、および `world-atlas-datapack` 相当の全自動整合性テストを実装する。
- **Phase 4**: `packages/cli` および `skills/minecraft-custom-advancement/SKILL.md` を実装し、チャットAI・エージェントAI双方の自然言語変換フローを検証する。
- **Phase 5**: `web/` 静的Web GUI を実装し、GitHub Pages 配信設定まで完了する。
