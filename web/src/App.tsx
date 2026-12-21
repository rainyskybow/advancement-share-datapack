/**
 * Advancement Share Studio - メインアプリケーションシェル。
 * 静謐なグラファイト製図盤ワークベンチとして、単一統合ヘッダー・サイドバー・
 * 進捗ツリービジュアルエディタ・ノーコード編集・外部ZIP取込・AI連携・内蔵ガイドを統合します。
 */

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  SUPPORTED_MC_VERSIONS,
  createDefaultProject,
  generateDatapackZip,
  validateProject,
} from '@advancement-share/core';
import type {
  AdvancementProject,
  CustomAdvancementNode,
  CustomTab,
  SupportedMinecraftVersion,
  ValidationIssue,
} from '@advancement-share/core';
import sampleProjectRaw from '../../examples/sample-project.json';
import { AiWorkflowView } from './components/AiWorkflowView.js';
import { ConfirmDialog } from './components/ConfirmDialog.js';
import type { ConfirmDialogRequest } from './components/ConfirmDialog.js';
import { ExternalZipView } from './components/ExternalZipView.js';
import { GuideView } from './components/GuideView.js';
import {
  ArchiveIcon,
  BookOpenIcon,
  BrandMarkIcon,
  CloseIcon,
  DownloadIcon,
  FileCodeIcon,
  FileTextIcon,
  PlusIcon,
  RotateCcwIcon,
  SaveIcon,
  SlidersIcon,
  TreeIcon,
  UploadIcon,
} from './components/Icons.js';
import { NodeInspector } from './components/NodeInspector.js';
import { SettingsView } from './components/SettingsView.js';
import { TreeCanvas } from './components/TreeCanvas.js';
import {
  autoLayoutTabNodes,
  cloneProject,
  countEnabledVanillaAdvancements,
  createEmptyNode,
  createEmptyTab,
  generateUniqueId,
  loadSavedProject,
  saveProjectToStorage,
  triggerFileDownload,
} from './utils/project-helpers.js';

type ActiveView = 'editor' | 'settings' | 'external' | 'ai' | 'guide';

const VIEW_TITLES: Readonly<Record<ActiveView, string>> = {
  editor: '進捗ツリーエディタ',
  settings: '基本・共有設定',
  external: '外部ZIP取込',
  ai: 'AI連携',
  guide: '導入・使い方',
};

interface BannerState {
  id: number;
  type: 'info' | 'success' | 'error';
  text: string;
  /** 同一文面の連続通知でも支援技術（VoiceOver含む）に再読み上げさせるための非可視サフィックス */
  announcementText: string;
}

interface PendingConfirmState {
  dialog: ConfirmDialogRequest;
  onConfirm: () => void;
}

function getInitialSampleProject(): AdvancementProject {
  const sample = cloneProject(sampleProjectRaw as AdvancementProject);
  return {
    ...sample,
    customTabs: sample.customTabs.map((t) => autoLayoutTabNodes(t)),
  };
}

export function App() {
  const [project, setProject] = useState<AdvancementProject>(() =>
    loadSavedProject(getInitialSampleProject()),
  );
  const [activeView, setActiveView] = useState<ActiveView>('editor');
  const [activeTabIndex, setActiveTabIndex] = useState(0);
  const [selectedNodeId, setSelectedNodeId] = useState<'root' | string>('root');
  const [showValidationDrawer, setShowValidationDrawer] = useState(false);
  const [banner, setBanner] = useState<BannerState | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmState | null>(null);
  const jsonUploadRef = useRef<HTMLInputElement | null>(null);
  const bannerSeqRef = useRef(0);
  const lastAnnouncementRef = useRef('');
  const validationDrawerId = useId();
  const validationTitleId = useId();

  // ビュー切替時にページタイトルを同期（WCAG 2.4.2）
  useEffect(() => {
    document.title = `${VIEW_TITLES[activeView]} | Advancement Share Studio`;
  }, [activeView]);

  // localStorage 自動保存（デバウンス）
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveProjectToStorage(project);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [project]);

  const validation = useMemo(() => validateProject(project), [project]);
  const hasValidationIssues = validation.errors.length > 0 || validation.warnings.length > 0;
  const isValidationDrawerOpen = showValidationDrawer && hasValidationIssues;

  const safeTabIndex =
    project.customTabs.length === 0
      ? -1
      : Math.min(activeTabIndex, project.customTabs.length - 1);
  const currentTab: CustomTab | null =
    safeTabIndex >= 0 ? (project.customTabs[safeTabIndex] ?? null) : null;

  const enabledVanillaCount = countEnabledVanillaAdvancements(project);
  const totalCustomNodes = project.customTabs.reduce((acc, t) => acc + t.nodes.length, 0);
  const totalExternalNodes = project.externalPacks.reduce((acc, p) => acc + p.entries.length, 0);
  const totalTrackedCount = enabledVanillaCount + totalCustomNodes + totalExternalNodes;

  function notify(type: BannerState['type'], text: string) {
    bannerSeqRef.current += 1;
    const announcementText = text === lastAnnouncementRef.current ? `${text}\u00A0` : text;
    lastAnnouncementRef.current = announcementText;
    setBanner({ id: bannerSeqRef.current, type, text, announcementText });
  }

  function requestConfirm(dialog: ConfirmDialogRequest, onConfirm: () => void) {
    setPendingConfirm({ dialog, onConfirm });
  }

  // タブ操作
  function handleAddTab() {
    const existingIds = [
      ...project.customTabs.map((t) => t.id),
      ...project.externalPacks.map((e) => e.id),
    ];
    const newTab = createEmptyTab(existingIds);
    const nextTabs = [...project.customTabs, newTab];
    setProject({ ...project, customTabs: nextTabs });
    setActiveTabIndex(nextTabs.length - 1);
    setSelectedNodeId('root');
    notify('info', `オリジナル進捗タブ「${newTab.title}」を作成しました。`);
  }

  function handleUpdateCurrentTab(nextTab: CustomTab) {
    if (safeTabIndex < 0) return;
    setProject({
      ...project,
      customTabs: project.customTabs.map((t, idx) => (idx === safeTabIndex ? nextTab : t)),
    });
  }

  function handleDeleteCurrentTab() {
    if (safeTabIndex < 0 || !currentTab) return;
    const targetIndex = safeTabIndex;
    const targetTitle = currentTab.title || currentTab.id;
    const nodeCount = currentTab.nodes.length;
    requestConfirm(
      {
        title: 'オリジナルタブを削除しますか？',
        message: `タブ「${targetTitle}」（配下の進捗ノード ${nodeCount} 件を含む）を削除します。この操作は取り消せません。`,
        confirmLabel: 'タブを削除',
        tone: 'danger',
      },
      () => {
        setProject((prev) => ({
          ...prev,
          customTabs: prev.customTabs.filter((_, idx) => idx !== targetIndex),
        }));
        setActiveTabIndex(Math.max(0, targetIndex - 1));
        setSelectedNodeId('root');
        notify('info', `タブ「${targetTitle}」を削除しました。`);
      },
    );
  }

  // ノード操作
  function handleAddNode(parentId: 'root' | string) {
    if (!currentTab) return;
    const parentNode = parentId === 'root' ? null : currentTab.nodes.find((n) => n.id === parentId);
    const targetX = parentNode?.editorPosition ? parentNode.editorPosition.x + 224 : 244;
    const siblings = currentTab.nodes.filter((n) => n.parentId === parentId);
    let targetY = parentNode?.editorPosition ? parentNode.editorPosition.y : 36;
    if (siblings.length > 0) {
      const maxSiblingY = Math.max(...siblings.map((s) => s.editorPosition?.y ?? 36));
      targetY = maxSiblingY + 132;
    }
    while (
      currentTab.nodes.some((n) => {
        const p = n.editorPosition;
        return p && Math.abs(p.x - targetX) < 176 && Math.abs(p.y - targetY) < 108;
      })
    ) {
      targetY += 132;
    }

    const newNode = createEmptyNode(
      parentId,
      currentTab.nodes.map((n) => n.id),
      { x: targetX, y: targetY },
    );
    handleUpdateCurrentTab({
      ...currentTab,
      nodes: [...currentTab.nodes, newNode],
    });
    setSelectedNodeId(newNode.id);
  }

  function handleMoveNode(nodeId: string, pos: { x: number; y: number }) {
    if (!currentTab) return;
    handleUpdateCurrentTab({
      ...currentTab,
      nodes: currentTab.nodes.map((n) => (n.id === nodeId ? { ...n, editorPosition: pos } : n)),
    });
  }

  function handleUpdateNode(oldId: string, nextNode: CustomAdvancementNode) {
    if (!currentTab) return;
    const idChanged = oldId !== nextNode.id;
    const nextNodes = currentTab.nodes.map((n) => {
      if (n.id === oldId) return nextNode;
      if (idChanged && n.parentId === oldId) {
        return { ...n, parentId: nextNode.id };
      }
      return n;
    });
    handleUpdateCurrentTab({ ...currentTab, nodes: nextNodes });
    if (idChanged && selectedNodeId === oldId) {
      setSelectedNodeId(nextNode.id);
    }
  }

  function handleDuplicateNode(nodeId: string) {
    if (!currentTab) return;
    const src = currentTab.nodes.find((n) => n.id === nodeId);
    if (!src) return;
    const copyId = generateUniqueId(
      `${src.id.slice(0, 36)}_copy`,
      currentTab.nodes.map((n) => n.id),
    );
    const copyNode: CustomAdvancementNode = {
      ...structuredClone(src),
      id: copyId,
      title: `${src.title} (複製)`,
      editorPosition: src.editorPosition
        ? { x: src.editorPosition.x + 30, y: src.editorPosition.y + 96 }
        : { x: 260, y: 120 },
    };
    handleUpdateCurrentTab({
      ...currentTab,
      nodes: [...currentTab.nodes, copyNode],
    });
    setSelectedNodeId(copyId);
    notify('info', `進捗ノード「${src.title}」を複製しました。`);
  }

  function handleDeleteNode(nodeId: string) {
    if (!currentTab) return;
    const target = currentTab.nodes.find((n) => n.id === nodeId);
    if (!target) return;
    const nextNodes = currentTab.nodes
      .filter((n) => n.id !== nodeId)
      .map((n) => (n.parentId === nodeId ? { ...n, parentId: target.parentId } : n));
    handleUpdateCurrentTab({ ...currentTab, nodes: nextNodes });
    setSelectedNodeId('root');
    notify('info', `進捗ノード「${target.title}」を削除しました（子ノードは親へ再接続済み）。`);
  }

  function handleAutoLayout() {
    if (!currentTab) return;
    handleUpdateCurrentTab(autoLayoutTabNodes(currentTab));
    notify('info', '進捗ツリーを自動整列しました。');
  }

  // エラー箇所へのジャンプ
  function handleJumpToIssue(issue: ValidationIssue) {
    const tabMatch = /^customTabs\[(\d+)\](?:\.nodes\[(\d+)\])?/.exec(issue.path);
    if (tabMatch) {
      const tIdx = Number(tabMatch[1]);
      setActiveView('editor');
      if (tIdx < project.customTabs.length) {
        setActiveTabIndex(tIdx);
        const tab = project.customTabs[tIdx]!;
        if (tabMatch[2] !== undefined) {
          const nIdx = Number(tabMatch[2]);
          const node = tab.nodes[nIdx];
          setSelectedNodeId(node ? node.id : 'root');
        } else {
          setSelectedNodeId('root');
        }
      }
      return;
    }
    if (issue.path.startsWith('externalPacks')) {
      setActiveView('external');
      return;
    }
    setActiveView('settings');
  }

  // プロジェクトJSONのエクスポート・インポート・サンプル切替・初期化
  function handleExportJson() {
    const fileName = `${project.pack.namespace || 'advancement'}-project.json`;
    triggerFileDownload(`${JSON.stringify(project, null, 2)}\n`, fileName, 'application/json; charset=utf-8');
    notify('success', `プロジェクトJSONを保存しました: ${fileName}`);
  }

  function handleTriggerJsonUpload() {
    jsonUploadRef.current?.click();
  }

  function handleRequestLoadSample() {
    requestConfirm(
      {
        title: 'サンプルプロジェクトを読み込みますか？',
        message: '現在の編集内容はサンプルプロジェクトで上書きされます。必要に応じて先に「JSON保存」でバックアップしてください。',
        confirmLabel: 'サンプルを読み込む',
        tone: 'primary',
      },
      () => {
        setProject(getInitialSampleProject());
        setActiveTabIndex(0);
        setSelectedNodeId('root');
        notify('info', 'サンプルプロジェクトを読み込みました。');
      },
    );
  }

  function handleRequestResetProject() {
    requestConfirm(
      {
        title: 'プロジェクトを新規初期化しますか？',
        message: '作成したオリジナル進捗タブ・外部パック・各種設定がすべて初期状態へリセットされます。この操作は取り消せません。',
        confirmLabel: '初期化する',
        tone: 'danger',
      },
      () => {
        setProject(createDefaultProject(project.pack.targetVersion));
        setActiveTabIndex(0);
        setSelectedNodeId('root');
        notify('info', 'プロジェクトを初期状態へリセットしました。');
      },
    );
  }

  async function handleImportJsonFile(file: File) {
    try {
      const txt = await file.text();
      const parsed: unknown = JSON.parse(txt);
      const res = validateProject(parsed);
      if (!res.valid) {
        setShowValidationDrawer(true);
        notify('error', `JSONに ${res.errors.length} 件のエラーがあるため読み込めませんでした。AI連携画面から詳細を確認できます。`);
        return;
      }
      const next = parsed as AdvancementProject;
      setProject({
        ...next,
        customTabs: next.customTabs.map((t) => autoLayoutTabNodes(t)),
      });
      setActiveTabIndex(0);
      setSelectedNodeId('root');
      notify('success', `プロジェクトJSON「${next.pack.name}」を読み込みました。`);
    } catch (err) {
      notify('error', `JSONファイルの読み込みに失敗しました: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // データパック ZIP 生成＆ダウンロード
  function handleBuildZip() {
    if (!validation.valid) {
      setShowValidationDrawer(true);
      notify(
        'error',
        `バリデーションエラーが ${validation.errors.length} 件あるため書き出せません。検証レポートから修正してください。`,
      );
      return;
    }

    try {
      const { zipBytes, generated } = generateDatapackZip(project);
      const fileName = `${project.pack.namespace}-${project.pack.targetVersion}.zip`;
      triggerFileDownload(zipBytes, fileName, 'application/zip');
      notify(
        'success',
        `データパックZIPを書き出しました: ${fileName}（${generated.stats.targetVersion} / 総進捗 ${generated.stats.totalTrackedAdvancements}件 / ${Math.round(zipBytes.byteLength / 1024)} KB）`,
      );
    } catch (err) {
      notify('error', `ZIP書き出しエラー: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  const statusTone = !validation.valid ? 'error' : validation.warnings.length > 0 ? 'warn' : 'ok';
  const statusLabel = !validation.valid
    ? `エラー ${validation.errors.length}件`
    : validation.warnings.length > 0
      ? `警告 ${validation.warnings.length}件`
      : `検証OK・${totalTrackedCount}進捗`;

  return (
    <div className="app-shell">
      <a href="#main-workspace" className="skip-link visually-hidden">
        メインコンテンツへスキップ
      </a>

      {/* 単一統合ワークベンチヘッダー */}
      <header className="topbar">
        <div className="topbar-left">
          <div className="topbar-brand">
            <span className="brand-mark">
              <BrandMarkIcon />
            </span>
            <h1 className="brand-title">Advancement Share Studio</h1>
          </div>

          <span className="topbar-divider" aria-hidden="true" />

          <nav className="nav-tabs" aria-label="ワークスペース">
            <button
              type="button"
              className="nav-tab"
              aria-current={activeView === 'editor' ? 'page' : undefined}
              onClick={() => setActiveView('editor')}
            >
              <TreeIcon className="nav-icon" />
              <span>ツリー編集</span>
              <span className="nav-count">
                {totalCustomNodes}
                <span className="visually-hidden">件</span>
              </span>
            </button>
            <button
              type="button"
              className="nav-tab"
              aria-current={activeView === 'settings' ? 'page' : undefined}
              onClick={() => setActiveView('settings')}
            >
              <SlidersIcon className="nav-icon" />
              <span>基本設定</span>
            </button>
            <button
              type="button"
              className="nav-tab"
              aria-current={activeView === 'external' ? 'page' : undefined}
              onClick={() => setActiveView('external')}
            >
              <ArchiveIcon className="nav-icon" />
              <span>外部ZIP</span>
              <span className="nav-count">
                {totalExternalNodes}
                <span className="visually-hidden">件</span>
              </span>
            </button>
            <button
              type="button"
              className="nav-tab"
              aria-current={activeView === 'ai' ? 'page' : undefined}
              onClick={() => setActiveView('ai')}
            >
              <FileCodeIcon className="nav-icon" />
              <span>AI連携</span>
            </button>
            <button
              type="button"
              className="nav-tab"
              aria-current={activeView === 'guide' ? 'page' : undefined}
              onClick={() => setActiveView('guide')}
            >
              <BookOpenIcon className="nav-icon" />
              <span>使い方</span>
            </button>
          </nav>
        </div>

        <div className="topbar-controls">
          <div className="version-pill">
            <label htmlFor="mc-version-select">
              MC<span className="visually-hidden"> バージョン</span>
            </label>
            <select
              id="mc-version-select"
              value={project.pack.targetVersion}
              onChange={(e) =>
                setProject({
                  ...project,
                  pack: {
                    ...project.pack,
                    targetVersion: e.target.value as SupportedMinecraftVersion,
                  },
                })
              }
            >
              {SUPPORTED_MC_VERSIONS.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className={`status-indicator ${statusTone}`}
            aria-expanded={isValidationDrawerOpen}
            aria-controls={hasValidationIssues ? validationDrawerId : undefined}
            onClick={() => {
              if (!hasValidationIssues) {
                notify('info', '検証エラーおよび警告はありません。そのままデータパックを書き出せます。');
                return;
              }
              setShowValidationDrawer((v) => !v);
            }}
          >
            <span className={`status-dot ${statusTone}`} aria-hidden="true" />
            <span className="tabular">{statusLabel}</span>
          </button>

          <input
            ref={jsonUploadRef}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportJsonFile(f);
              e.target.value = '';
            }}
          />

          <button type="button" className="btn btn-primary" onClick={handleBuildZip}>
            <DownloadIcon />
            <span>データパック書き出し</span>
          </button>
        </div>
      </header>

      {/* バリデーションエラー・警告ドロワー */}
      {isValidationDrawerOpen ? (
        <section
          id={validationDrawerId}
          className="validation-drawer"
          aria-labelledby={validationTitleId}
        >
          <div className="validation-drawer-header">
            <h2 id={validationTitleId} className="validation-drawer-title">
              検証レポート: エラー {validation.errors.length}件 / 警告 {validation.warnings.length}件
            </h2>
            <button type="button" className="btn btn-sm" onClick={() => setShowValidationDrawer(false)}>
              <CloseIcon />
              <span>閉じる</span>
            </button>
          </div>
          <ul className="validation-list">
            {[...validation.errors, ...validation.warnings].map((issue, idx) => (
              <li key={`${issue.code}-${issue.path}-${idx}`} className="validation-item">
                <div>
                  <span className={`validation-code${issue.severity === 'warning' ? ' warn' : ''}`}>
                    {issue.code}
                  </span>
                  <code className="mono">{issue.path}</code>: {issue.message}
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => handleJumpToIssue(issue)}
                >
                  該当箇所へ移動
                  <span className="visually-hidden">（{issue.path}）</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* メインコンテンツ */}
      <main id="main-workspace" className="main-workspace" tabIndex={-1}>
        {activeView === 'editor' ? (
          <div className="editor-layout">
            {/* 左サイドバー: タブ一覧 + プロジェクト操作 */}
            <aside className="sidebar-pane" aria-label="オリジナル進捗タブとプロジェクト操作">
              <div className="sidebar-section">
                <div className="sidebar-section-header">
                  <h2 className="pane-title">オリジナルタブ</h2>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={handleAddTab}>
                    <PlusIcon />
                    <span>追加</span>
                  </button>
                </div>

                {project.customTabs.length === 0 ? (
                  <div className="empty-state empty-state-compact">
                    <p className="empty-state-message">オリジナル進捗タブがありません。</p>
                    <button type="button" className="btn btn-sm" onClick={handleAddTab}>
                      <PlusIcon />
                      <span>最初のタブを作成</span>
                    </button>
                  </div>
                ) : (
                  <div className="tab-list">
                    {project.customTabs.map((tab, idx) => (
                      <button
                        key={`${tab.id}-${idx}`}
                        type="button"
                        className="tab-card"
                        aria-current={idx === safeTabIndex ? 'true' : undefined}
                        onClick={() => {
                          setActiveTabIndex(idx);
                          setSelectedNodeId('root');
                        }}
                      >
                        <span className="tab-card-dot" aria-hidden="true" />
                        <span className="tab-card-body">
                          <span className="tab-card-title" title={tab.title || '無題タブ'}>
                            {tab.title || '無題タブ'}
                          </span>
                          <span className="tab-card-meta" title={tab.id}>
                            {tab.id}
                          </span>
                        </span>
                        <span className="tab-card-count tabular">
                          {tab.nodes.length}
                          <span className="visually-hidden">件</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="sidebar-section sidebar-section-divided">
                <h2 className="pane-title">プロジェクト</h2>
                <div className="sidebar-action-list">
                  <button type="button" className="sidebar-row-btn" onClick={handleExportJson}>
                    <SaveIcon />
                    <span>JSON保存</span>
                  </button>
                  <button type="button" className="sidebar-row-btn" onClick={handleTriggerJsonUpload}>
                    <UploadIcon />
                    <span>JSON読込</span>
                  </button>
                  <button type="button" className="sidebar-row-btn" onClick={handleRequestLoadSample}>
                    <FileTextIcon />
                    <span>サンプル読込</span>
                  </button>
                  <button
                    type="button"
                    className="sidebar-row-btn sidebar-row-danger"
                    onClick={handleRequestResetProject}
                  >
                    <RotateCcwIcon />
                    <span>新規初期化</span>
                  </button>
                </div>
              </div>

              <div className="sidebar-footer">
                <div className="shortcut-row">
                  <span>ノード移動</span>
                  <span className="shortcut-keys">
                    <kbd>矢印</kbd>
                  </span>
                </div>
                <div className="shortcut-row">
                  <span>大きく移動</span>
                  <span className="shortcut-keys">
                    <kbd>Shift</kbd>
                    <kbd>矢印</kbd>
                  </span>
                </div>
                <div className="shortcut-row">
                  <span>確認を閉じる</span>
                  <span className="shortcut-keys">
                    <kbd>Esc</kbd>
                  </span>
                </div>
              </div>
            </aside>

            {/* 中央: 進捗ツリービジュアルキャンバス */}
            {currentTab ? (
              <TreeCanvas
                tab={currentTab}
                tabIndex={safeTabIndex}
                selectedId={selectedNodeId}
                errors={validation.errors}
                onSelect={setSelectedNodeId}
                onMoveNode={handleMoveNode}
                onAddNode={handleAddNode}
                onAutoLayout={handleAutoLayout}
              />
            ) : (
              <section className="canvas-pane canvas-pane-empty">
                <div className="empty-state empty-state-card">
                  <h2 className="empty-state-heading">オリジナル進捗ツリーを作成</h2>
                  <p>
                    バニラ進捗の共有GUIのみで利用する場合は、右上の「データパック書き出し」からそのまま生成できます。オリジナル進捗を追加するにはタブを作成するか、AI連携から取り込んでください。
                  </p>
                  <div className="empty-state-actions">
                    <button type="button" className="btn btn-primary" onClick={handleAddTab}>
                      <PlusIcon />
                      <span>オリジナルタブを追加</span>
                    </button>
                    <button type="button" className="btn" onClick={() => setActiveView('ai')}>
                      <FileCodeIcon />
                      <span>AI連携で作成</span>
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* 右: ノーコード編集インスペクタ */}
            {currentTab ? (
              <NodeInspector
                tab={currentTab}
                namespace={project.pack.namespace}
                selectedId={selectedNodeId}
                onUpdateTab={handleUpdateCurrentTab}
                onDeleteTab={handleDeleteCurrentTab}
                onUpdateNode={handleUpdateNode}
                onDuplicateNode={handleDuplicateNode}
                onDeleteNode={handleDeleteNode}
              />
            ) : (
              <aside className="inspector-pane" aria-label="進捗編集インスペクタ">
                <div className="empty-state">タブを作成するとここで編集できます。</div>
              </aside>
            )}
          </div>
        ) : null}

        {activeView === 'settings' ? (
          <SettingsView
            project={project}
            onChange={setProject}
            onExportJson={handleExportJson}
            onImportJson={handleTriggerJsonUpload}
            onLoadSample={handleRequestLoadSample}
            onResetProject={handleRequestResetProject}
          />
        ) : null}

        {activeView === 'external' ? (
          <ExternalZipView
            project={project}
            onChange={setProject}
            onNotify={notify}
            onRequestConfirm={requestConfirm}
          />
        ) : null}

        {activeView === 'ai' ? (
          <AiWorkflowView
            project={project}
            onReplaceProject={(next) => {
              setProject(next);
              setActiveTabIndex(0);
              setSelectedNodeId('root');
              setActiveView('editor');
            }}
            onMergeCustomTabs={(next) => {
              setProject(next);
              setActiveTabIndex(Math.max(0, next.customTabs.length - 1));
              setSelectedNodeId('root');
              setActiveView('editor');
            }}
            onNotify={notify}
          />
        ) : null}

        {activeView === 'guide' ? (
          <GuideView project={project} onNotify={notify} />
        ) : null}
      </main>

      {/* 常時マウントの通知リージョン（CLS回避のためフローティング表示、モーダル表示中は非表示） */}
      <div className="toast-region" role="region" aria-label="通知">
        <div className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
          {banner && banner.type !== 'error' ? (
            <span key={banner.id}>{banner.announcementText}</span>
          ) : null}
        </div>
        <div className="visually-hidden" role="alert" aria-live="assertive" aria-atomic="true">
          {banner && banner.type === 'error' ? (
            <span key={banner.id}>{banner.announcementText}</span>
          ) : null}
        </div>
        {banner && !pendingConfirm ? (
          <div key={banner.id} className={`toast-banner ${banner.type}`}>
            <span className={`status-dot ${banner.type === 'success' ? 'ok' : banner.type}`} aria-hidden="true" />
            <span className="toast-text">{banner.text}</span>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setBanner(null)}>
              閉じる
            </button>
          </div>
        ) : null}
      </div>

      {/* 破壊的操作向けネイティブ確認ダイアログ */}
      <ConfirmDialog
        request={pendingConfirm?.dialog ?? null}
        onConfirm={() => {
          const action = pendingConfirm?.onConfirm;
          setPendingConfirm(null);
          action?.();
        }}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}
