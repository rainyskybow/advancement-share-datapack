/**
 * WebチャットAI（ChatGPT / Claude / Gemini 等）およびコーディングAIエージェントとの連携画面。
 * 単一完結スキル（minecraft-advancement-chat-ai.md）のダウンロード・コピー、
 * プロンプト例のコピー、およびAI出力JSONの自動抽出・検証・新規/マージインポートを提供します。
 */

import { useId, useRef, useState } from 'react';
import { validateProject } from '@advancement-share/core';
import type { AdvancementProject, ValidationResult } from '@advancement-share/core';
import standaloneSkillMd from '../../../skills/minecraft-advancement-chat-ai.md?raw';
import { autoLayoutTabNodes, generateUniqueId, triggerFileDownload } from '../utils/project-helpers.js';
import { CopyButton } from './CopyButton.js';
import { CloseIcon, DownloadIcon, UploadIcon } from './Icons.js';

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
  const jsonFileRef = useRef<HTMLInputElement | null>(null);
  const jsonInputId = useId();
  const jsonErrId = useId();
  const jsonValidationId = useId();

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

  const buildAppendPrompt = () =>
    `添付した minecraft-advancement-chat-ai.md のルールに従い、以下の既存プロジェクトJSONの customTabs へ新しいオリジナル進捗タブを追記した完全な advancement-project.json を出力してください。\n\n追加したい内容:\n（ここに作りたい進捗を日本語で書いてください）\n\n既存のプロジェクトJSON:\n${JSON.stringify(project, null, 2)}`;

  const hasInvalidJson = Boolean(parseError || (validation && !validation.valid));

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
            <div className="inline-actions inline-actions-wrap">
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
                <DownloadIcon />
                <span>minecraft-advancement-chat-ai.md をダウンロード</span>
              </button>
              <CopyButton
                text={standaloneSkillMd}
                label="全文をコピー"
                targetName="単一完結スキル markdown"
                className="btn"
                onResult={(ok) =>
                  onNotify(
                    ok ? 'success' : 'error',
                    ok
                      ? '単一完結スキル全文をクリップボードへコピーしました。'
                      : 'クリップボードへのコピーに失敗しました。ダウンロードをご利用ください。',
                  )
                }
              />
            </div>
            <div className="field-hint">
              直リンク（GitHub Pages 配信ファイル）:{' '}
              <a className="link-anchor" href="./minecraft-advancement-chat-ai.md" target="_blank" rel="noopener noreferrer">
                ./minecraft-advancement-chat-ai.md
              </a>
            </div>
          </section>

          {/* ステップ2: プロンプト例コピー */}
          <section className="panel">
            <h2>ステップ 2: チャットAIへ依頼プロンプトを送る</h2>
            <p>
              ダウンロードした <code className="mono">.md</code> ファイルをチャットAIへ添付し、以下のテンプレートを参考に作りたい進捗を日本語で伝えてください。
            </p>
            <pre
              className="code-block"
              role="region"
              aria-label="チャットAI向け依頼プロンプト例"
              tabIndex={0}
            >
              <code>{SAMPLE_PROMPT}</code>
            </pre>
            <div className="inline-actions inline-actions-wrap">
              <CopyButton
                text={SAMPLE_PROMPT}
                label="新規作成プロンプト例をコピー"
                className="btn btn-sm"
                onResult={(ok) =>
                  onNotify(
                    ok ? 'success' : 'error',
                    ok
                      ? '新規作成用プロンプト例をクリップボードへコピーしました。'
                      : 'クリップボードへのコピーに失敗しました。',
                  )
                }
              />
              <CopyButton
                text={buildAppendPrompt}
                label="現在のJSON付き追記プロンプトをコピー"
                className="btn btn-sm"
                onResult={(ok) =>
                  onNotify(
                    ok ? 'success' : 'error',
                    ok
                      ? '現在のプロジェクト追記用プロンプトをクリップボードへコピーしました。'
                      : 'クリップボードへのコピーに失敗しました。',
                  )
                }
              />
            </div>
          </section>
        </div>

        {/* ステップ3: AI出力JSONの取り込み */}
        <section className="panel">
          <h2>ステップ 3: AI が出力した JSON を貼り付けてインポート</h2>
          <p>
            チャットAIの返答全文（コードブロック記号や前後の説明文が付いたままでも可）を下の欄へ貼り付けるか、保存した <code className="mono">.json</code> ファイルを読み込んでください。自動で厳密バリデーションを実行します。
          </p>

          <div className="inline-actions inline-actions-wrap">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => jsonFileRef.current?.click()}
            >
              <UploadIcon />
              <span>.json ファイルを選択</span>
            </button>
            <input
              ref={jsonFileRef}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                void f.text().then((txt) => handleInspectInput(txt));
                e.target.value = '';
              }}
            />
            {aiJsonInput ? (
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => handleInspectInput('')}>
                <CloseIcon />
                <span>入力をクリア</span>
              </button>
            ) : null}
          </div>

          <div className="field">
            <label htmlFor={jsonInputId}>AIが出力したプロジェクトJSON</label>
            <textarea
              id={jsonInputId}
              rows={10}
              placeholder="ChatGPT / Claude / Gemini が出力した JSON を貼り付け"
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="none"
              aria-invalid={hasInvalidJson ? true : undefined}
              aria-describedby={
                parseError
                  ? jsonErrId
                  : validation && !validation.valid
                    ? jsonValidationId
                    : undefined
              }
              value={aiJsonInput}
              onChange={(e) => handleInspectInput(e.target.value)}
            />
          </div>

          {parseError ? (
            <div id={jsonErrId} className="inline-alert error">
              <span>{parseError}</span>
            </div>
          ) : null}

          {validation && !validation.valid ? (
            <div className="form-section form-section-error">
              <strong id={jsonValidationId} className="status-text-error">
                検証エラーが {validation.errors.length} 件あります（このエラー内容をそのままAIへ伝えて修正依頼できます）
              </strong>
              <ul className="validation-list">
                {validation.errors.map((err, i) => (
                  <li key={`${err.code}-${err.path}-${i}`} className="validation-item">
                    <div>
                      <span className="validation-code">{err.code}</span>
                      <code className="mono">{err.path}</code>: {err.message}
                    </div>
                  </li>
                ))}
              </ul>
              <div>
                <CopyButton
                  text={() =>
                    `以下のバリデーションエラーが出たため、修正した完全なJSONを出力してください:\n${validation.errors
                      .map((e) => `- [${e.code}] ${e.path}: ${e.message}`)
                      .join('\n')}`
                  }
                  label="エラー一覧をAI修正依頼文としてコピー"
                  className="btn btn-sm"
                  onResult={(ok) =>
                    onNotify(
                      ok ? 'success' : 'error',
                      ok
                        ? 'AI修正依頼メッセージをクリップボードへコピーしました。'
                        : 'クリップボードへのコピーに失敗しました。',
                    )
                  }
                />
              </div>
            </div>
          ) : null}

          {parsedProject ? (
            <div className="form-section form-section-success">
              <strong className="status-text-success">
                <span role="status">検証成功</span>: パック「{parsedProject.pack.name}」/ 対象バージョン {parsedProject.pack.targetVersion} / オリジナルタブ {parsedProject.customTabs.length}件（進捗ノード計 {parsedProject.customTabs.reduce((acc, t) => acc + t.nodes.length, 0)}件）
              </strong>
              <div className="inline-actions inline-actions-wrap">
                <button type="button" className="btn btn-primary" onClick={handleApplyReplace}>
                  新規プロジェクトとして読み込む（全体を置換）
                </button>
                <button
                  type="button"
                  className="btn"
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
