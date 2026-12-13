/**
 * WebチャットAI（ChatGPT / Claude / Gemini 等）およびコーディングAIエージェントとの連携画面。
 * 単一完結スキル（minecraft-advancement-chat-ai.md）のダウンロード・コピー、
 * プロンプト例のコピー、およびAI出力JSONの自動抽出・検証・新規/マージインポートを提供します。
 */

import { useState } from 'react';
import { validateProject } from '@advancement-share/core';
import type { AdvancementProject, ValidationResult } from '@advancement-share/core';
import standaloneSkillMd from '../../../skills/minecraft-advancement-chat-ai.md?raw';
import { autoLayoutTabNodes, generateUniqueId, triggerFileDownload } from '../utils/project-helpers.js';

interface AiWorkflowViewProps {
  project: AdvancementProject;
  onReplaceProject: (next: AdvancementProject) => void;
  onMergeCustomTabs: (next: AdvancementProject) => void;
  onNotify: (type: 'info' | 'success' | 'error', text: string) => void;
}

const SAMPLE_PROMPT = `添付した minecraft-advancement-chat-ai.md のルールに従って、Minecraft 26.4 向けの advancement-project.json を作成してください。
「サーバー開拓記」というタブを追加して、以下の進捗を入れたいです。

1. 開拓の第一歩: 丸石を64個同時に集める（task、報酬に経験値50）
2. 桜並木の発見: サクラの林バイオームを訪れる（親は開拓の第一歩、task）
3. 紅蓮の討伐者: ブレイズまたはウィザースケルトンを倒す（親はルート、goal、報酬に経験値150と金のリンゴ2個）
4. 希望の灯火: ビーコンを設置する（親は紅蓮の討伐者、challenge、報酬に経験値500）`;

/**
 * チャットAIの応答テキストから JSON 部分（```json ... ``` 囲みや前後の説明文）を安全に抽出します。
 */
function extractJsonFromAiOutput(rawText: string): string {
  const trimmed = rawText.trim();
  const fenced = /```(?:json)?\s*\r?\n([\s\S]*?)\r?\n```/i.exec(trimmed);
  if (fenced && fenced[1]) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export function AiWorkflowView({
  project,
  onReplaceProject,
  onMergeCustomTabs,
  onNotify,
}: AiWorkflowViewProps) {
  const [aiJsonInput, setAiJsonInput] = useState('');
  const [parseError, setParseError] = useState('');
  const [parsedProject, setParsedProject] = useState<AdvancementProject | null>(null);
  const [validation, setValidation] = useState<ValidationResult | null>(null);

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      onNotify('success', `${label}をクリップボードへコピーしました。`);
    } catch {
      onNotify('error', 'クリップボードへのコピーに失敗しました。ダウンロードをご利用ください。');
    }
  }

  function handleInspectInput(raw: string) {
    setAiJsonInput(raw);
    setParseError('');
    setParsedProject(null);
    setValidation(null);

    if (!raw.trim()) return;
    const candidate = extractJsonFromAiOutput(raw);
    let obj: unknown;
    try {
      obj = JSON.parse(candidate);
    } catch (err) {
      setParseError(`JSON解析エラー: ${err instanceof Error ? err.message : String(err)}`);
      return;
    }

    const res = validateProject(obj);
    setValidation(res);
    if (res.valid) {
      setParsedProject(obj as AdvancementProject);
    }
  }

  function handleApplyReplace() {
    if (!parsedProject) return;
    const laidOut: AdvancementProject = {
      ...parsedProject,
      customTabs: parsedProject.customTabs.map((t) => autoLayoutTabNodes(t)),
    };
    onReplaceProject(laidOut);
    onNotify('success', 'AI出力JSONを新規プロジェクトとして読み込みました。進捗ツリーエディタで確認できます。');
  }

  function handleApplyMergeTabs() {
    if (!parsedProject) return;
    if (parsedProject.customTabs.length === 0) {
      onNotify('info', 'インポート元JSONにオリジナル進捗タブ（customTabs）が含まれていません。');
      return;
    }

    const existingIds = new Set<string>([
      ...project.customTabs.map((t) => t.id),
      ...project.externalPacks.map((e) => e.id),
    ]);

    const mergedTabs = parsedProject.customTabs.map((tab) => {
      const nextId = existingIds.has(tab.id)
        ? generateUniqueId(tab.id.slice(0, 24), existingIds)
        : tab.id;
      existingIds.add(nextId);
      return autoLayoutTabNodes({ ...tab, id: nextId });
    });

    onMergeCustomTabs({
      ...project,
      customTabs: [...project.customTabs, ...mergedTabs],
    });
    onNotify(
      'success',
      `AI出力から ${mergedTabs.length} 件のオリジナル進捗タブを現在のプロジェクトへマージしました。`,
    );
  }

  const appendPrompt = `添付した minecraft-advancement-chat-ai.md のルールに従い、以下の既存プロジェクトJSONの customTabs へ新しいオリジナル進捗タブを追記した完全な advancement-project.json を出力してください。\n\n追加したい内容:\n（ここに作りたい進捗を日本語で書いてください）\n\n既存のプロジェクトJSON:\n${JSON.stringify(project, null, 2)}`;

  return (
    <div className="page-scroll">
      <div className="page-container">
        <div className="card-grid-2">
          {/* ステップ1: 単一スキルMDの入手 */}
          <section className="panel">
            <h2>ステップ 1: 単一完結スキル (.md) を入手する</h2>
            <p>
              ChatGPT / Claude / Gemini などの Web チャットAI へ <strong>この1ファイルだけを添付</strong> して作りたい進捗を伝えるだけで、インポート可能な JSON を生成できます。
            </p>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  triggerFileDownload(
                    standaloneSkillMd,
                    'minecraft-advancement-chat-ai.md',
                    'text/markdown; charset=utf-8',
                  );
                  onNotify('success', 'minecraft-advancement-chat-ai.md をダウンロードしました。');
                }}
              >
                minecraft-advancement-chat-ai.md をダウンロード
              </button>
              <button
                type="button"
                className="btn btn-accent"
                onClick={() => void copyText(standaloneSkillMd, '単一完結スキル全文')}
              >
                全文をコピー
              </button>
            </div>
            <div className="field-hint">
              直リンク（GitHub Pages 配信ファイル）:{' '}
              <a className="link-anchor" href="./minecraft-advancement-chat-ai.md" target="_blank" rel="noreferrer">
                ./minecraft-advancement-chat-ai.md
              </a>
            </div>
          </section>

          {/* ステップ2: プロンプト例コピー */}
          <section className="panel">
            <h2>ステップ 2: チャットAIへ依頼プロンプトを送る</h2>
            <p>
              ダウンロードした <span className="mono">.md</span> ファイルをチャットAIへ添付し、以下のテンプレートを参考に作りたい進捗を日本語で伝えてください。
            </p>
            <pre className="code-block">{SAMPLE_PROMPT}</pre>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-sm btn-accent"
                onClick={() => void copyText(SAMPLE_PROMPT, '新規作成用プロンプト例')}
              >
                新規作成プロンプト例をコピー
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => void copyText(appendPrompt, '現在のプロジェクト追記用プロンプト')}
              >
                現在のJSON付き追記プロンプトをコピー
              </button>
            </div>
          </section>
        </div>

        {/* ステップ3: AI出力JSONの取り込み */}
        <section className="panel">
          <h2>ステップ 3: AI が出力した JSON を貼り付けてインポート</h2>
          <p>
            チャットAIの返答全文（コードブロック記号や前後の説明文が付いたままでも可）を下の欄へ貼り付けるか、保存した <span className="mono">.json</span> ファイルを読み込んでください。自動で厳密バリデーションを実行します。
          </p>

          <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            <label className="btn btn-sm">
              .json ファイルを選択して読み込む
              <input
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  void f.text().then((txt) => handleInspectInput(txt));
                  e.target.value = '';
                }}
              />
            </label>
            {aiJsonInput ? (
              <button type="button" className="btn btn-sm" onClick={() => handleInspectInput('')}>
                入力をクリア
              </button>
            ) : null}
          </div>

          <div className="field">
            <textarea
              rows={10}
              placeholder='ここに ChatGPT / Claude / Gemini が出力した JSON を貼り付けてください...'
              value={aiJsonInput}
              onChange={(e) => handleInspectInput(e.target.value)}
            />
          </div>

          {parseError ? (
            <div className="toast-banner error" style={{ borderRadius: '8px' }}>
              <span>{parseError}</span>
            </div>
          ) : null}

          {validation && !validation.valid ? (
            <div className="form-section" style={{ borderColor: 'rgba(239,68,68,0.45)' }}>
              <strong style={{ color: '#fca5a5' }}>
                検証エラーが {validation.errors.length} 件あります（このエラー内容をそのままAIへ伝えて修正依頼できます）
              </strong>
              <ul className="validation-list">
                {validation.errors.map((err, i) => (
                  <li key={i} className="validation-item">
                    <div>
                      <span className="validation-code">{err.code}</span>
                      <span className="mono">{err.path}</span>: {err.message}
                    </div>
                  </li>
                ))}
              </ul>
              <div>
                <button
                  type="button"
                  className="btn btn-sm btn-accent"
                  onClick={() =>
                    void copyText(
                      `以下のバリデーションエラーが出たため、修正した完全なJSONを出力してください:\n${validation.errors
                        .map((e) => `- [${e.code}] ${e.path}: ${e.message}`)
                        .join('\n')}`,
                      'AI修正依頼メッセージ',
                    )
                  }
                >
                  エラー一覧をAI修正依頼文としてコピー
                </button>
              </div>
            </div>
          ) : null}

          {parsedProject ? (
            <div className="form-section" style={{ borderColor: 'rgba(34,197,94,0.45)' }}>
              <strong style={{ color: '#86efac' }}>
                検証成功: パック「{parsedProject.pack.name}」/ 対象バージョン {parsedProject.pack.targetVersion} / オリジナルタブ {parsedProject.customTabs.length}件（進捗ノード計 {parsedProject.customTabs.reduce((acc, t) => acc + t.nodes.length, 0)}件）
              </strong>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primary" onClick={handleApplyReplace}>
                  新規プロジェクトとして読み込む（全体を置換）
                </button>
                <button
                  type="button"
                  className="btn btn-accent"
                  disabled={parsedProject.customTabs.length === 0}
                  onClick={handleApplyMergeTabs}
                >
                  オリジナル進捗タブのみ現在のプロジェクトへ追加マージ
                </button>
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </div>
  );
}
