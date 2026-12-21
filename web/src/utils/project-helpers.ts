/**
 * Web GUI 向けのプロジェクト操作・ツリー自動整列・ダウンロード・localStorage 永続化ユーティリティ。
 */

import type {
  AdvancementProject,
  CustomAdvancementNode,
  CustomTab,
} from '@advancement-share/core';
import {
  VANILLA_CATEGORIES,
  createDefaultProject,
  getVanillaAdvancementsByCategory,
  validateProject,
} from '@advancement-share/core';

const STORAGE_KEY = 'advancement-share-datapack.project.v1';

/**
 * localStorage から前回のプロジェクトを安全に復元します。破損している場合は既定値を返します。
 */
export function loadSavedProject(fallback: AdvancementProject): AdvancementProject {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      const check = validateProject(parsed);
      // 編集中の一時エラーを含むデータでも構造が揃っていれば復元する
      const obj = parsed as Partial<AdvancementProject>;
      if (obj.schemaVersion === '1.0.0' && obj.pack && obj.settings && Array.isArray(obj.customTabs) && Array.isArray(obj.externalPacks)) {
        return parsed as AdvancementProject;
      }
      if (check.valid) return parsed as AdvancementProject;
    }
  } catch {
    // 破損データは無視してフォールバック
  }
  return fallback;
}

/**
 * プロジェクトを localStorage へ保存します（容量超過等の例外は安全に握りつぶす）。
 */
export function saveProjectToStorage(project: AdvancementProject): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
  } catch {
    // プライベートモードや容量上限時は無視
  }
}

/**
 * 既存ID配列と衝突しない安全な連番IDを生成します。
 */
export function generateUniqueId(prefix: string, existingIds: Iterable<string>): string {
  const used = new Set(existingIds);
  let num = 1;
  while (used.has(`${prefix}_${num}`)) {
    num += 1;
  }
  return `${prefix}_${num}`;
}

/**
 * 親子関係に基づいてタブ内ノードの表示座標を自動的にツリー整列します。
 */
export function autoLayoutTabNodes(tab: CustomTab): CustomTab {
  const childrenMap = new Map<string, CustomAdvancementNode[]>();
  const nodeIds = new Set(tab.nodes.map((n) => n.id));

  for (const node of tab.nodes) {
    const parentKey = node.parentId === 'root' || !nodeIds.has(node.parentId) ? 'root' : node.parentId;
    const list = childrenMap.get(parentKey) ?? [];
    list.push(node);
    childrenMap.set(parentKey, list);
  }

  const positions = new Map<string, { x: number; y: number }>();
  const visited = new Set<string>();
  let leafRow = 0;

  const startX = 20;
  const colSpacing = 224;
  const rowSpacing = 132;
  const startY = 36;

  function placeSubtree(node: CustomAdvancementNode, depth: number): number {
    if (visited.has(node.id)) return startY + leafRow * rowSpacing;
    visited.add(node.id);

    const children = (childrenMap.get(node.id) ?? []).filter((c) => !visited.has(c.id));
    if (children.length === 0) {
      const y = startY + leafRow * rowSpacing;
      leafRow += 1;
      positions.set(node.id, { x: startX + depth * colSpacing, y });
      return y;
    }

    const childYs = children.map((c) => placeSubtree(c, depth + 1));
    const midY = Math.round((childYs[0]! + childYs[childYs.length - 1]!) / 2);
    positions.set(node.id, { x: startX + depth * colSpacing, y: midY });
    return midY;
  }

  const rootChildren = childrenMap.get('root') ?? [];
  for (const child of rootChildren) {
    placeSubtree(child, 1);
  }
  // 循環や孤立で未訪問になったノードも安全に配置
  for (const node of tab.nodes) {
    if (!visited.has(node.id)) {
      placeSubtree(node, 1);
    }
  }

  return {
    ...tab,
    nodes: tab.nodes.map((node) => ({
      ...node,
      editorPosition: positions.get(node.id) ?? node.editorPosition ?? { x: startX + colSpacing, y: startY },
    })),
  };
}

/**
 * バイト配列またはテキストをブラウザからファイルとしてダウンロードします。
 */
export function triggerFileDownload(
  content: Uint8Array | string,
  fileName: string,
  mimeType: string,
): void {
  const blobPart: BlobPart =
    typeof content === 'string'
      ? content
      : new Uint8Array(content);
  const blob = new Blob([blobPart], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  // リソース解放
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * 新規のオリジナル進捗タブを生成します。
 */
export function createEmptyTab(existingIds: Iterable<string>): CustomTab {
  const id = generateUniqueId('custom_tab', existingIds);
  return {
    id,
    title: '新しいオリジナル進捗',
    description: 'このサーバー限定の進捗ツリー',
    icon: 'minecraft:nether_star',
    background: 'minecraft:gui/advancements/backgrounds/adventure',
    nodes: [],
  };
}

/**
 * 新規のオリジナル進捗ノードを生成します。
 */
export function createEmptyNode(
  parentId: string,
  existingIds: Iterable<string>,
  basePosition?: { x: number; y: number },
): CustomAdvancementNode {
  const id = generateUniqueId('quest', existingIds);
  return {
    id,
    parentId,
    title: '新しい進捗',
    description: '達成条件の説明をここに記述します',
    icon: 'minecraft:diamond',
    frame: 'task',
    showToast: true,
    announceToChat: true,
    hidden: false,
    criteria: [
      {
        key: 'req_1',
        kind: 'obtain_item',
        item: 'minecraft:diamond',
        minCount: 1,
      },
    ],
    requirementMode: 'all',
    editorPosition: basePosition ?? { x: 240, y: 0 },
  };
}

/**
 * プロジェクト設定で有効化されているバニラ進捗カテゴリの合計件数を算出します。
 */
export function countEnabledVanillaAdvancements(project: AdvancementProject): number {
  return VANILLA_CATEGORIES.reduce((acc, cat) => {
    if (!project.settings.vanillaCategories[cat.key]) return acc;
    return acc + getVanillaAdvancementsByCategory(project.pack.targetVersion, cat.key).length;
  }, 0);
}

/**
 * ディープクローン済みプロジェクトを返します。
 */
export function cloneProject(project: AdvancementProject): AdvancementProject {
  return structuredClone(project);
}

export { createDefaultProject };
