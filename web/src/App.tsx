/**
 * Advancement Share Studio - メインアプリケーションシェル。
 * 進捗ツリービジュアルエディタ、基本・共有設定、外部ZIP取込、AI連携、内蔵ガイド、
 * リアルタイムバリデーション、localStorage自動保存、ワンクリックZIP生成を統合します。
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  SUPPORTED_MC_VERSIONS,
  createDefaultProject,
  generateDatapackZip,
  getVersionProfile,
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
import { ExternalZipView } from './components/ExternalZipView.js';
import { GuideView } from './components/GuideView.js';
import { NodeInspector } from './components/NodeInspector.js';
import { SettingsView } from './components/SettingsView.js';
import { TreeCanvas } from './components/TreeCanvas.js';
import {
  autoLayoutTabNodes,
  cloneProject,
  createEmptyNode,
  createEmptyTab,
  generateUniqueId,
  loadSavedProject,
  saveProjectToStorage,
  triggerFileDownload,
} from './utils/project-helpers.js';

type ActiveView = 'editor' | 'settings' | 'external' | 'ai' | 'guide';

interface BannerState {
  type: 'info' | 'success' | 'error';
  text: string;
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
  const jsonUploadRef = useRef<HTMLInputElement | null>(null);

  // localStorage 自動保存（デバウンス）
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveProjectToStorage(project);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [project]);

  const validation = useMemo(() => validateProject(project), [project]);
  const versionProfile = getVersionProfile(project.pack.targetVersion);

  const safeTabIndex =
    project.customTabs.length === 0
      ? -1
      : Math.min(activeTabIndex, project.customTabs.length - 1);
  const currentTab: CustomTab | null =
    safeTabIndex >= 0 ? (project.customTabs[safeTabIndex] ?? null) : null;

  const totalCustomNodes = project.customTabs.reduce((acc, t) => acc + t.nodes.length, 0);
  const totalExternalNodes = project.externalPacks.reduce((acc, p) => acc + p.entries.length, 0);

  function notify(type: BannerState['type'], text: string) {
    setBanner({ type, text });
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
    notify('info', `新しいオリジナル進捗タブ「${newTab.title}」を作成しました。`);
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
    const nextTabs = project.customTabs.filter((_, idx) => idx !== safeTabIndex);
    setProject({ ...project, customTabs: nextTabs });
    setActiveTabIndex(Math.max(0, safeTabIndex - 1));
    setSelectedNodeId('root');
    notify('info', `タブ「${currentTab.title}」を削除しました。`);
  }

  // ノード操作
  function handleAddNode(parentId: 'root' | string) {
    if (!currentTab) return;
    const parentNode = parentId === 'root' ? null : currentTab.nodes.find((n) => n.id === parentId);
    const targetX = parentNode?.editorPosition ? parentNode.editorPosition.x + 240 : 260;
    const siblings = currentTab.nodes.filter((n) => n.parentId === parentId);
    let targetY = parentNode?.editorPosition ? parentNode.editorPosition.y : 40;
    if (siblings.length > 0) {
      const maxSiblingY = Math.max(...siblings.map((s) => s.editorPosition?.y ?? 0));
      targetY = maxSiblingY + 128;
    }
    // 同じ列付近の他ノードとも重ならないようにY座標を自動シフト
    while (
      currentTab.nodes.some((n) => {
        const p = n.editorPosition;
        return p && Math.abs(p.x - targetX) < 180 && Math.abs(p.y - targetY) < 96;
      })
    ) {
      targetY += 128;
    }
    const basePos = { x: targetX, y: targetY };

    const newNode = createEmptyNode(
      parentId,
      currentTab.nodes.map((n) => n.id),
      basePos,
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
      ...(JSON.parse(JSON.stringify(src)) as CustomAdvancementNode),
      id: copyId,
      title: `${src.title} (複製)`,
      editorPosition: src.editorPosition
        ? { x: src.editorPosition.x + 30, y: src.editorPosition.y + 90 }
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
    notify('info', `進捗ノード「${target.title}」を削除しました（子ノードは親へ自動再接続済み）。`);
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

  // プロジェクトJSONのエクスポート・インポート・サンプル切替
  function handleExportJson() {
    const fileName = `${project.pack.namespace || 'advancement'}-project.json`;
    triggerFileDownload(`${JSON.stringify(project, null, 2)}\n`, fileName, 'application/json; charset=utf-8');
    notify('success', `プロジェクトJSONを保存しました: ${fileName}`);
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
        `バリデーションエラーが ${validation.errors.length} 件あるためビルドできません。上部のエラー一覧から修正してください。`,
      );
      return;
    }

    try {
      const { zipBytes, generated } = generateDatapackZip(project);
      const fileName = `${project.pack.namespace}-${project.pack.targetVersion}.zip`;
      triggerFileDownload(zipBytes, fileName, 'application/zip');
      notify(
        'success',
        `データパックZIPを生成しました: ${fileName}（対象: ${generated.stats.targetVersion} / 総進捗 ${generated.stats.totalTrackedAdvancements}件 / ${generated.stats.fileCount}ファイル / ${Math.round(zipBytes.byteLength / 1024)} KB）`,
      );
    } catch (err) {
      notify('error', `ZIP生成エラー: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return (
    <div className="app-shell">
      {/* トップバー */}
      <header className="topbar">
        <div className="topbar-brand">
          <div className="brand-mark" aria-hidden="true">AS</div>
          <div>
            <h1 className="brand-title">Advancement Share Studio</h1>
            <p className="brand-subtitle">
              Minecraft Java Edition 1.21.6 - 26.4 共有進捗GUI・オリジナル進捗ビルダー
            </p>
          </div>
        </div>

        <div className="topbar-controls">
          <div className="version-pill">
            <label htmlFor="mc-version-select">MC Ver</label>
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
            className={`status-chip ${!validation.valid ? 'error' : validation.warnings.length > 0 ? 'warn' : 'ok'}`}
            onClick={() => setShowValidationDrawer((v) => !v)}
          >
            {!validation.valid
              ? `エラー ${validation.errors.length}件`
              : validation.warnings.length > 0
                ? `警告 ${validation.warnings.length}件`
                : `検証OK (${versionProfile.expectedVanillaAdvancementCount + totalCustomNodes + totalExternalNodes}進捗)`}
          </button>

          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              setProject(getInitialSampleProject());
              setActiveTabIndex(0);
              setSelectedNodeId('root');
              notify('info', 'サンプルプロジェクトを読み込みました。');
            }}
          >
            サンプル読込
          </button>

          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              setProject(createDefaultProject(project.pack.targetVersion));
              setActiveTabIndex(0);
              setSelectedNodeId('root');
              notify('info', 'プロジェクトを初期状態へリセットしました。');
            }}
          >
            新規初期化
          </button>

          <button type="button" className="btn btn-sm" onClick={handleExportJson}>
            JSON保存
          </button>

          <button
            type="button"
            className="btn btn-sm"
            onClick={() => jsonUploadRef.current?.click()}
          >
            JSON読込
          </button>
          <input
            ref={jsonUploadRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportJsonFile(f);
              e.target.value = '';
            }}
          />

          <button type="button" className="btn btn-primary" onClick={handleBuildZip}>
            データパック (.zip) を生成
          </button>
        </div>
      </header>

      {/* ナビゲーションタブ */}
      <nav className="nav-tabs" aria-label="ワークスペース切替">
        <button
          type="button"
          className={`nav-tab${activeView === 'editor' ? ' active' : ''}`}
          onClick={() => setActiveView('editor')}
        >
          進捗ツリーエディタ
          <span className="nav-badge">{totalCustomNodes}</span>
        </button>
        <button
          type="button"
          className={`nav-tab${activeView === 'settings' ? ' active' : ''}`}
          onClick={() => setActiveView('settings')}
        >
          基本・共有設定
        </button>
        <button
          type="button"
          className={`nav-tab${activeView === 'external' ? ' active' : ''}`}
          onClick={() => setActiveView('external')}
        >
          外部ZIP取込
          <span className="nav-badge">{totalExternalNodes}</span>
        </button>
        <button
          type="button"
          className={`nav-tab${activeView === 'ai' ? ' active' : ''}`}
          onClick={() => setActiveView('ai')}
        >
          AIで作成 (単一MD)
        </button>
        <button
          type="button"
          className={`nav-tab${activeView === 'guide' ? ' active' : ''}`}
          onClick={() => setActiveView('guide')}
        >
          導入・使い方
        </button>
      </nav>

      {/* 通知バナー */}
      {banner ? (
        <div className={`toast-banner ${banner.type}`} role="status">
          <span>{banner.text}</span>
          <button type="button" className="btn btn-sm" onClick={() => setBanner(null)}>
            閉じる
          </button>
        </div>
      ) : null}

      {/* バリデーションエラー・警告ドロワー */}
      {showValidationDrawer && (validation.errors.length > 0 || validation.warnings.length > 0) ? (
        <div className="validation-drawer">
          <div className="validation-drawer-header">
            <span>
              検証レポート: エラー {validation.errors.length}件 / 警告 {validation.warnings.length}件
            </span>
            <button type="button" className="btn btn-sm" onClick={() => setShowValidationDrawer(false)}>
              閉じる
            </button>
          </div>
          <ul className="validation-list">
            {[...validation.errors, ...validation.warnings].map((issue, idx) => (
              <li key={idx} className="validation-item">
                <div>
                  <span className={`validation-code${issue.severity === 'warning' ? ' warn' : ''}`}>
                    {issue.code}
                  </span>
                  <span className="mono">{issue.path}</span>: {issue.message}
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => handleJumpToIssue(issue)}
                >
                  該当箇所へ移動
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* メインコンテンツ */}
      <main className="main-workspace">
        {activeView === 'editor' ? (
          <div className="editor-layout">
            {/* 左サイドバー: タブ一覧 */}
            <aside className="sidebar-pane" aria-label="オリジナル進捗タブ一覧">
              <div className="pane-header">
                <h2 className="pane-title">オリジナルタブ ({project.customTabs.length})</h2>
                <button type="button" className="btn btn-sm btn-accent" onClick={handleAddTab}>
                  + タブ追加
                </button>
              </div>

              {project.customTabs.length === 0 ? (
                <div className="empty-state">
                  <p style={{ margin: '0 0 10px' }}>オリジナル進捗タブがありません。</p>
                  <button type="button" className="btn btn-sm btn-primary" onClick={handleAddTab}>
                    + 最初のタブを作成
                  </button>
                </div>
              ) : (
                <div className="tab-list">
                  {project.customTabs.map((tab, idx) => (
                    <button
                      key={`${tab.id}-${idx}`}
                      type="button"
                      className={`tab-card${idx === safeTabIndex ? ' active' : ''}`}
                      onClick={() => {
                        setActiveTabIndex(idx);
                        setSelectedNodeId('root');
                      }}
                    >
                      <div>
                        <div className="tab-card-title">{tab.title || '(無題タブ)'}</div>
                        <div className="tab-card-meta">
                          {tab.id} / {tab.nodes.length}件
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              <div className="form-section" style={{ marginTop: 'auto' }}>
                <h3 className="form-section-title">クイック案内</h3>
                <div className="field-hint">
                  キャンバス上のノードをドラッグして配置を調整でき、クリックすると右パネルでノーコード編集できます。自然言語で一括作成したい場合は上部タブ「AIで作成 (単一MD)」をご利用ください。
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
              <section className="canvas-pane" style={{ alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
                <div className="empty-state" style={{ maxWidth: '460px' }}>
                  <h2 style={{ marginTop: 0 }}>オリジナル進捗を作成してみましょう</h2>
                  <p>
                    バニラ進捗の共有GUIだけで使う場合はこのまま右上の「データパック (.zip) を生成」を押すだけで完成します。オリジナル進捗を追加するには左の「+ タブ追加」または「AIで作成 (単一MD)」をご利用ください。
                  </p>
                  <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginTop: '14px' }}>
                    <button type="button" className="btn btn-primary" onClick={handleAddTab}>
                      + オリジナルタブを追加
                    </button>
                    <button type="button" className="btn btn-accent" onClick={() => setActiveView('ai')}>
                      AIで自然言語作成する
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
              <aside className="inspector-pane">
                <div className="empty-state">タブを作成するとここで編集できます。</div>
              </aside>
            )}
          </div>
        ) : null}

        {activeView === 'settings' ? (
          <SettingsView project={project} onChange={setProject} />
        ) : null}

        {activeView === 'external' ? (
          <ExternalZipView project={project} onChange={setProject} onNotify={notify} />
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
    </div>
  );
}
