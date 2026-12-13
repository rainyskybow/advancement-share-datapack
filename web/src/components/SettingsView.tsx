/**
 * パック基本設定・ゲーム内GUI起動導線・Lキー共有同期・バニラ進捗監視設定画面。
 */

import { useState } from 'react';
import {
  SUPPORTED_MC_VERSIONS,
  VANILLA_CATEGORIES,
  getVanillaAdvancementsByCategory,
  getVersionProfile,
} from '@advancement-share/core';
import type {
  AdvancementProject,
  GuiLanguage,
  SupportedMinecraftVersion,
  VanillaCategoryKey,
} from '@advancement-share/core';

interface SettingsViewProps {
  project: AdvancementProject;
  onChange: (next: AdvancementProject) => void;
}

export function SettingsView({ project, onChange }: SettingsViewProps) {
  const [previewCat, setPreviewCat] = useState<VanillaCategoryKey>('story');
  const profile = getVersionProfile(project.pack.targetVersion);
  const previewList = getVanillaAdvancementsByCategory(project.pack.targetVersion, previewCat);

  const updatePack = (patch: Partial<AdvancementProject['pack']>) => {
    onChange({ ...project, pack: { ...project.pack, ...patch } });
  };

  const updateSettings = (patch: Partial<AdvancementProject['settings']>) => {
    onChange({ ...project, settings: { ...project.settings, ...patch } });
  };

  const toggleVanillaCat = (key: VanillaCategoryKey, checked: boolean) => {
    updateSettings({
      vanillaCategories: {
        ...project.settings.vanillaCategories,
        [key]: checked,
      },
    });
  };

  return (
    <div className="page-scroll">
      <div className="page-container">
        <div className="card-grid-2">
          {/* パック基本情報 */}
          <section className="panel">
            <h2>データパック基本情報</h2>
            <div className="field">
              <label>パック表示名（改行不可・最大64文字）</label>
              <input
                type="text"
                value={project.pack.name}
                onChange={(e) => updatePack({ name: e.target.value })}
              />
            </div>

            <div className="field">
              <label>名前空間（英小文字・数字・_・-、minecraft 不可）</label>
              <input
                type="text"
                value={project.pack.namespace}
                onChange={(e) => updatePack({ namespace: e.target.value })}
              />
              <span className="field-hint">
                OP管理コマンドは <span className="mono">/function {project.pack.namespace}:admin/menu</span> になります。
              </span>
            </div>

            <div className="field">
              <label>pack.mcmeta 説明文（改行不可・最大200文字）</label>
              <input
                type="text"
                value={project.pack.description}
                onChange={(e) => updatePack({ description: e.target.value })}
              />
            </div>

            <div className="field">
              <label>対象 Minecraft Java Edition バージョン</label>
              <select
                value={project.pack.targetVersion}
                onChange={(e) =>
                  updatePack({ targetVersion: e.target.value as SupportedMinecraftVersion })
                }
              >
                {SUPPORTED_MC_VERSIONS.map((v) => {
                  const p = getVersionProfile(v);
                  return (
                    <option key={v} value={v}>
                      {p.label} (バニラ進捗 {p.expectedVanillaAdvancementCount}件)
                    </option>
                  );
                })}
              </select>
              <span className="field-hint">
                形式: {profile.packFormatMode === 'legacy' ? `pack_format ${profile.dataPackFormat[0]}` : `min/max_format [${profile.dataPackFormat.join(', ')}]`} / 通知ルール: <span className="mono">{profile.advancementMessageGamerule}</span> / Predicate世代: <span className="mono">{profile.predicateGeneration}</span>
              </span>
            </div>
          </section>

          {/* GUI・共有動作設定 */}
          <section className="panel">
            <h2>ゲーム内GUI・進捗共有設定</h2>
            <div className="field">
              <label>/trigger コマンド名（最大16文字）</label>
              <input
                type="text"
                value={project.settings.triggerName}
                onChange={(e) => updateSettings({ triggerName: e.target.value })}
              />
              <span className="field-hint">
                補助コマンド: <span className="mono">/trigger {project.settings.triggerName} set 1</span>
              </span>
            </div>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={project.settings.enablePauseScreenButton}
                onChange={(e) => updateSettings({ enablePauseScreenButton: e.target.checked })}
              />
              ポーズ画面（Escキー）に専用ボタンを追加（標準・推奨）
            </label>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={project.settings.enableQuickActionsKey}
                onChange={(e) => updateSettings({ enableQuickActionsKey: e.target.checked })}
              />
              Quick Actions キー（Gキー）にも登録する（任意オプション・既定OFF）
            </label>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={project.settings.syncToPlayers}
                onChange={(e) => updateSettings({ syncToPlayers: e.target.checked })}
              />
              Lキー進捗をサーバー全員へ自動付与する（ゲーム内OP画面でいつでも切替可）
            </label>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={project.settings.notifyFirstClear}
                onChange={(e) => updateSettings({ notifyFirstClear: e.target.checked })}
              />
              サーバー初回達成時に全体チャット通知を行う
            </label>

            <div className="field-row">
              <div className="field">
                <label>GUI表示言語</label>
                <select
                  value={project.settings.language}
                  onChange={(e) => updateSettings({ language: e.target.value as GuiLanguage })}
                >
                  <option value="ja_jp">日本語 (ja_jp)</option>
                  <option value="en_us">English (en_us)</option>
                </select>
              </div>
              <div className="field">
                <label>1ページ表示件数 (4 - 12)</label>
                <input
                  type="number"
                  min={4}
                  max={12}
                  value={project.settings.pageSize}
                  onChange={(e) =>
                    updateSettings({
                      pageSize: Math.min(12, Math.max(4, Math.floor(Number(e.target.value) || 8))),
                    })
                  }
                />
              </div>
            </div>

            <div className="field">
              <label>分散ポーリング 1tick 判定件数 (1 - 32)</label>
              <input
                type="number"
                min={1}
                max={32}
                value={project.settings.pollBatchSize}
                onChange={(e) =>
                  updateSettings({
                    pollBatchSize: Math.min(32, Math.max(1, Math.floor(Number(e.target.value) || 8))),
                  })
                }
              />
              <span className="field-hint">
                既定値 8 でバニラ全進捗を約 0.8 秒で1周し、TPS 20 を維持します。
              </span>
            </div>
          </section>
        </div>

        {/* バニラ進捗カテゴリ選択＆プレビュー */}
        <section className="panel">
          <h2>バニラ進捗の監視対象（{project.pack.targetVersion}: 計 {profile.expectedVanillaAdvancementCount}件）</h2>
          <p>
            バニラ進捗JSONを一切上書きせず非侵襲で検知するため、他データパックと競合しません。チェックを外したカテゴリは監視・GUI表示から除外されます。
          </p>

          <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
            {VANILLA_CATEGORIES.map((cat) => {
              const count = getVanillaAdvancementsByCategory(project.pack.targetVersion, cat.key).length;
              return (
                <label key={cat.key} className="checkbox-row" style={{ background: 'var(--bg-elevated)', padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--border-subtle)' }}>
                  <input
                    type="checkbox"
                    checked={project.settings.vanillaCategories[cat.key]}
                    onChange={(e) => toggleVanillaCat(cat.key, e.target.checked)}
                  />
                  <span>
                    {cat.labelJa} ({count}件)
                  </span>
                </label>
              );
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)', fontWeight: 700 }}>
              公式バニラ進捗カタログ確認:
            </span>
            {VANILLA_CATEGORIES.map((cat) => (
              <button
                key={cat.key}
                type="button"
                className={`btn btn-sm${previewCat === cat.key ? ' btn-accent' : ''}`}
                onClick={() => setPreviewCat(cat.key)}
              >
                {cat.labelJa}
              </button>
            ))}
          </div>

          <div style={{ maxHeight: '260px', overflowY: 'auto', border: '1px solid var(--border-subtle)', borderRadius: '8px' }}>
            <table className="data-table">
              <thead>
                <tr>
                  <th>リソースID</th>
                  <th>アイコン</th>
                  <th>種別</th>
                  <th>導入バージョン</th>
                </tr>
              </thead>
              <tbody>
                {previewList.map((item) => (
                  <tr key={item.id}>
                    <td className="mono">{item.id}</td>
                    <td className="mono">{item.icon}</td>
                    <td>{item.frame}</td>
                    <td className="mono">{item.minVersion}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
