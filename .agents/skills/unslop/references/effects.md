# コードによるビジュアル表現（Effects）

任意のオプションとして、主役ビジュアルをページのパレット・世界観へ溶け込ませるためのコード表現手法。方向性（Direction）に合う場合のみ主役 1 箇所へ適用し、装飾の乱用は避ける。

## 手法の選択

- **グリフ描画（Glyphs）**: 画像の明度をプロダクト固有の文字集合（開発ツールなら `. : / { } < > = #`、計器なら `. : | + -` 等）の等幅グリッドで表現する。セル幅は `6–10px`、等幅パートナー書体を使用。
- **ハーフトーンドット（Halftone dots）**: 明度に応じた円ドットを単色インクで描画。エディトリアル・印刷物的な世界観に適合。
- **ディザリング（Dithering）**: 誤差拡散または組織的ディザで階調の 2〜3 色へ減色。レトロ・技術的・クラフト感のある世界観に適合（読み込み時に 1 回のみ実行）。
- **デュオトーン（Duotone）**: 明度をニュートラル最深色とアクセント／Primary テキスト色の 2 色へ写像し、外部画像をパレットへなじませる。

## パフォーマンス規約

- ピクセル読み取り（`getImageData`）は画像読み込み時に 1 回のみ行い、アニメーションループ内では呼ばない。
- アニメーションさせる場合も 8〜12 fps 程度・一部セルのみの緩やかな変化に抑え、`IntersectionObserver` で画面外停止し、`prefers-reduced-motion` では静止画とする。
- `devicePixelRatio` は最大 `2` で上限をかける。

---

Adapted from **unslop** by Damir Sokolovsky ([@heydamir](https://x.com/heydamir), https://github.com/heydamir/unslop), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Keep this credit in copies and adaptations.
