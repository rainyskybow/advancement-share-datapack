# Minecraft バージョン差分ノート（1.21.6 - 26.4）

データ出典: https://github.com/misode/mcmeta (`1.21.6-summary` - `26.4-summary`)

本プロジェクトの宣言的条件テンプレート（`obtain_item`, `kill_entity`, `visit_biome`, `place_block`, `craft_recipe` 等）を使用していれば、以下のバージョン差分はビルド時に **完全自動変換** されます。本ノートは `targetVersion` の選定や上級者向け `raw` 条件を記述する際の参考資料です。

---

## 1. バージョン別仕様マトリクス

| `targetVersion` | `pack.mcmeta` 形式 | Data Pack Format | 進捗通知ゲームルール | Predicate 世代 | バニラ表示進捗数 |
| :--- | :--- | :---: | :--- | :---: | :---: |
| `1.21.6` | `pack_format` + `supported_formats` | `80` | `announceAdvancements` | `v1_21` | `124` |
| `1.21.7` / `1.21.8` | `pack_format` + `supported_formats` | `81` | `announceAdvancements` | `v1_21` | `124` |
| `1.21.9` / `1.21.10` | `min_format` / `max_format` | `[88, 0]` | `announceAdvancements` | `v1_21` | `124` |
| `1.21.11` | `min_format` / `max_format` | `[94, 1]` | `show_advancement_messages` | `v1_21` | `125` |
| `26.1` / `26.1.2` | `min_format` / `max_format` | `[101, 1]` | `show_advancement_messages` | `v1_21` | `125` |
| `26.2` | `min_format` / `max_format` | `[107, 1]` | `show_advancement_messages` | `v26_2` | `126` |
| `26.3` | `min_format` / `max_format` | `[121, 0]` | `show_advancement_messages` | `v26_3` | `126` |
| `26.4` | `min_format` / `max_format` | `[129, 0]` | `show_advancement_messages` | `v26_3` | `127` |

## 2. バージョン間で追加された公式バニラ進捗

- `1.21.11` 追加: `minecraft:adventure/spear_many_mobs`（アイコン: `minecraft:iron_spear`、フレーム: `goal`）
- `26.2` 追加: `minecraft:husbandry/uh_oh`（アイコン: `minecraft:tnt`、フレーム: `task`）
- `26.4` 追加: `minecraft:adventure/what_goes_around_comes_around`（アイコン: `minecraft:ice_ball`、フレーム: `task`）

## 3. 上級者向け `raw` 条件を記述する際の破壊的変更点

- **`v1_21` (`1.21.6` - `26.1.2`)**:
  - `entity` / `player` 条件は配列形式 `[ { "condition": "minecraft:entity_properties", ... } ]`
  - Entity Predicate キーは非名前空間形式（`"type"`, `"location"`, `"equipment"`）
  - クラフト条件は `"recipe_id"`、ブロック設置は `"minecraft:block_state_property"`
- **`v26_2` (`26.2`)**:
  - Entity Predicate キーが名前空間付き（`"minecraft:entity_type"`, `"minecraft:location"`, `"minecraft:equipment"`）へ変更
- **`v26_3` (`26.3` - `26.4`)**:
  - `entity` / `player` / `location` 条件の配列略記が廃止され単一オブジェクトになり、キー名が `"condition"` から `"type"` へ変更
  - クラフト条件は `"recipes"`、ブロック設置は `{ "type": "minecraft:match_block", "blocks": "..." }` へ変更
