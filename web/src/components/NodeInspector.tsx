/**
 * 選択中のオリジナル進捗タブ（ROOT）または進捗ノードをノーコードで編集する右インスペクタパネル。
 * 全12種の達成条件テンプレート、AND/OR/custom 判定、上級者向け Raw JSON、報酬設定に対応します。
 */

import { useEffect, useId, useRef, useState } from 'react';
import type {
  AdvancementFrame,
  ConditionTemplate,
  CustomAdvancementNode,
  CustomTab,
  RequirementMode,
} from '@advancement-share/core';
import {
  BACKGROUND_PRESETS,
  BIOME_PRESETS,
  CONDITION_KIND_META,
  DIMENSION_PRESETS,
  ENTITY_PRESETS,
  ITEM_PRESETS,
  createDefaultCondition,
} from '../data/presets.js';
import { generateUniqueId } from '../utils/project-helpers.js';
import { CopyIcon, PlusIcon, TrashIcon } from './Icons.js';
import { ResourcePicker } from './ResourcePicker.js';

interface NodeInspectorProps {
  tab: CustomTab;
  namespace: string;
  selectedId: 'root' | string;
  onUpdateTab: (nextTab: CustomTab) => void;
  onDeleteTab: () => void;
  onUpdateNode: (oldId: string, nextNode: CustomAdvancementNode) => void;
  onDuplicateNode: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
}

export function NodeInspector({
  tab,
  namespace,
  selectedId,
  onUpdateTab,
  onDeleteTab,
  onUpdateNode,
  onDuplicateNode,
  onDeleteNode,
}: NodeInspectorProps) {
  const idPrefix = useId();
  const pendingRenameRef = useRef<{ tabId: string; from: string; to: string } | null>(null);
  const [rawCondDraftMap, setRawCondDraftMap] = useState<Record<string, string>>({});
  const [rawCondErrorMap, setRawCondErrorMap] = useState<Record<string, string>>({});
  const [customReqDraft, setCustomReqDraft] = useState<string | null>(null);
  const [customReqError, setCustomReqError] = useState<string>('');

  // タブまたは選択ノード切替時にドラフトとエラー状態をクリア（ノードID変更時はキー接頭辞を付け替えて保持）
  useEffect(() => {
    const rename = pendingRenameRef.current;
    if (rename && rename.tabId === tab.id && rename.to === selectedId) {
      const fromPrefix = `${rename.from}:`;
      const remap = (m: Record<string, string>) =>
        Object.fromEntries(
          Object.entries(m).map(([k, v]) => [
            k.startsWith(fromPrefix) ? `${rename.to}:${k.slice(fromPrefix.length)}` : k,
            v,
          ]),
        );
      setRawCondDraftMap(remap);
      setRawCondErrorMap(remap);
      pendingRenameRef.current = null;
      return;
    }
    pendingRenameRef.current = null;
    setRawCondDraftMap({});
    setRawCondErrorMap({});
    setCustomReqDraft(null);
    setCustomReqError('');
  }, [tab.id, selectedId]);

  const fid = (suffix: string) => `${idPrefix}-${suffix}`;

  // ルート（タブ自体）の編集画面
  if (selectedId === 'root') {
    return (
      <aside className="inspector-pane" aria-label="タブ設定インスペクタ">
        <div className="pane-header">
          <h2 className="pane-title">タブ設定（ルート進捗）</h2>
          <button type="button" className="btn btn-sm btn-danger" onClick={onDeleteTab}>
            <TrashIcon />
            <span>タブを削除</span>
          </button>
        </div>

        <div className="form-section">
          <div className="field">
            <label htmlFor={fid('tab-id')}>
              タブID（英小文字・数字・_・-）<span className="required-mark" aria-hidden="true"> *</span>
            </label>
            <input
              id={fid('tab-id')}
              type="text"
              required
              maxLength={32}
              pattern="[a-z0-9_\-]{1,32}"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={tab.id}
              onChange={(e) => onUpdateTab({ ...tab, id: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor={fid('tab-title')}>
              タブタイトル<span className="required-mark" aria-hidden="true"> *</span>
            </label>
            <input
              id={fid('tab-title')}
              type="text"
              required
              maxLength={160}
              value={tab.title}
              onChange={(e) => onUpdateTab({ ...tab, title: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor={fid('tab-desc')}>
              タブ説明文<span className="required-mark" aria-hidden="true"> *</span>
            </label>
            <input
              id={fid('tab-desc')}
              type="text"
              required
              maxLength={160}
              value={tab.description}
              onChange={(e) => onUpdateTab({ ...tab, description: e.target.value })}
            />
          </div>
          <ResourcePicker
            label="ルートアイコン"
            value={tab.icon}
            presets={ITEM_PRESETS}
            required
            onChange={(icon) => onUpdateTab({ ...tab, icon })}
          />
          <ResourcePicker
            label="背景テクスチャID (.png 不要)"
            value={tab.background}
            presets={BACKGROUND_PRESETS}
            hint="例: minecraft:gui/advancements/backgrounds/adventure"
            required
            onChange={(background) => onUpdateTab({ ...tab, background })}
          />
        </div>
      </aside>
    );
  }

  const node = tab.nodes.find((n) => n.id === selectedId);
  if (!node) {
    return (
      <aside className="inspector-pane" aria-label="進捗ノード編集インスペクタ">
        <div className="empty-state">編集する進捗ノードをキャンバス上で選択してください。</div>
      </aside>
    );
  }

  const update = (patch: Partial<CustomAdvancementNode>) => {
    onUpdateNode(node.id, { ...node, ...patch });
  };

  const handleConditionChange = (idx: number, nextCond: ConditionTemplate) => {
    const nextCriteria = node.criteria.map((c, i) => (i === idx ? nextCond : c));
    update({ criteria: nextCriteria });
  };

  const handleAddCondition = () => {
    const nextKey = generateUniqueId(
      'req',
      node.criteria.map((c) => c.key),
    );
    update({
      criteria: [...node.criteria, createDefaultCondition('obtain_item', nextKey)],
    });
  };

  const handleRemoveCondition = (idx: number) => {
    if (node.criteria.length <= 1) return;
    const nodePrefix = `${node.id}:`;
    const remap = (m: Record<string, string>) =>
      Object.fromEntries(
        Object.entries(m).flatMap(([k, v]) => {
          if (!k.startsWith(nodePrefix)) return [[k, v]];
          const rest = k.slice(nodePrefix.length);
          const sep = rest.indexOf(':');
          if (sep === -1) return [[k, v]];
          const entryIdx = Number(rest.slice(0, sep));
          if (!Number.isInteger(entryIdx)) return [[k, v]];
          if (entryIdx === idx) return [];
          const suffix = rest.slice(sep + 1);
          return [[`${node.id}:${entryIdx > idx ? entryIdx - 1 : entryIdx}:${suffix}`, v]];
        }),
      );
    setRawCondDraftMap(remap);
    setRawCondErrorMap(remap);
    update({
      criteria: node.criteria.filter((_, i) => i !== idx),
    });
  };

  const rewards = node.rewards ?? {};
  const updateRewards = (patch: Partial<NonNullable<CustomAdvancementNode['rewards']>>) => {
    const merged = { ...rewards, ...patch };
    update({ rewards: merged });
  };

  const availableParents = tab.nodes.filter((n) => n.id !== node.id);
  const displayedCustomReq =
    customReqDraft ?? JSON.stringify(node.requirements ?? node.criteria.map((c) => [c.key]));

  return (
    <aside className="inspector-pane" aria-label="進捗ノード編集インスペクタ">
      <div className="pane-header">
        <h2 className="pane-title">進捗ノード編集</h2>
        <div className="inline-actions">
          <button type="button" className="btn btn-sm" onClick={() => onDuplicateNode(node.id)}>
            <CopyIcon />
            <span>複製</span>
          </button>
          <button type="button" className="btn btn-sm btn-danger" onClick={() => onDeleteNode(node.id)}>
            <TrashIcon />
            <span>削除</span>
            <span className="visually-hidden">（進捗ノード {node.title || node.id}）</span>
          </button>
        </div>
      </div>

      {/* 基本情報 */}
      <div className="form-section">
        <h3 className="form-section-title">基本情報</h3>
        <div className="field-row">
          <div className="field">
            <label htmlFor={fid('node-id')}>
              ノードID（root不可）<span className="required-mark" aria-hidden="true"> *</span>
            </label>
            <input
              id={fid('node-id')}
              type="text"
              required
              maxLength={48}
              pattern="[a-z0-9_\-]{1,48}"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={node.id}
              onChange={(e) => {
                pendingRenameRef.current = { tabId: tab.id, from: node.id, to: e.target.value };
                update({ id: e.target.value });
              }}
            />
          </div>
          <div className="field">
            <label htmlFor={fid('node-parent')}>親ノード</label>
            <select
              id={fid('node-parent')}
              value={node.parentId}
              onChange={(e) => update({ parentId: e.target.value })}
            >
              <option value="root">root ({tab.title})</option>
              {availableParents.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} ({p.id})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <label htmlFor={fid('node-title')}>
            進捗タイトル（改行不可）<span className="required-mark" aria-hidden="true"> *</span>
          </label>
          <input
            id={fid('node-title')}
            type="text"
            required
            maxLength={160}
            value={node.title}
            onChange={(e) => update({ title: e.target.value })}
          />
        </div>

        <div className="field">
          <label htmlFor={fid('node-desc')}>
            進捗説明文（改行不可）<span className="required-mark" aria-hidden="true"> *</span>
          </label>
          <input
            id={fid('node-desc')}
            type="text"
            required
            maxLength={160}
            value={node.description}
            onChange={(e) => update({ description: e.target.value })}
          />
        </div>

        <ResourcePicker
          label="アイコンアイテム"
          value={node.icon}
          presets={ITEM_PRESETS}
          required
          onChange={(icon) => update({ icon })}
        />

        <div className="field">
          <label htmlFor={fid('node-frame')}>フレーム種別</label>
          <select
            id={fid('node-frame')}
            value={node.frame}
            onChange={(e) => update({ frame: e.target.value as AdvancementFrame })}
          >
            <option value="task">タスク (task / 四角枠)</option>
            <option value="goal">目標 (goal / 角丸枠)</option>
            <option value="challenge">挑戦 (challenge / トゲ枠)</option>
          </select>
        </div>

        <fieldset className="checkbox-group">
          <legend className="checkbox-group-legend">表示・通知オプション</legend>
          <div className="checkbox-row">
            <input
              id={fid('node-toast')}
              type="checkbox"
              checked={node.showToast}
              onChange={(e) => update({ showToast: e.target.checked })}
            />
            <label htmlFor={fid('node-toast')}>達成時に右上トーストを表示</label>
          </div>
          <div className="checkbox-row">
            <input
              id={fid('node-announce')}
              type="checkbox"
              checked={node.announceToChat}
              onChange={(e) => update({ announceToChat: e.target.checked })}
            />
            <label htmlFor={fid('node-announce')}>達成時にバニラチャット通知を表示</label>
          </div>
          <div className="checkbox-row">
            <input
              id={fid('node-hidden')}
              type="checkbox"
              checked={node.hidden}
              onChange={(e) => update({ hidden: e.target.checked })}
            />
            <label htmlFor={fid('node-hidden')}>未達成時に L キー画面で隠す（隠し進捗）</label>
          </div>
        </fieldset>
      </div>

      {/* 達成条件ビルダー */}
      <div className="form-section">
        <div className="form-section-title">
          <h3 className="tabular">達成条件（{node.criteria.length}件）</h3>
          <button type="button" className="btn btn-sm" onClick={handleAddCondition}>
            <PlusIcon />
            <span>条件を追加</span>
          </button>
        </div>

        <div className="field">
          <label htmlFor={fid('req-mode')}>複数条件の判定ルール</label>
          <select
            id={fid('req-mode')}
            value={node.requirementMode}
            onChange={(e) => {
              const mode = e.target.value as RequirementMode;
              setCustomReqDraft(null);
              setCustomReqError('');
              if (mode === 'custom' && !node.requirements) {
                update({ requirementMode: mode, requirements: node.criteria.map((c) => [c.key]) });
              } else {
                update({ requirementMode: mode });
              }
            }}
          >
            <option value="all">すべて達成 (AND)</option>
            <option value="any">いずれか1つ達成 (OR)</option>
            <option value="custom">カスタム requirements 配列 (上級)</option>
          </select>
        </div>

        {node.requirementMode === 'custom' ? (
          <div className="field">
            <label htmlFor={fid('custom-req')}>requirements JSON (2次元配列)</label>
            <textarea
              id={fid('custom-req')}
              rows={3}
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="none"
              aria-invalid={customReqError ? true : undefined}
              aria-describedby={customReqError ? fid('custom-req-err') : undefined}
              value={displayedCustomReq}
              onChange={(e) => {
                const rawVal = e.target.value;
                setCustomReqDraft(rawVal);
                try {
                  const parsed = JSON.parse(rawVal) as unknown;
                  const isValidRequirements =
                    Array.isArray(parsed) &&
                    parsed.length > 0 &&
                    parsed.every(
                      (group) =>
                        Array.isArray(group) &&
                        group.length > 0 &&
                        group.every((key) => typeof key === 'string' && key.trim() !== ''),
                    );
                  if (isValidRequirements) {
                    setCustomReqError('');
                    update({ requirements: parsed as string[][] });
                  } else {
                    setCustomReqError('空でない文字列の2次元配列で指定してください。');
                  }
                } catch {
                  setCustomReqError('JSON構文エラーがあります。');
                }
              }}
            />
            {customReqError ? (
              <span id={fid('custom-req-err')} className="field-error">
                {customReqError}
              </span>
            ) : null}
          </div>
        ) : null}

        {node.criteria.map((cond, idx) => {
          const condKeyId = fid(`cond-${idx}-key`);
          const condKindId = fid(`cond-${idx}-kind`);
          const condMinId = fid(`cond-${idx}-min`);
          const condTriggerId = fid(`cond-${idx}-trigger`);
          const condJsonId = fid(`cond-${idx}-json`);
          const condJsonErrId = fid(`cond-${idx}-json-err`);
          const draftKey = `${node.id}:${idx}:${cond.kind}`;
          const rawErr = rawCondErrorMap[draftKey] ?? '';

          return (
            <div key={`${node.id}-${idx}-${cond.kind}`} className="condition-card">
              <div className="condition-card-header">
                <strong className="condition-card-label tabular">条件 #{idx + 1}</strong>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  disabled={node.criteria.length <= 1}
                  onClick={() => handleRemoveCondition(idx)}
                >
                  <TrashIcon />
                  <span>削除</span>
                  <span className="visually-hidden">（条件 #{idx + 1}）</span>
                </button>
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor={condKeyId}>
                    条件キー<span className="required-mark" aria-hidden="true"> *</span>
                  </label>
                  <input
                    id={condKeyId}
                    type="text"
                    required
                    maxLength={48}
                    pattern="[a-z0-9_\-]{1,48}"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={cond.key}
                    onChange={(e) => handleConditionChange(idx, { ...cond, key: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor={condKindId}>条件タイプ</label>
                  <select
                    id={condKindId}
                    value={cond.kind}
                    onChange={(e) => {
                      const condPrefix = `${node.id}:${idx}:`;
                      setRawCondDraftMap((m) =>
                        Object.fromEntries(Object.entries(m).filter(([k]) => !k.startsWith(condPrefix))),
                      );
                      setRawCondErrorMap((m) =>
                        Object.fromEntries(Object.entries(m).filter(([k]) => !k.startsWith(condPrefix))),
                      );
                      handleConditionChange(
                        idx,
                        createDefaultCondition(e.target.value as ConditionTemplate['kind'], cond.key),
                      );
                    }}
                  >
                    {CONDITION_KIND_META.map((m) => (
                      <option key={m.kind} value={m.kind}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {cond.kind === 'obtain_item' ? (
                <>
                  <ResourcePicker
                    label="対象アイテム / タグ"
                    value={cond.item}
                    presets={ITEM_PRESETS}
                    required
                    onChange={(item) => handleConditionChange(idx, { ...cond, item })}
                  />
                  <div className="field">
                    <label htmlFor={condMinId}>最低所持数 (1 - 2304)</label>
                    <input
                      id={condMinId}
                      type="number"
                      min={1}
                      max={2304}
                      inputMode="numeric"
                      value={cond.minCount ?? 1}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        handleConditionChange(idx, {
                          ...cond,
                          minCount: Number.isFinite(val) && val >= 1 ? Math.floor(val) : 1,
                        });
                      }}
                    />
                  </div>
                </>
              ) : null}

              {cond.kind === 'kill_entity' ? (
                <ResourcePicker
                  label="討伐対象モブ"
                  value={cond.entity}
                  presets={ENTITY_PRESETS}
                  required
                  onChange={(entity) => handleConditionChange(idx, { ...cond, entity })}
                />
              ) : null}

              {cond.kind === 'visit_biome' ? (
                <ResourcePicker
                  label="訪問対象バイオーム"
                  value={cond.biome}
                  presets={BIOME_PRESETS}
                  required
                  onChange={(biome) => handleConditionChange(idx, { ...cond, biome })}
                />
              ) : null}

              {cond.kind === 'consume_item' ? (
                <ResourcePicker
                  label="飲食・消費アイテム"
                  value={cond.item}
                  presets={ITEM_PRESETS}
                  required
                  onChange={(item) => handleConditionChange(idx, { ...cond, item })}
                />
              ) : null}

              {cond.kind === 'place_block' ? (
                <ResourcePicker
                  label="設置対象ブロック / タグ"
                  value={cond.block}
                  presets={ITEM_PRESETS}
                  required
                  onChange={(block) => handleConditionChange(idx, { ...cond, block })}
                />
              ) : null}

              {cond.kind === 'change_dimension' ? (
                <ResourcePicker
                  label="移動先ディメンション"
                  value={cond.toDimension}
                  presets={DIMENSION_PRESETS}
                  required
                  onChange={(toDimension) => handleConditionChange(idx, { ...cond, toDimension })}
                />
              ) : null}

              {cond.kind === 'craft_recipe' ? (
                <ResourcePicker
                  label="クラフト対象レシピID"
                  value={cond.recipe}
                  presets={ITEM_PRESETS}
                  required
                  onChange={(recipe) => handleConditionChange(idx, { ...cond, recipe })}
                />
              ) : null}

              {cond.kind === 'villager_trade' ? (
                <ResourcePicker
                  label="取引アイテム（空欄で任意取引）"
                  value={cond.item ?? ''}
                  presets={ITEM_PRESETS}
                  placeholder="空欄なら任意の取引で達成"
                  onChange={(v) =>
                    handleConditionChange(
                      idx,
                      v.trim() ? { ...cond, item: v.trim() } : { key: cond.key, kind: 'villager_trade' },
                    )
                  }
                />
              ) : null}

              {cond.kind === 'breed_animal' ? (
                <ResourcePicker
                  label="繁殖対象モブ（空欄で任意）"
                  value={cond.entity ?? ''}
                  presets={ENTITY_PRESETS}
                  placeholder="空欄なら任意の動物繁殖で達成"
                  onChange={(v) =>
                    handleConditionChange(
                      idx,
                      v.trim() ? { ...cond, entity: v.trim() } : { key: cond.key, kind: 'breed_animal' },
                    )
                  }
                />
              ) : null}

              {cond.kind === 'tame_animal' ? (
                <ResourcePicker
                  label="手懐け対象モブ（空欄で任意）"
                  value={cond.entity ?? ''}
                  presets={ENTITY_PRESETS}
                  placeholder="空欄なら任意の手懐けで達成"
                  onChange={(v) =>
                    handleConditionChange(
                      idx,
                      v.trim() ? { ...cond, entity: v.trim() } : { key: cond.key, kind: 'tame_animal' },
                    )
                  }
                />
              ) : null}

              {cond.kind === 'impossible' ? (
                <div className="field-hint">
                  手動付与コマンド:{' '}
                  <code className="mono">
                    /advancement grant &lt;player&gt; only {namespace}:custom/{tab.id}/{node.id}
                  </code>
                </div>
              ) : null}

              {cond.kind === 'raw' ? (
                <>
                  <div className="field">
                    <label htmlFor={condTriggerId}>
                      Minecraft トリガーID<span className="required-mark" aria-hidden="true"> *</span>
                    </label>
                    <input
                      id={condTriggerId}
                      type="text"
                      required
                      maxLength={128}
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={cond.trigger}
                      onChange={(e) => handleConditionChange(idx, { ...cond, trigger: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={condJsonId}>conditions JSON (任意)</label>
                    <textarea
                      id={condJsonId}
                      rows={4}
                      spellCheck={false}
                      autoCorrect="off"
                      autoCapitalize="none"
                      aria-invalid={rawErr ? true : undefined}
                      aria-describedby={rawErr ? condJsonErrId : undefined}
                      value={rawCondDraftMap[draftKey] ?? JSON.stringify(cond.conditions ?? {}, null, 2)}
                      onChange={(e) => {
                        const rawStr = e.target.value;
                        setRawCondDraftMap((m) => ({ ...m, [draftKey]: rawStr }));
                        const trimmed = rawStr.trim();
                        if (!trimmed) {
                          setRawCondErrorMap((m) => ({ ...m, [draftKey]: '' }));
                          handleConditionChange(idx, { key: cond.key, kind: 'raw', trigger: cond.trigger });
                          return;
                        }
                        try {
                          const parsed = JSON.parse(trimmed) as unknown;
                          if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
                            setRawCondErrorMap((m) => ({ ...m, [draftKey]: '' }));
                            handleConditionChange(idx, {
                              ...cond,
                              conditions: parsed as Record<string, unknown>,
                            });
                          } else {
                            setRawCondErrorMap((m) => ({
                              ...m,
                              [draftKey]: 'オブジェクト形式 {} で記述してください。',
                            }));
                          }
                        } catch {
                          setRawCondErrorMap((m) => ({
                            ...m,
                            [draftKey]: 'JSON構文エラーがあります。',
                          }));
                        }
                      }}
                    />
                    {rawErr ? (
                      <span id={condJsonErrId} className="field-error">
                        {rawErr}
                      </span>
                    ) : null}
                  </div>
                </>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* 報酬設定 */}
      <div className="form-section">
        <h3 className="form-section-title">達成時報酬（任意）</h3>
        <div className="field">
          <label htmlFor={fid('reward-exp')}>経験値 (0 - 100000)</label>
          <input
            id={fid('reward-exp')}
            type="number"
            min={0}
            max={100000}
            inputMode="numeric"
            value={rewards.experience ?? 0}
            onChange={(e) => {
              const exp = Math.max(0, Math.floor(Number(e.target.value) || 0));
              updateRewards({ experience: exp > 0 ? exp : undefined });
            }}
          />
        </div>

        <div className="field">
          <div className="form-section-title">
            <span className="tabular">付与アイテム（{rewards.items?.length ?? 0}件）</span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                updateRewards({
                  items: [...(rewards.items ?? []), { id: 'minecraft:golden_apple', count: 1 }],
                })
              }
            >
              <PlusIcon />
              <span>追加</span>
              <span className="visually-hidden">（付与アイテム）</span>
            </button>
          </div>
          {(rewards.items ?? []).map((item, idx) => {
            const countId = fid(`reward-item-${idx}-count`);
            return (
              <div key={idx} className="condition-card">
                <ResourcePicker
                  label={`アイテム #${idx + 1}`}
                  value={item.id}
                  presets={ITEM_PRESETS}
                  required
                  onChange={(id) => {
                    const next = (rewards.items ?? []).map((it, i) => (i === idx ? { ...it, id } : it));
                    updateRewards({ items: next });
                  }}
                />
                <div className="field-row">
                  <div className="field">
                    <label htmlFor={countId}>個数 (1-64)</label>
                    <input
                      id={countId}
                      type="number"
                      min={1}
                      max={64}
                      inputMode="numeric"
                      value={item.count}
                      onChange={(e) => {
                        const count = Math.min(64, Math.max(1, Math.floor(Number(e.target.value) || 1)));
                        const next = (rewards.items ?? []).map((it, i) => (i === idx ? { ...it, count } : it));
                        updateRewards({ items: next });
                      }}
                    />
                  </div>
                  <div className="field field-align-end">
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => {
                        const next = (rewards.items ?? []).filter((_, i) => i !== idx);
                        updateRewards({ items: next.length > 0 ? next : undefined });
                      }}
                    >
                      <TrashIcon />
                      <span>削除</span>
                      <span className="visually-hidden">（付与アイテム #{idx + 1}）</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="field">
          <div className="form-section-title">
            <span className="tabular">実行コマンド（{rewards.commands?.length ?? 0}件・先頭 / 不要）</span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                updateRewards({
                  commands: [
                    ...(rewards.commands ?? []),
                    'playsound minecraft:ui.toast.challenge_complete master @s',
                  ],
                })
              }
            >
              <PlusIcon />
              <span>追加</span>
              <span className="visually-hidden">（実行コマンド）</span>
            </button>
          </div>
          {(rewards.commands ?? []).map((cmd, idx) => {
            const cmdId = fid(`reward-cmd-${idx}`);
            return (
              <div key={idx} className="command-row">
                <label htmlFor={cmdId} className="visually-hidden">
                  実行コマンド #{idx + 1}
                </label>
                <input
                  id={cmdId}
                  type="text"
                  maxLength={256}
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={cmd}
                  onChange={(e) => {
                    const next = (rewards.commands ?? []).map((c, i) => (i === idx ? e.target.value : c));
                    updateRewards({ commands: next });
                  }}
                />
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => {
                    const next = (rewards.commands ?? []).filter((_, i) => i !== idx);
                    updateRewards({ commands: next.length > 0 ? next : undefined });
                  }}
                >
                  <TrashIcon />
                  <span>削除</span>
                  <span className="visually-hidden">（実行コマンド #{idx + 1}）</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
