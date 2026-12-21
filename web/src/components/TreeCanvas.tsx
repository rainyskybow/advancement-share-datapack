/**
 * インタラクティブな進捗ツリービジュアルエディタキャンバス。
 * 16px 製図盤グリッド上に Minecraft 進捗フレーム造形（起点・タスク・目標・挑戦）と
 * SVG 直角コネクタ（接続点アンカー付き）を描画し、
 * ポインタドラッグ（主ボタン限定・pointer capture・touch-action 制御）、
 * キーボード矢印キー移動、単一ポインタ向け移動ボタン、ズーム・自動整列・子ノード追加を提供します。
 */

import { useEffect, useId, useRef, useState } from 'react';
import type {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from 'react';
import type {
  AdvancementFrame,
  CustomAdvancementNode,
  CustomTab,
  ValidationIssue,
} from '@advancement-share/core';
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  FrameChallengeIcon,
  FrameGoalIcon,
  FrameRootIcon,
  FrameTaskIcon,
  LayoutAlignIcon,
  PlusIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from './Icons.js';

interface TreeCanvasProps {
  tab: CustomTab;
  tabIndex: number;
  selectedId: 'root' | string;
  errors: ValidationIssue[];
  onSelect: (id: 'root' | string) => void;
  onMoveNode: (nodeId: string, pos: { x: number; y: number }) => void;
  onAddNode: (parentId: 'root' | string) => void;
  onAutoLayout: () => void;
}

const NODE_W = 184;
const NODE_H = 100;
const ROOT_X = 20;
const ROOT_Y = 102;
const DRAG_THRESHOLD_PX = 4;
const KEYBOARD_STEP_PX = 20;

const FRAME_LABEL: Readonly<Record<AdvancementFrame, string>> = {
  task: 'タスク',
  goal: '目標',
  challenge: '挑戦',
};

function renderFrameGlyph(frame: AdvancementFrame) {
  switch (frame) {
    case 'goal':
      return <FrameGoalIcon className="frame-glyph" />;
    case 'challenge':
      return <FrameChallengeIcon className="frame-glyph" />;
    case 'task':
    default:
      return <FrameTaskIcon className="frame-glyph" />;
  }
}

export function TreeCanvas({
  tab,
  tabIndex,
  selectedId,
  errors,
  onSelect,
  onMoveNode,
  onAddNode,
  onAutoLayout,
}: TreeCanvasProps) {
  const [zoom, setZoom] = useState(1);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [canvasAnnouncement, setCanvasAnnouncement] = useState('');
  const announceTimerRef = useRef<number | null>(null);
  const lastAnnouncementRef = useRef('');
  const keyboardHelpId = useId();
  const dragStateRef = useRef<{
    pointerId: number;
    nodeId: string;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    activated: boolean;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (announceTimerRef.current !== null) {
        window.clearTimeout(announceTimerRef.current);
      }
    };
  }, []);

  // ドラッグ中にタブ切替やノード削除で対象ノードが消えた場合、固着したドラッグ状態を自動解除
  useEffect(() => {
    const drag = dragStateRef.current;
    if (drag && !tab.nodes.some((n) => n.id === drag.nodeId)) {
      dragStateRef.current = null;
      setDraggingNodeId(null);
    }
  }, [tab.id, tab.nodes]);

  // エラー該当ノードを高速判定
  const errorNodeIndices = new Set<number>();
  let rootHasError = false;
  const tabPrefix = `customTabs[${tabIndex}]`;
  for (const err of errors) {
    if (!err.path.startsWith(tabPrefix)) continue;
    const nodeMatch = /^customTabs\[\d+\]\.nodes\[(\d+)\]/.exec(err.path);
    if (nodeMatch) {
      errorNodeIndices.add(Number(nodeMatch[1]));
    } else {
      rootHasError = true;
    }
  }

  // ノード位置マップ（未設定時はフォールバック座標を割当、ルートは操作安定性のため固定配置）
  const positionMap = new Map<string, { x: number; y: number }>();
  positionMap.set('root', { x: ROOT_X, y: ROOT_Y });

  let maxX = 660;
  let maxY = Math.max(480, ROOT_Y + NODE_H + 96);
  tab.nodes.forEach((node: CustomAdvancementNode, idx: number) => {
    const pos = node.editorPosition ?? {
      x: ROOT_X + 224 + (idx % 3) * 224,
      y: 36 + Math.floor(idx / 3) * 132,
    };
    const safeX = Math.max(20, pos.x);
    const safeY = Math.max(20, pos.y);
    positionMap.set(node.id, { x: safeX, y: safeY });
    maxX = Math.max(maxX, safeX + NODE_W + 64);
    maxY = Math.max(maxY, safeY + NODE_H + 96);
  });

  function announceStatus(message: string) {
    if (announceTimerRef.current !== null) {
      window.clearTimeout(announceTimerRef.current);
    }
    const nextMsg = message === lastAnnouncementRef.current ? `${message}\u00A0` : message;
    lastAnnouncementRef.current = nextMsg;
    setCanvasAnnouncement(nextMsg);
    announceTimerRef.current = window.setTimeout(() => {
      setCanvasAnnouncement('');
    }, 1000);
  }

  function updateZoom(nextZoom: number) {
    setZoom(nextZoom);
    announceStatus(`表示倍率 ${Math.round(nextZoom * 100)}%`);
  }

  function nudgeNode(nodeId: string, dx: number, dy: number, directionLabel: string) {
    const current = positionMap.get(nodeId);
    const node = tab.nodes.find((n) => n.id === nodeId);
    if (!current || !node) return;
    const nextX = Math.max(20, current.x + dx);
    const nextY = Math.max(20, current.y + dy);
    if (nextX === current.x && nextY === current.y) return;
    onMoveNode(nodeId, { x: nextX, y: nextY });
    announceStatus(`「${node.title || node.id}」を${directionLabel}へ移動しました。`);
  }

  function handleNodePointerDown(e: ReactPointerEvent<HTMLButtonElement>, nodeId: string) {
    if (e.button !== 0) return;
    const activeDrag = dragStateRef.current;
    if (activeDrag) {
      if (tab.nodes.some((n) => n.id === activeDrag.nodeId)) return;
      // 対象ノードが削除・切替で消えていた場合は固着状態を破棄して回復
      dragStateRef.current = null;
      setDraggingNodeId(null);
    }
    e.stopPropagation();
    onSelect(nodeId);
    const current = positionMap.get(nodeId);
    if (!current) return;
    dragStateRef.current = {
      pointerId: e.pointerId,
      nodeId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: current.x,
      originY: current.y,
      activated: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handleNodePointerMove(e: ReactPointerEvent<HTMLButtonElement>) {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const rawDx = e.clientX - drag.startClientX;
    const rawDy = e.clientY - drag.startClientY;
    if (!drag.activated) {
      if (Math.hypot(rawDx, rawDy) < DRAG_THRESHOLD_PX) return;
      drag.activated = true;
      setDraggingNodeId(drag.nodeId);
    }
    const dx = rawDx / zoom;
    const dy = rawDy / zoom;
    const nextX = Math.max(20, Math.round((drag.originX + dx) / 10) * 10);
    const nextY = Math.max(20, Math.round((drag.originY + dy) / 10) * 10);
    onMoveNode(drag.nodeId, { x: nextX, y: nextY });
  }

  function finishDrag(e: ReactPointerEvent<HTMLButtonElement>) {
    if (dragStateRef.current?.pointerId !== e.pointerId) return;
    dragStateRef.current = null;
    setDraggingNodeId(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  }

  function handleLostPointerCapture(e: ReactPointerEvent<HTMLButtonElement>) {
    if (dragStateRef.current?.pointerId !== e.pointerId) return;
    dragStateRef.current = null;
    setDraggingNodeId(null);
  }

  function handleNodeKeyDown(e: ReactKeyboardEvent<HTMLButtonElement>, nodeId: string) {
    const step = e.shiftKey ? KEYBOARD_STEP_PX * 2 : KEYBOARD_STEP_PX;
    switch (e.key) {
      case 'ArrowLeft':
        e.preventDefault();
        onSelect(nodeId);
        nudgeNode(nodeId, -step, 0, '左');
        break;
      case 'ArrowRight':
        e.preventDefault();
        onSelect(nodeId);
        nudgeNode(nodeId, step, 0, '右');
        break;
      case 'ArrowUp':
        e.preventDefault();
        onSelect(nodeId);
        nudgeNode(nodeId, 0, -step, '上');
        break;
      case 'ArrowDown':
        e.preventDefault();
        onSelect(nodeId);
        nudgeNode(nodeId, 0, step, '下');
        break;
      default:
        break;
    }
  }

  const stageStyle = {
    '--stage-w': `${maxX}px`,
    '--stage-h': `${maxY}px`,
    '--canvas-zoom': String(zoom),
  } as CSSProperties;

  const selectedCustomNode = selectedId !== 'root' ? tab.nodes.find((n) => n.id === selectedId) : null;

  return (
    <section className="canvas-pane" aria-label="進捗ツリービジュアルエディタ">
      <div className="canvas-toolbar">
        <div className="canvas-toolbar-group">
          <button type="button" className="btn btn-sm btn-canvas-add" onClick={() => onAddNode(selectedId)}>
            <PlusIcon />
            <span>{selectedId === 'root' ? '進捗を追加' : '子ノード追加'}</span>
          </button>
          {selectedId !== 'root' ? (
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => onAddNode('root')}>
              <PlusIcon />
              <span>ルート直下</span>
            </button>
          ) : null}
          <button type="button" className="btn btn-sm btn-ghost" onClick={onAutoLayout}>
            <LayoutAlignIcon />
            <span>整列</span>
          </button>
        </div>

        <div className="canvas-toolbar-group">
          {selectedCustomNode ? (
            <div className="nudge-group" role="group" aria-label="選択ノードの位置移動">
              <button
                type="button"
                className="btn btn-sm btn-ghost btn-icon"
                aria-label={`「${selectedCustomNode.title || selectedCustomNode.id}」を左へ移動`}
                title="左へ移動"
                onClick={() => nudgeNode(selectedCustomNode.id, -KEYBOARD_STEP_PX, 0, '左')}
              >
                <ArrowLeftIcon />
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost btn-icon"
                aria-label={`「${selectedCustomNode.title || selectedCustomNode.id}」を上へ移動`}
                title="上へ移動"
                onClick={() => nudgeNode(selectedCustomNode.id, 0, -KEYBOARD_STEP_PX, '上')}
              >
                <ArrowUpIcon />
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost btn-icon"
                aria-label={`「${selectedCustomNode.title || selectedCustomNode.id}」を下へ移動`}
                title="下へ移動"
                onClick={() => nudgeNode(selectedCustomNode.id, 0, KEYBOARD_STEP_PX, '下')}
              >
                <ArrowDownIcon />
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost btn-icon"
                aria-label={`「${selectedCustomNode.title || selectedCustomNode.id}」を右へ移動`}
                title="右へ移動"
                onClick={() => nudgeNode(selectedCustomNode.id, KEYBOARD_STEP_PX, 0, '右')}
              >
                <ArrowRightIcon />
              </button>
            </div>
          ) : null}

          <div className="zoom-group" role="group" aria-label="キャンバス表示倍率">
            <button
              type="button"
              className="btn btn-sm btn-ghost btn-icon"
              aria-label="縮小（キャンバス表示倍率を下げる）"
              title="縮小"
              onClick={() => updateZoom(Math.max(0.6, Number((zoom - 0.1).toFixed(1))))}
            >
              <ZoomOutIcon />
            </button>
            <button
              type="button"
              className="btn btn-sm btn-ghost canvas-zoom-reset mono tabular"
              aria-label={`${Math.round(zoom * 100)}%（クリックで表示倍率を100%へリセット）`}
              title="100%へリセット"
              onClick={() => updateZoom(1)}
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              className="btn btn-sm btn-ghost btn-icon"
              aria-label="拡大（キャンバス表示倍率を上げる）"
              title="拡大"
              onClick={() => updateZoom(Math.min(1.5, Number((zoom + 0.1).toFixed(1))))}
            >
              <ZoomInIcon />
            </button>
          </div>
        </div>
      </div>

      <p id={keyboardHelpId} className="visually-hidden">
        ドラッグまたは方向キー（矢印キー、Shift併用で大きく移動）で進捗ノードの配置を調整できます。
      </p>
      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {canvasAnnouncement}
      </div>

      <div className="canvas-viewport">
        <div className="canvas-stage" style={stageStyle}>
          {/* 親子接続エッジ（Minecraft 進捗ツリー風の直角コネクタ線・接続アンカー付き） */}
          <svg className="tree-edges-svg" width={maxX} height={maxY} aria-hidden="true">
            {tab.nodes.map((node) => {
              const fromPos = positionMap.get(node.parentId);
              const toPos = positionMap.get(node.id);
              if (!fromPos || !toPos) return null;

              const x1 = fromPos.x + NODE_W;
              const y1 = fromPos.y + NODE_H / 2;
              const x2 = toPos.x;
              const y2 = toPos.y + NODE_H / 2;
              const midX = x1 + Math.max(20, (x2 - x1) / 2);
              const isHighlighted = selectedId === node.id || selectedId === node.parentId;

              return (
                <g key={`${node.parentId}->${node.id}`} className={isHighlighted ? 'tree-edge-group active' : 'tree-edge-group'}>
                  <path
                    className={isHighlighted ? 'tree-edge active' : 'tree-edge'}
                    d={`M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`}
                    fill="none"
                  />
                  <circle className={isHighlighted ? 'tree-anchor active' : 'tree-anchor'} cx={x1} cy={y1} r={2.5} />
                  <circle className={isHighlighted ? 'tree-anchor active' : 'tree-anchor'} cx={x2} cy={y2} r={2.5} />
                </g>
              );
            })}
          </svg>

          {/* ルートノード */}
          <button
            type="button"
            className={`tree-node root-node${selectedId === 'root' ? ' selected' : ''}${rootHasError ? ' has-error' : ''}`}
            aria-current={selectedId === 'root' ? 'true' : undefined}
            style={{ '--node-x': `${ROOT_X}px`, '--node-y': `${ROOT_Y}px` } as CSSProperties}
            onClick={() => {
              if (!dragStateRef.current) onSelect('root');
            }}
          >
            <span className="node-top-row">
              <span className="frame-tag root">
                <FrameRootIcon className="frame-glyph" />
                <span>起点</span>
              </span>
              <span className="node-count mono tabular">{tab.nodes.length}件</span>
            </span>
            <span className="node-title" title={tab.title || '無題タブ'}>
              {tab.title || '無題タブ'}
            </span>
            <span className="node-icon-id" title={tab.icon}>
              {tab.icon}
            </span>
            <span className="node-footer">
              <span className="mono" title={tab.id}>
                {tab.id}
              </span>
              <span>ルート</span>
            </span>
          </button>

          {/* オリジナル進捗ノード群 */}
          {tab.nodes.map((node, idx) => {
            const pos = positionMap.get(node.id) ?? { x: 260, y: 40 };
            const isSelected = selectedId === node.id;
            const hasError = errorNodeIndices.has(idx);
            const isDragging = draggingNodeId === node.id;

            return (
              <button
                key={node.id}
                type="button"
                className={`tree-node frame-${node.frame}${isSelected ? ' selected' : ''}${hasError ? ' has-error' : ''}${isDragging ? ' dragging' : ''}`}
                aria-current={isSelected ? 'true' : undefined}
                aria-describedby={keyboardHelpId}
                style={{ '--node-x': `${pos.x}px`, '--node-y': `${pos.y}px` } as CSSProperties}
                onClick={() => {
                  if (!dragStateRef.current) onSelect(node.id);
                }}
                onPointerDown={(e) => handleNodePointerDown(e, node.id)}
                onPointerMove={handleNodePointerMove}
                onPointerUp={finishDrag}
                onPointerCancel={finishDrag}
                onLostPointerCapture={handleLostPointerCapture}
                onKeyDown={(e) => handleNodeKeyDown(e, node.id)}
              >
                <span className="node-top-row">
                  <span className={`frame-tag ${node.frame}`}>
                    {renderFrameGlyph(node.frame)}
                    <span>{FRAME_LABEL[node.frame]}</span>
                  </span>
                  <span className="node-count mono tabular">条件 {node.criteria.length}</span>
                </span>
                <span className="node-title" title={node.title || '無題ノード'}>
                  {node.title || '無題ノード'}
                </span>
                <span className="node-icon-id" title={node.icon}>
                  {node.icon}
                </span>
                <span className="node-footer">
                  <span className="mono" title={node.id}>
                    {node.id}
                  </span>
                  <span>{node.hidden ? '隠し' : '通常'}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
