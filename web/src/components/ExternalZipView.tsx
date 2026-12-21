/**
 * 外部データパック（.zip）をブラウザ内で安全に解析し、
 * チェックボックスで取捨選択してプロジェクトの監視対象へ統合する画面。
 */

import { useDeferredValue, useId, useRef, useState } from 'react';
import type { DragEvent as ReactDragEvent } from 'react';
import {
  ExternalZipError,
  parseExternalDatapackZip,
} from '@advancement-share/core';
import type {
  AdvancementProject,
  ExternalAdvancementEntry,
  ExternalPackConfig,
  ParsedExternalPackResult,
} from '@advancement-share/core';
import { generateUniqueId } from '../utils/project-helpers.js';
import type { ConfirmDialogRequest } from './ConfirmDialog.js';
import { SearchIcon, TrashIcon, UploadIcon } from './Icons.js';

interface ExternalZipViewProps {
  project: AdvancementProject;
  onChange: (next: AdvancementProject) => void;
  onNotify: (type: 'info' | 'success' | 'error', text: string) => void;
  onRequestConfirm: (dialog: ConfirmDialogRequest, onConfirm: () => void) => void;
}

export function ExternalZipView({
  project,
  onChange,
  onNotify,
  onRequestConfirm,
}: ExternalZipViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [parsed, setParsed] = useState<ParsedExternalPackResult | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [errorText, setErrorText] = useState('');
  const deferredQuery = useDeferredValue(searchQuery);
  const searchInputId = useId();
  const tableCaptionId = useId();

  async function processFile(file: File) {
    setErrorText('');
    setParsed(null);
    try {
      const buffer = await file.arrayBuffer();
      const result = parseExternalDatapackZip(new Uint8Array(buffer), {
        fileName: file.name,
      });
      setParsed(result);
      const allIds = new Set<string>(
        result.packs.flatMap((p) => p.entries.map((e) => e.advancementId)),
      );
      setSelectedIds(allIds);
      onNotify(
        'info',
        `外部ZIP解析完了: ${result.packs.length}カテゴリ / ${result.extractedCount}件の表示進捗を抽出しました。`,
      );
    } catch (err) {
      if (err instanceof ExternalZipError) {
        setErrorText(`[${err.code}] ${err.message}`);
        onNotify('error', `ZIP解析エラー: ${err.message}`);
      } else {
        const msg = err instanceof Error ? err.message : String(err);
        setErrorText(`読み込みエラー: ${msg}`);
        onNotify('error', `読み込みエラー: ${msg}`);
      }
    }
  }

  function handleDrop(e: ReactDragEvent<HTMLButtonElement>) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      void processFile(file);
    }
  }

  function toggleEntry(advId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(advId)) {
        next.delete(advId);
      } else {
        next.add(advId);
      }
      return next;
    });
  }

  function handleCommitImport() {
    if (!parsed) return;
    const existingTabAndExtIds = new Set<string>([
      ...project.customTabs.map((t) => t.id),
      ...project.externalPacks.map((e) => e.id),
    ]);
    const existingAdvIds = new Set<string>(
      project.externalPacks.flatMap((p) => p.entries.map((e) => e.advancementId)),
    );

    const addedPacks: ExternalPackConfig[] = [];
    let addedEntryCount = 0;

    for (const pack of parsed.packs) {
      const chosen = pack.entries.filter(
        (e) => selectedIds.has(e.advancementId) && !existingAdvIds.has(e.advancementId),
      );
      if (chosen.length === 0) continue;

      const uniqueId = existingTabAndExtIds.has(pack.id)
        ? generateUniqueId(pack.id.slice(0, 24), existingTabAndExtIds)
        : pack.id;
      existingTabAndExtIds.add(uniqueId);
      for (const e of chosen) existingAdvIds.add(e.advancementId);

      addedPacks.push({
        id: uniqueId,
        name: pack.name,
        entries: chosen,
      });
      addedEntryCount += chosen.length;
    }

    if (addedEntryCount === 0) {
      onNotify('info', '新規追加できる進捗がありませんでした（未選択または既に取り込み済みです）。');
      return;
    }

    onChange({
      ...project,
      externalPacks: [...project.externalPacks, ...addedPacks],
    });
    setParsed(null);
    setSelectedIds(new Set());
    onNotify('success', `${addedPacks.length}カテゴリ / ${addedEntryCount}件の外部進捗をプロジェクトへ統合しました。`);
  }

  function handleDeleteExternalPack(pack: ExternalPackConfig) {
    onRequestConfirm(
      {
        title: '統合済みの外部パックを削除しますか？',
        message: `外部パック「${pack.name}」（ID: ${pack.id} / ${pack.entries.length}件）を監視対象から削除します。`,
        confirmLabel: '削除する',
        tone: 'danger',
      },
      () => {
        onChange({
          ...project,
          externalPacks: project.externalPacks.filter((p) => p.id !== pack.id),
        });
        onNotify('info', `外部パック (${pack.id}) を削除しました。`);
      },
    );
  }

  const normalizedQuery = deferredQuery.trim().toLowerCase();

  return (
    <div className="page-scroll">
      <div className="page-container">
        <section className="panel">
          <h2>外部データパック（.zip）の取り込み</h2>
          <p>
            他の作者が作成した進捗データパック（BlazeandCave&apos;s 等）の <code className="mono">.zip</code> ファイルを読み込み、本データパックのサーバー進捗GUI監視対象へ追加できます。解析はすべてブラウザ内で完結し、ファイルは外部送信されません。
          </p>

          <button
            type="button"
            className={`dropzone${dragging ? ' dragging' : ''}`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
          >
            <UploadIcon className="dropzone-icon" />
            <span className="dropzone-title">
              外部データパック (.zip) をドロップ、またはクリックして選択
            </span>
            <span className="dropzone-subtitle">
              最大 20MB / パストラバーサル・ZIPボム対策内蔵 / recipes および display なし進捗は自動除外
            </span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".zip,application/zip"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                void processFile(file);
              }
              e.target.value = '';
            }}
          />

          {errorText ? (
            <div className="inline-alert error" role="alert">
              <span>{errorText}</span>
            </div>
          ) : null}

          {parsed ? (
            <div className="form-section">
              <div className="pane-header pane-header-wrap">
                <div>
                  <strong className="tabular">抽出結果: {parsed.packs.length}カテゴリ / {parsed.extractedCount}件</strong>
                  <span className="result-meta tabular">
                    （除外: {parsed.skippedCount}件 / 選択中: {selectedIds.size}件）
                  </span>
                </div>
                <div className="inline-actions inline-actions-wrap">
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() =>
                      setSelectedIds(
                        new Set(parsed.packs.flatMap((p) => p.entries.map((e) => e.advancementId))),
                      )
                    }
                  >
                    すべて選択
                  </button>
                  <button type="button" className="btn btn-sm" onClick={() => setSelectedIds(new Set())}>
                    すべて解除
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    disabled={selectedIds.size === 0}
                    onClick={handleCommitImport}
                  >
                    選択した {selectedIds.size}件 をプロジェクトへ統合
                  </button>
                </div>
              </div>

              {parsed.warnings.length > 0 ? (
                <div className="inline-alert info" role="status">
                  <div>
                    {parsed.warnings.map((w, idx) => (
                      <div key={idx}>[警告] {w}</div>
                    ))}
                  </div>
                </div>
              ) : null}

              <search className="field">
                <label htmlFor={searchInputId}>進捗IDまたはタイトルで絞り込み</label>
                <div className="search-input-wrap">
                  <SearchIcon className="search-input-icon" />
                  <input
                    id={searchInputId}
                    type="search"
                    placeholder="例: minecraft:adventure または タイトル"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </search>

              <div
                className="table-wrapper table-wrapper-md"
                tabIndex={0}
                role="region"
                aria-labelledby={tableCaptionId}
              >
                <table className="data-table">
                  <caption id={tableCaptionId} className="visually-hidden">
                    抽出された外部データパック進捗一覧（全 {parsed.extractedCount} 件）
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col" className="col-check">選択</th>
                      <th scope="col">タイトル</th>
                      <th scope="col">進捗リソースID</th>
                      <th scope="col">アイコン</th>
                      <th scope="col">種別</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsed.packs.flatMap((pack) =>
                      pack.entries
                        .filter((e: ExternalAdvancementEntry) => {
                          if (!normalizedQuery) return true;
                          return (
                            e.title.toLowerCase().includes(normalizedQuery) ||
                            e.advancementId.toLowerCase().includes(normalizedQuery)
                          );
                        })
                        .map((entry) => (
                          <tr key={entry.advancementId}>
                            <td data-label="選択">
                              <input
                                type="checkbox"
                                className="table-checkbox"
                                checked={selectedIds.has(entry.advancementId)}
                                aria-label={`${entry.title} (${entry.advancementId}) を選択`}
                                onChange={() => toggleEntry(entry.advancementId)}
                              />
                            </td>
                            <td data-label="タイトル">{entry.title}</td>
                            <td className="mono" data-label="進捗リソースID">{entry.advancementId}</td>
                            <td className="mono" data-label="アイコン">{entry.icon}</td>
                            <td data-label="種別">{entry.frame}</td>
                          </tr>
                        )),
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </section>

        {/* 取り込み済み外部パック一覧 */}
        <section className="panel">
          <h2 className="tabular">統合済みの外部パック（{project.externalPacks.length}カテゴリ）</h2>
          {project.externalPacks.length === 0 ? (
            <div className="empty-state">
              まだ外部データパックは取り込まれていません。上のエリアから <code className="mono">.zip</code> を読み込むとここに表示されます。
            </div>
          ) : (
            <div className="stack-list">
              {project.externalPacks.map((ext) => (
                <div key={ext.id} className="condition-card">
                  <div className="pane-header">
                    <div>
                      <strong>{ext.name}</strong>
                      <span className="mono result-meta tabular">
                        id: {ext.id}（{ext.entries.length}件）
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => handleDeleteExternalPack(ext)}
                    >
                      <TrashIcon />
                      <span>削除</span>
                      <span className="visually-hidden">（外部パック {ext.name}）</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
