/**
 * インタラクティブな進捗ツリービジュアルエディタキャンバス。
 * ルート進捗から枝分かれする親子構造を SVG 直角コネクタで描画し、
 * ノードのドラッグ移動・ズーム・自動整列・子ノード追加を提供します。
 */

import { useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { CustomAdvancementNode, CustomTab, ValidationIssue } from '@advancement-share/core';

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

const NODE_W = 192;
const NODE_H = 82;
const ROOT_X = 28;
const ROOT_Y = 200;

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
  const dragStateRef = useRef<{
    nodeId: string;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
  } | null>(null);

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

  // ノード位置マップ（未設定時はフォールバック座標を割当）
  const positionMap = new Map<string, { x: number; y: number }>();
  positionMap.set('root', { x: ROOT_X, y: ROOT_Y });

  let maxX = 860;
  let maxY = 520;
  tab.nodes.forEach((node: CustomAdvancementNode, idx: number) => {
    const pos = node.editorPosition ?? {
      x: 260 + (idx % 3) * 230,
      y: 40 + Math.floor(idx / 3) * 124,
    };
    const safeX = Math.max(20, pos.x);
    const safeY = Math.max(20, pos.y);
    positionMap.set(node.id, { x: safeX, y: safeY });
    maxX = Math.max(maxX, safeX + NODE_W + 120);
    maxY = Math.max(maxY, safeY + NODE_H + 120);
  });

  function handleNodePointerDown(e: ReactPointerEvent<HTMLDivElement>, nodeId: string) {
    e.stopPropagation();
    onSelect(nodeId);
    const current = positionMap.get(nodeId);
    if (!current) return;
    dragStateRef.current = {
      nodeId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: current.x,
      originY: current.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handleNodePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragStateRef.current;
    if (!drag) return;
    const dx = (e.clientX - drag.startClientX) / zoom;
    const dy = (e.clientY - drag.startClientY) / zoom;
    const nextX = Math.max(20, Math.round((drag.originX + dx) / 10) * 10);
    const nextY = Math.max(20, Math.round((drag.originY + dy) / 10) * 10);
    onMoveNode(drag.nodeId, { x: nextX, y: nextY });
  }

  function handleNodePointerUp(e: ReactPointerEvent<HTMLDivElement>) {
    if (dragStateRef.current) {
      dragStateRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  }

  return (
    <section className="canvas-pane" aria-label="進捗ツリービジュアルエディタ">
      <div className="canvas-toolbar">
        <div className="canvas-toolbar-group">
          <button type="button" className="btn btn-sm btn-primary" onClick={() => onAddNode(selectedId)}>
            + {selectedId === 'root' ? 'ルート直下に進捗を追加' : '選択ノードの子を追加'}
          </button>
          {selectedId !== 'root' ? (
            <button type="button" className="btn btn-sm" onClick={() => onAddNode('root')}>
              + ルート直下に追加
            </button>
          ) : null}
          <button type="button" className="btn btn-sm" onClick={onAutoLayout}>
            ツリー自動整列
          </button>
        </div>

        <div className="canvas-toolbar-group">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.1).toFixed(1))))}
          >
            縮小
          </button>
          <span className="mono">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(1))))}
          >
            拡大
          </button>
          <button type="button" className="btn btn-sm" onClick={() => setZoom(1)}>
            100%
          </button>
        </div>
      </div>

      <div className="canvas-viewport">
        <div
          className="canvas-stage"
          style={{
            width: `${maxX}px`,
            height: `${maxY}px`,
            transform: `scale(${zoom})`,
          }}
        >
          {/* 親子接続エッジ（Minecraft進捗ツリー風の直角コネクタ線） */}
          <svg className="tree-edges-svg" width={maxX} height={maxY}>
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
                <path
                  key={`${node.parentId}->${node.id}`}
                  d={`M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`}
                  fill="none"
                  stroke={isHighlighted ? '#22c55e' : '#475569'}
                  strokeWidth={isHighlighted ? 2.5 : 2}
                />
              );
            })}
          </svg>

          {/* ルートノード */}
          <div
            role="button"
            tabIndex={0}
            className={`tree-node root-node${selectedId === 'root' ? ' selected' : ''}${rootHasError ? ' has-error' : ''}`}
            style={{ left: `${ROOT_X}px`, top: `${ROOT_Y}px` }}
            onClick={() => onSelect('root')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') onSelect('root');
            }}
          >
            <div className="node-top-row">
              <span className="frame-tag root">ROOT</span>
              <span className="mono">{tab.nodes.length}件</span>
            </div>
            <div className="node-title">{tab.title || '(タイトル未入力)'}</div>
            <div className="node-icon-id">{tab.icon}</div>
            <div className="node-footer">
              <span className="mono">{tab.id}</span>
              <span>起点タブ</span>
            </div>
          </div>

          {/* オリジナル進捗ノード群 */}
          {tab.nodes.map((node, idx) => {
            const pos = positionMap.get(node.id) ?? { x: 260, y: 40 };
            const isSelected = selectedId === node.id;
            const hasError = errorNodeIndices.has(idx);

            return (
              <div
                key={node.id}
                role="button"
                tabIndex={0}
                className={`tree-node frame-${node.frame}${isSelected ? ' selected' : ''}${hasError ? ' has-error' : ''}`}
                style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
                onPointerDown={(e) => handleNodePointerDown(e, node.id)}
                onPointerMove={handleNodePointerMove}
                onPointerUp={handleNodePointerUp}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') onSelect(node.id);
                }}
              >
                <div className="node-top-row">
                  <span className={`frame-tag ${node.frame}`}>{node.frame.toUpperCase()}</span>
                  <span className="mono">条件 {node.criteria.length}</span>
                </div>
                <div className="node-title">{node.title || '(タイトル未入力)'}</div>
                <div className="node-icon-id">{node.icon}</div>
                <div className="node-footer">
                  <span className="mono">{node.id}</span>
                  <span>{node.hidden ? '隠し' : '通常'}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
