/**
 * Web GUI 内蔵のサーバー導入手順・ゲーム内操作ガイド・OP管理コマンド・GitHub Pages 静的配信アセット一覧。
 */

import { useId } from 'react';
import type { AdvancementProject } from '@advancement-share/core';
import { CopyButton } from './CopyButton.js';

interface GuideViewProps {
  project: AdvancementProject;
  onNotify: (type: 'info' | 'success' | 'error', text: string) => void;
}

export function GuideView({ project, onNotify }: GuideViewProps) {
  const ns = project.pack.namespace || 'adv_share';
  const trig = project.settings.triggerName || 'adv_share';
  const cmdCaptionId = useId();

  const adminCommands = [
    { label: 'OP専用 管理メニューを開く', cmd: `/function ${ns}:admin/menu` },
    { label: 'Lキー全員自動付与 ON/OFF 切替', cmd: `/function ${ns}:admin/toggle_sync` },
    { label: '初回達成チャット通知 ON/OFF 切替', cmd: `/function ${ns}:admin/toggle_notify` },
    { label: 'オンライン全員の既達成進捗を一括再スキャン', cmd: `/function ${ns}:admin/rescan` },
    { label: 'サーバー進捗データの初期化（確認画面付き）', cmd: `/function ${ns}:admin/confirm_reset` },
    { label: '一般プレイヤー向け コマンド起動', cmd: `/trigger ${trig} set 1` },
  ];

  return (
    <div className="page-scroll">
      <div className="page-container">
        <div className="card-grid-2">
          <section className="panel">
            <h2>1. Minecraft サーバーへの導入手順</h2>
            <p>対応環境: Minecraft Java Edition 1.21.6 - 26.4（バニラ / Paper / Spigot / Fabric、クライアントMOD不要）</p>
            <ol className="guide-list">
              <li>画面右上の「データパック書き出し」ボタンをクリックして <code className="mono">.zip</code> ファイルをダウンロードします。</li>
              <li>サーバーの <code className="mono">&lt;ワールドフォルダ&gt;/datapacks/</code> へダウンロードした <code className="mono">.zip</code> をそのまま配置します（解凍不要）。</li>
              <li><strong>サーバーを再起動</strong>（シングルプレイの場合はワールドを開き直し）します。公式 Dialog レジストリをクライアントへ反映するため、初回導入時は再起動を推奨します。</li>
              <li>既存ワールドへの途中導入時は、OP権限で <code className="mono">/function {ns}:admin/rescan</code> を実行すると過去の達成進捗を取り込めます。</li>
            </ol>
          </section>

          <section className="panel">
            <h2>2. ゲーム内での開き方（非OPプレイヤー対応）</h2>
            <ul className="guide-list">
              <li>
                <strong>ポーズ画面（標準・メイン導線）</strong>: <kbd>Esc</kbd> キーでポーズ画面を開き、「サーバー進捗一覧」ボタンをクリックします。
              </li>
              <li>
                <strong>チャットコマンド（補助導線）</strong>: <code className="mono">/trigger {trig} set 1</code> を実行します。
              </li>
              <li>
                <strong>閲覧機能</strong>: 全体の達成率プログレスバー、カテゴリ別一覧、フィルタ（すべて / 達成済み / 未達成）、ページ送り、ホバーでの初回達成者プレビュー、クリックでの詳細画面（アイコン・達成順・達成者リスト）が利用できます。
              </li>
              <li>
                <strong>オリジナル進捗</strong>: 追加したオリジナル進捗タブは通常の <kbd>L</kbd> キー進捗画面にもツリー表示されます。
              </li>
            </ul>
          </section>
        </div>

        <section className="panel">
          <h2>3. 現在のプロジェクト用コマンド一覧（クリックでコピー）</h2>
          <div
            className="table-wrapper"
            tabIndex={0}
            role="region"
            aria-labelledby={cmdCaptionId}
          >
            <table className="data-table">
              <caption id={cmdCaptionId} className="visually-hidden">
                現在のプロジェクト用 Minecraft サーバー管理・起動コマンド一覧
              </caption>
              <thead>
                <tr>
                  <th scope="col">用途</th>
                  <th scope="col">コマンド</th>
                  <th scope="col" className="col-action">操作</th>
                </tr>
              </thead>
              <tbody>
                {adminCommands.map((item) => (
                  <tr key={item.cmd}>
                    <td data-label="用途">{item.label}</td>
                    <td data-label="コマンド">
                      <code className="mono">{item.cmd}</code>
                    </td>
                    <td data-label="操作">
                      <CopyButton
                        text={item.cmd}
                        label="コピー"
                        targetName={item.label}
                        onResult={(ok) =>
                          onNotify(
                            ok ? 'success' : 'error',
                            ok
                              ? `コマンドをコピーしました: ${item.cmd}`
                              : 'クリップボードへのコピーに失敗しました。',
                          )
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel">
          <h2>4. 静的配信アセット（GitHub Pages 直接リンク）</h2>
          <p>
            本Webアプリと同じ GitHub Pages 上から、AIスキルファイル・JSON Schema・サンプルJSONを直接ダウンロード・参照できます。
          </p>
          <ul className="guide-list guide-list-primary">
            <li>
              <a className="link-anchor" href="./minecraft-advancement-chat-ai.md" target="_blank" rel="noopener noreferrer">
                minecraft-advancement-chat-ai.md
              </a>{' '}
              — ChatGPT / Claude / Gemini 等 Web チャットAI向け 単一ファイル完結型スキル
            </li>
            <li>
              <a className="link-anchor" href="./SKILL.md" target="_blank" rel="noopener noreferrer">
                SKILL.md
              </a>{' '}
              — Agent Skills 仕様準拠スキル定義（コーディングAIエージェント向け）
            </li>
            <li>
              <a className="link-anchor" href="./advancement-project.schema.json" target="_blank" rel="noopener noreferrer">
                advancement-project.schema.json
              </a>{' '}
              — 共通プロジェクト JSON Schema (Draft 2020-12)
            </li>
            <li>
              <a className="link-anchor" href="./sample-project.json" target="_blank" rel="noopener noreferrer">
                sample-project.json
              </a>{' '}
              — 共通プロジェクトJSONサンプル
            </li>
          </ul>
        </section>

        <section className="panel">
          <h2>5. データ出典・参照リポジトリ・権利表記</h2>
          <ul className="guide-list">
            <li>
              バニラ進捗カタログ・バージョン仕様データ作成元:{' '}
              <a className="link-anchor" href="https://github.com/misode/mcmeta" target="_blank" rel="noopener noreferrer">
                misode/mcmeta
              </a>
            </li>
            <li>
              ゲーム内公式 Dialog GUI 設計リファレンス元:{' '}
              <a className="link-anchor" href="https://github.com/rainyskybow/world-atlas-datapack" target="_blank" rel="noopener noreferrer">
                rainyskybow/world-atlas-datapack
              </a>
            </li>
            <li>
              ソースコードリポジトリ:{' '}
              <a className="link-anchor" href="https://github.com/rainyskybow/advancement-share-datapack" target="_blank" rel="noopener noreferrer">
                rainyskybow/advancement-share-datapack
              </a>
            </li>
            <li>
              権利・非公式表記: Minecraft のゲーム内データ・リソースID・翻訳キー等の権利は Mojang AB / Microsoft に帰属します。本ツールは非公式のコミュニティツールであり、Mojang AB または Microsoft の公式・提携製品ではありません。
            </li>
            <li>
              通信・プライバシー: プロジェクト編集・外部ZIP解析・データパック生成はすべてブラウザ内で完結し、編集内容やファイルは外部へ送信されません（表示用 Web フォントの Noto Sans JP / JetBrains Mono のみ Google Fonts から Referer なしで取得し、遮断環境ではシステムフォントへ自動フォールバックします）。
            </li>
            <li>実装・設計担当モデル: Gemini 4 Neon</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
