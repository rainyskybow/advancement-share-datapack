# 進捗条件テンプレート（ConditionTemplate）カタログ

共通プロジェクトJSONの `criteria[]` に記述できる全12種の条件テンプレートと、よく使う Minecraft ID の早見表です。

---

## 1. 全12種の条件テンプレート記述例

### 1.1 アイテムを入手する (`obtain_item`)
```json
{
  "key": "get_diamond_stack",
  "kind": "obtain_item",
  "item": "minecraft:diamond",
  "minCount": 64
}
```
- `item` にはタグ指定（例: `"#minecraft:logs"`, `"#minecraft:wool"`）も使用できます。
- `minCount` を省略した場合は1個以上の所持で達成します。

### 1.2 モブを討伐する (`kill_entity`)
```json
{
  "key": "slay_warden",
  "kind": "kill_entity",
  "entity": "minecraft:warden"
}
```

### 1.3 バイオームを訪れる (`visit_biome`)
```json
{
  "key": "enter_cherry_grove",
  "kind": "visit_biome",
  "biome": "minecraft:cherry_grove"
}
```

### 1.4 アイテムを食べる・飲む (`consume_item`)
```json
{
  "key": "eat_enchanted_apple",
  "kind": "consume_item",
  "item": "minecraft:enchanted_golden_apple"
}
```

### 1.5 ブロックを設置する (`place_block`)
```json
{
  "key": "place_beacon",
  "kind": "place_block",
  "block": "minecraft:beacon"
}
```
- タグ指定（例: `"#minecraft:beds"`, `"#minecraft:candles"`）も全対応バージョンで自動変換されます。

### 1.6 別ディメンションへ移動する (`change_dimension`)
```json
{
  "key": "go_to_end",
  "kind": "change_dimension",
  "toDimension": "minecraft:the_end"
}
```
- 主なディメンションID: `"minecraft:overworld"`, `"minecraft:the_nether"`, `"minecraft:the_end"`

### 1.7 レシピをクラフトする (`craft_recipe`)
```json
{
  "key": "craft_netherite_ingot",
  "kind": "craft_recipe",
  "recipe": "minecraft:netherite_ingot"
}
```

### 1.8 村人と取引する (`villager_trade`)
```json
{
  "key": "trade_emerald_book",
  "kind": "villager_trade",
  "item": "minecraft:enchanted_book"
}
```
- `item` を省略すると任意の村人取引で達成します。

### 1.9 動物を繁殖させる (`breed_animal`)
```json
{
  "key": "breed_axolotl",
  "kind": "breed_animal",
  "entity": "minecraft:axolotl"
}
```
- `entity` を省略すると任意の動物繁殖で達成します。

### 1.10 動物を手懐ける (`tame_animal`)
```json
{
  "key": "tame_wolf",
  "kind": "tame_animal",
  "entity": "minecraft:wolf"
}
```
- `entity` を省略すると任意の手懐けで達成します。

### 1.11 手動・イベントコマンド達成 (`impossible`)
```json
{
  "key": "event_clear",
  "kind": "impossible"
}
```
- サーバー運営が `/advancement grant <player> only <namespace>:custom/<tab_id>/<node_id>` で付与する用途に使用します。

### 1.12 上級者向け Raw 条件 (`raw`)
```json
{
  "key": "high_altitude_sleep",
  "kind": "raw",
  "trigger": "minecraft:slept_in_bed",
  "conditions": {}
}
```
- `raw` はそのまま Advancement JSON へ出力されるため、ターゲットバージョンの Predicate 世代差（`references/version-notes.md` 参照）に注意してください。

---

## 2. 複数条件（AND / OR / custom）の例

### いずれか1つ達成（OR）
```json
{
  "criteria": [
    { "key": "kill_wither", "kind": "kill_entity", "entity": "minecraft:wither" },
    { "key": "kill_dragon", "kind": "kill_entity", "entity": "minecraft:ender_dragon" }
  ],
  "requirementMode": "any"
}
```

### カスタム条件式（`(A OR B) AND C`）
```json
{
  "criteria": [
    { "key": "has_ruby_apple", "kind": "obtain_item", "item": "minecraft:golden_apple" },
    { "key": "has_totem", "kind": "obtain_item", "item": "minecraft:totem_of_undying" },
    { "key": "go_nether", "kind": "change_dimension", "toDimension": "minecraft:the_nether" }
  ],
  "requirementMode": "custom",
  "requirements": [
    ["has_ruby_apple", "has_totem"],
    ["go_nether"]
  ]
}
```

---

## 3. よく使う背景テクスチャアセットID（ルート進捗用・`.png` なし）

- `"minecraft:gui/advancements/backgrounds/stone"`（石・ストーリー標準）
- `"minecraft:gui/advancements/backgrounds/nether"`（ネザー標準）
- `"minecraft:gui/advancements/backgrounds/end"`（ジ・エンド標準）
- `"minecraft:gui/advancements/backgrounds/adventure"`（冒険標準）
- `"minecraft:gui/advancements/backgrounds/husbandry"`（農業標準）
- `"minecraft:block/stone_bricks"`（石レンガ）
- `"minecraft:block/deepslate_tiles"`（深層岩タイル）
- `"minecraft:block/packed_ice"`（氷塊）
- `"minecraft:block/cherry_planks"`（サクラの板材）
- `"minecraft:block/purpur_block"`（プルプァブロック）
