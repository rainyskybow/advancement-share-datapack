/**
 * 選択中のオリジナル進捗タブ（ROOT）または進捗ノードをノーコードで編集する右インスペクタパネル。
 * 全12種の達成条件テンプレート、AND/OR/custom 判定、上級者向け Raw JSON、報酬設定に対応します。
 */

import { useState } from 'react';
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
  const [rawCondErrorMap, setRawCondErrorMap] = useState<Record<number, string>>({});
  const [customReqError, setCustomReqError] = useState<string>('');

  // ルート（タブ自体）の編集画面
  if (selectedId === 'root') {
    return (
      <aside className="inspector-pane" aria-label="タブ設定インスペクタ">
        <div className="pane-header">
          <h2 className="pane-title">タブ設定 (ルート進捗)</h2>
          <button type="button" className="btn btn-sm btn-danger" onClick={onDeleteTab}>
            タブを削除
          </button>
        </div>

        <div className="form-section">
          <div className="field">
            <label>タブID（英小文字・数字・_・-）</label>
            <input
              type="text"
              value={tab.id}
              onChange={(e) => onUpdateTab({ ...tab, id: e.target.value })}
            />
          </div>
          <div className="field">
            <label>タブタイトル</label>
            <input
              type="text"
              value={tab.title}
              onChange={(e) => onUpdateTab({ ...tab, title: e.target.value })}
            />
          </div>
          <div className="field">
            <label>タブ説明文</label>
            <input
              type="text"
              value={tab.description}
              onChange={(e) => onUpdateTab({ ...tab, description: e.target.value })}
            />
          </div>
          <ResourcePicker
            label="ルートアイコン"
            value={tab.icon}
            presets={ITEM_PRESETS}
            onChange={(icon) => onUpdateTab({ ...tab, icon })}
          />
          <ResourcePicker
            label="背景テクスチャID (.png 不要)"
            value={tab.background}
            presets={BACKGROUND_PRESETS}
            hint="例: minecraft:gui/advancements/backgrounds/adventure"
            onChange={(background) => onUpdateTab({ ...tab, background })}
          />
        </div>
      </aside>
    );
  }

  const node = tab.nodes.find((n) => n.id === selectedId);
  if (!node) {
    return (
      <aside className="inspector-pane">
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

  return (
    <aside className="inspector-pane" aria-label="進捗ノード編集インスペクタ">
      <div className="pane-header">
        <h2 className="pane-title">進捗ノード編集</h2>
        <div style={{ display: 'flex', gap: '6px' }}>
          <button type="button" className="btn btn-sm" onClick={() => onDuplicateNode(node.id)}>
            複製
          </button>
          <button type="button" className="btn btn-sm btn-danger" onClick={() => onDeleteNode(node.id)}>
            削除
          </button>
        </div>
      </div>

      {/* 基本情報 */}
      <div className="form-section">
        <h3 className="form-section-title">基本情報</h3>
        <div className="field-row">
          <div className="field">
            <label>ノードID（root不可）</label>
            <input
              type="text"
              value={node.id}
              onChange={(e) => update({ id: e.target.value })}
            />
          </div>
          <div className="field">
            <label>親ノード</label>
            <select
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
          <label>進捗タイトル（改行不可）</label>
          <input
            type="text"
            value={node.title}
            onChange={(e) => update({ title: e.target.value })}
          />
        </div>

        <div className="field">
          <label>進捗説明文（改行不可）</label>
          <input
            type="text"
            value={node.description}
            onChange={(e) => update({ description: e.target.value })}
          />
        </div>

        <ResourcePicker
          label="アイコンアイテム"
          value={node.icon}
          presets={ITEM_PRESETS}
          onChange={(icon) => update({ icon })}
        />

        <div className="field">
          <label>フレーム種別</label>
          <select
            value={node.frame}
            onChange={(e) => update({ frame: e.target.value as AdvancementFrame })}
          >
            <option value="task">タスク (task / 四角枠)</option>
            <option value="goal">目標 (goal / 角丸枠)</option>
            <option value="challenge">挑戦 (challenge / トゲ枠)</option>
          </select>
        </div>

        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={node.showToast}
            onChange={(e) => update({ showToast: e.target.checked })}
          />
          達成時に右上トーストを表示
        </label>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={node.announceToChat}
            onChange={(e) => update({ announceToChat: e.target.checked })}
          />
          達成時にバニラチャット通知を表示
        </label>
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={node.hidden}
            onChange={(e) => update({ hidden: e.target.checked })}
          />
          未達成時に L キー画面で隠す（隠し進捗）
        </label>
      </div>

      {/* 達成条件ビルダー */}
      <div className="form-section">
        <div className="form-section-title">
          <span>達成条件 ({node.criteria.length}件)</span>
          <button type="button" className="btn btn-sm btn-accent" onClick={handleAddCondition}>
            + 条件を追加
          </button>
        </div>

        <div className="field">
          <label>複数条件の判定ルール</label>
          <select
            value={node.requirementMode}
            onChange={(e) => {
              const mode = e.target.value as RequirementMode;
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
            <label>requirements JSON (2次元配列)</label>
            <textarea
              rows={3}
              value={JSON.stringify(node.requirements ?? node.criteria.map((c) => [c.key]))}
              onChange={(e) => {
                try {
                  const parsed = JSON.parse(e.target.value) as unknown;
                  if (Array.isArray(parsed)) {
                    setCustomReqError('');
                    update({ requirements: parsed as string[][] });
                  } else {
                    setCustomReqError('2次元配列で指定してください。');
                  }
                } catch {
                  setCustomReqError('JSON構文エラーがあります。');
                }
              }}
            />
            {customReqError ? <span className="field-hint" style={{ color: '#fca5a5' }}>{customReqError}</span> : null}
          </div>
        ) : null}

        {node.criteria.map((cond, idx) => (
          <div key={`${idx}-${cond.kind}`} className="condition-card">
            <div className="condition-card-header">
              <strong style={{ fontSize: '12px' }}>条件 #{idx + 1}</strong>
              <button
                type="button"
                className="btn btn-sm btn-danger"
                disabled={node.criteria.length <= 1}
                onClick={() => handleRemoveCondition(idx)}
              >
                削除
              </button>
            </div>

            <div className="field-row">
              <div className="field">
                <label>条件キー</label>
                <input
                  type="text"
                  value={cond.key}
                  onChange={(e) => handleConditionChange(idx, { ...cond, key: e.target.value })}
                />
              </div>
              <div className="field">
                <label>条件タイプ</label>
                <select
                  value={cond.kind}
                  onChange={(e) =>
                    handleConditionChange(
                      idx,
                      createDefaultCondition(e.target.value as ConditionTemplate['kind'], cond.key),
                    )
                  }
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
                  onChange={(item) => handleConditionChange(idx, { ...cond, item })}
                />
                <div className="field">
                  <label>最低所持数 (1 - 2304)</label>
                  <input
                    type="number"
                    min={1}
                    max={2304}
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
                onChange={(entity) => handleConditionChange(idx, { ...cond, entity })}
              />
            ) : null}

            {cond.kind === 'visit_biome' ? (
              <ResourcePicker
                label="訪問対象バイオーム"
                value={cond.biome}
                presets={BIOME_PRESETS}
                onChange={(biome) => handleConditionChange(idx, { ...cond, biome })}
              />
            ) : null}

            {cond.kind === 'consume_item' ? (
              <ResourcePicker
                label="飲食・消費アイテム"
                value={cond.item}
                presets={ITEM_PRESETS}
                onChange={(item) => handleConditionChange(idx, { ...cond, item })}
              />
            ) : null}

            {cond.kind === 'place_block' ? (
              <ResourcePicker
                label="設置対象ブロック / タグ"
                value={cond.block}
                presets={ITEM_PRESETS}
                onChange={(block) => handleConditionChange(idx, { ...cond, block })}
              />
            ) : null}

            {cond.kind === 'change_dimension' ? (
              <ResourcePicker
                label="移動先ディメンション"
                value={cond.toDimension}
                presets={DIMENSION_PRESETS}
                onChange={(toDimension) => handleConditionChange(idx, { ...cond, toDimension })}
              />
            ) : null}

            {cond.kind === 'craft_recipe' ? (
              <ResourcePicker
                label="クラフト対象レシピID"
                value={cond.recipe}
                presets={ITEM_PRESETS}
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
                  handleConditionChange(idx, v.trim() ? { ...cond, item: v.trim() } : { key: cond.key, kind: 'villager_trade' })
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
                  handleConditionChange(idx, v.trim() ? { ...cond, entity: v.trim() } : { key: cond.key, kind: 'breed_animal' })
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
                  handleConditionChange(idx, v.trim() ? { ...cond, entity: v.trim() } : { key: cond.key, kind: 'tame_animal' })
                }
              />
            ) : null}

            {cond.kind === 'impossible' ? (
              <div className="field-hint">
                手動付与コマンド: <span className="mono">/advancement grant &lt;player&gt; only {namespace}:custom/{tab.id}/{node.id}</span>
              </div>
            ) : null}

            {cond.kind === 'raw' ? (
              <>
                <div className="field">
                  <label>Minecraft トリガーID</label>
                  <input
                    type="text"
                    value={cond.trigger}
                    onChange={(e) => handleConditionChange(idx, { ...cond, trigger: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>conditions JSON (任意)</label>
                  <textarea
                    rows={4}
                    defaultValue={JSON.stringify(cond.conditions ?? {}, null, 2)}
                    onChange={(e) => {
                      const rawStr = e.target.value.trim();
                      if (!rawStr) {
                        setRawCondErrorMap((m) => ({ ...m, [idx]: '' }));
                        handleConditionChange(idx, { key: cond.key, kind: 'raw', trigger: cond.trigger });
                        return;
                      }
                      try {
                        const parsed = JSON.parse(rawStr) as unknown;
                        if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
                          setRawCondErrorMap((m) => ({ ...m, [idx]: '' }));
                          handleConditionChange(idx, {
                            ...cond,
                            conditions: parsed as Record<string, unknown>,
                          });
                        } else {
                          setRawCondErrorMap((m) => ({ ...m, [idx]: 'オブジェクト形式 {} で記述してください。' }));
                        }
                      } catch {
                        setRawCondErrorMap((m) => ({ ...m, [idx]: 'JSON構文エラーがあります。' }));
                      }
                    }}
                  />
                  {rawCondErrorMap[idx] ? (
                    <span className="field-hint" style={{ color: '#fca5a5' }}>
                      {rawCondErrorMap[idx]}
                    </span>
                  ) : null}
                </div>
              </>
            ) : null}
          </div>
        ))}
      </div>

      {/* 報酬設定 */}
      <div className="form-section">
        <h3 className="form-section-title">達成時報酬（任意）</h3>
        <div className="field">
          <label>経験値 (0 - 100000)</label>
          <input
            type="number"
            min={0}
            max={100000}
            value={rewards.experience ?? 0}
            onChange={(e) => {
              const exp = Math.max(0, Math.floor(Number(e.target.value) || 0));
              updateRewards({ experience: exp > 0 ? exp : undefined });
            }}
          />
        </div>

        <div className="field">
          <div className="form-section-title">
            <span>付与アイテム ({rewards.items?.length ?? 0}件)</span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() =>
                updateRewards({
                  items: [...(rewards.items ?? []), { id: 'minecraft:golden_apple', count: 1 }],
                })
              }
            >
              + 追加
            </button>
          </div>
          {(rewards.items ?? []).map((item, idx) => (
            <div key={idx} className="condition-card">
              <ResourcePicker
                label={`アイテム #${idx + 1}`}
                value={item.id}
                presets={ITEM_PRESETS}
                onChange={(id) => {
                  const next = (rewards.items ?? []).map((it, i) => (i === idx ? { ...it, id } : it));
                  updateRewards({ items: next });
                }}
              />
              <div className="field-row">
                <div className="field">
                  <label>個数 (1-64)</label>
                  <input
                    type="number"
                    min={1}
                    max={64}
                    value={item.count}
                    onChange={(e) => {
                      const count = Math.min(64, Math.max(1, Math.floor(Number(e.target.value) || 1)));
                      const next = (rewards.items ?? []).map((it, i) => (i === idx ? { ...it, count } : it));
                      updateRewards({ items: next });
                    }}
                  />
                </div>
                <div className="field" style={{ justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => {
                      const next = (rewards.items ?? []).filter((_, i) => i !== idx);
                      updateRewards({ items: next.length > 0 ? next : undefined });
                    }}
                  >
                    削除
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="field">
          <div className="form-section-title">
            <span>実行コマンド ({rewards.commands?.length ?? 0}件・先頭 / 不要)</span>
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
              + 追加
            </button>
          </div>
          {(rewards.commands ?? []).map((cmd, idx) => (
            <div key={idx} style={{ display: 'flex', gap: '6px' }}>
              <input
                type="text"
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
                削除
              </button>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
