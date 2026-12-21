/**
 * パック基本設定・バージョン仕様ストリップ・ゲーム内GUI起動導線・
 * Lキー共有同期・バニラ進捗監視設定画面。
 */

import { useId, useState } from 'react';
import {
  SUPPORTED_MC_VERSIONS,
  VANILLA_CATEGORIES,
  getVanillaAdvancementsByCategory,
  getVersionProfile,
} from '@advancement-share/core';
import type {
  AdvancementFrame,
  AdvancementProject,
  GuiLanguage,
  SupportedMinecraftVersion,
  VanillaCategoryKey,
} from '@advancement-share/core';
import { countEnabledVanillaAdvancements } from '../utils/project-helpers.js';
import {
  FileTextIcon,
  RotateCcwIcon,
  SaveIcon,
  UploadIcon,
} from './Icons.js';

interface SettingsViewProps {
  project: AdvancementProject;
  onChange: (next: AdvancementProject) => void;
  onExportJson: () => void;
  onImportJson: () => void;
  onLoadSample: () => void;
  onResetProject: () => void;
}

const FRAME_LABELS: Readonly<Record<AdvancementFrame, string>> = {
  task: 'タスク',
  goal: '目標',
  challenge: '挑戦',
};

export function SettingsView({
  project,
  onChange,
  onExportJson,
  onImportJson,
  onLoadSample,
  onResetProject,
}: SettingsViewProps) {
  const [previewCat, setPreviewCat] = useState<VanillaCategoryKey>('story');
  const idPrefix = useId();
  const profile = getVersionProfile(project.pack.targetVersion);
  const previewList = getVanillaAdvancementsByCategory(project.pack.targetVersion, previewCat);
  const currentCatMeta = VANILLA_CATEGORIES.find((c) => c.key === previewCat);

  const fid = (suffix: string) => `${idPrefix}-${suffix}`;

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

  const enabledVanillaCount = countEnabledVanillaAdvancements(project);
  const totalCustomNodes = project.customTabs.reduce((acc, t) => acc + t.nodes.length, 0);
  const totalExternalNodes = project.externalPacks.reduce((acc, p) => acc + p.entries.length, 0);

  const packFormatSpec =
    profile.packFormatMode === 'legacy'
      ? `pack_format ${profile.dataPackFormat[0]}`
      : `min/max [${profile.dataPackFormat.join(', ')}]`;
  const packFormatSub =
    profile.packFormatMode === 'legacy' ? '従来パック形式' : 'major, minor（同一値指定）';

  const catalogCaptionId = fid('vanilla-catalog-caption');

  return (
    <div className="page-scroll">
      <div className="page-container">
        {/* バージョン互換仕様ストリップ（Moment #2） */}
        <section className="spec-strip" aria-label="対象バージョン互換仕様サマリー">
          <div className="spec-cell">
            <span className="spec-label">対象バージョン</span>
            <span className="spec-value mono tabular" title={`MC ${project.pack.targetVersion}`}>
              MC {project.pack.targetVersion}
            </span>
            <span className="spec-meta" title={`Predicate: ${profile.predicateGeneration}`}>
              Predicate: {profile.predicateGeneration}
            </span>
          </div>
          <div className="spec-cell">
            <span className="spec-label">Pack Format</span>
            <span className="spec-value mono tabular" title={packFormatSpec}>
              {packFormatSpec}
            </span>
            <span className="spec-meta" title={packFormatSub}>
              {packFormatSub}
            </span>
          </div>
          <div className="spec-cell">
            <span className="spec-label">通知ゲームルール</span>
            <span className="spec-value mono" title={profile.advancementMessageGamerule}>
              {profile.advancementMessageGamerule}
            </span>
            <span className="spec-meta" title="共有同期時に自動制御">
              共有同期時に自動制御
            </span>
          </div>
          <div className="spec-cell">
            <span className="spec-label">監視バニラ進捗</span>
            <span
              className="spec-value mono tabular"
              title={`${enabledVanillaCount} / ${profile.expectedVanillaAdvancementCount} 件`}
            >
              {enabledVanillaCount} / {profile.expectedVanillaAdvancementCount} 件
            </span>
            <span
              className="spec-meta tabular"
              title={`独自 ${totalCustomNodes} 件・外部 ${totalExternalNodes} 件`}
            >
              独自 {totalCustomNodes} 件・外部 {totalExternalNodes} 件
            </span>
          </div>
        </section>

        <div className="card-grid-2">
          {/* パック基本情報 */}
          <section className="panel">
            <h2>データパック基本情報</h2>
            <div className="field">
              <label htmlFor={fid('pack-name')}>
                パック表示名（改行不可・最大64文字）<span className="required-mark" aria-hidden="true"> *</span>
              </label>
              <input
                id={fid('pack-name')}
                type="text"
                required
                maxLength={64}
                value={project.pack.name}
                onChange={(e) => updatePack({ name: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor={fid('pack-namespace')}>
                名前空間（英小文字・数字・_・-、minecraft 不可）<span className="required-mark" aria-hidden="true"> *</span>
              </label>
              <input
                id={fid('pack-namespace')}
                type="text"
                required
                minLength={2}
                maxLength={32}
                pattern="[a-z0-9_\-]{2,32}"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-describedby={fid('pack-namespace-hint')}
                value={project.pack.namespace}
                onChange={(e) => updatePack({ namespace: e.target.value })}
              />
              <span id={fid('pack-namespace-hint')} className="field-hint">
                OP管理コマンド: <code className="mono">/function {project.pack.namespace}:admin/menu</code>
              </span>
            </div>

            <div className="field">
              <label htmlFor={fid('pack-desc')}>
                pack.mcmeta 説明文（改行不可・最大200文字）<span className="required-mark" aria-hidden="true"> *</span>
              </label>
              <input
                id={fid('pack-desc')}
                type="text"
                required
                maxLength={200}
                value={project.pack.description}
                onChange={(e) => updatePack({ description: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor={fid('target-version')}>対象 Minecraft Java Edition バージョン</label>
              <select
                id={fid('target-version')}
                aria-describedby={fid('target-version-hint')}
                value={project.pack.targetVersion}
                onChange={(e) =>
                  updatePack({ targetVersion: e.target.value as SupportedMinecraftVersion })
                }
              >
                {SUPPORTED_MC_VERSIONS.map((v) => {
                  const p = getVersionProfile(v);
                  return (
                    <option key={v} value={v}>
                      {p.label}（バニラ進捗 {p.expectedVanillaAdvancementCount}件）
                    </option>
                  );
                })}
              </select>
              <span id={fid('target-version-hint')} className="field-hint">
                形式: {packFormatSpec} / 通知ルール: <code className="mono">{profile.advancementMessageGamerule}</code>
              </span>
            </div>
          </section>

          {/* GUI・共有動作設定 */}
          <section className="panel">
            <h2>ゲーム内GUI・進捗共有設定</h2>
            <div className="field">
              <label htmlFor={fid('trigger-name')}>
                /trigger コマンド名（最大16文字）<span className="required-mark" aria-hidden="true"> *</span>
              </label>
              <input
                id={fid('trigger-name')}
                type="text"
                required
                maxLength={16}
                pattern="[a-z0-9_.\-]{1,16}"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-describedby={fid('trigger-name-hint')}
                value={project.settings.triggerName}
                onChange={(e) => updateSettings({ triggerName: e.target.value })}
              />
              <span id={fid('trigger-name-hint')} className="field-hint">
                補助コマンド: <code className="mono">/trigger {project.settings.triggerName} set 1</code>
              </span>
            </div>

            <fieldset className="checkbox-group">
              <legend className="checkbox-group-legend">GUI起動導線と共有動作</legend>
              <div className="checkbox-row">
                <input
                  id={fid('pause-btn')}
                  type="checkbox"
                  checked={project.settings.enablePauseScreenButton}
                  onChange={(e) => updateSettings({ enablePauseScreenButton: e.target.checked })}
                />
                <label htmlFor={fid('pause-btn')}>
                  ポーズ画面（Escキー）に専用ボタンを追加（標準・推奨）
                </label>
              </div>

              <div className="checkbox-row">
                <input
                  id={fid('quick-actions')}
                  type="checkbox"
                  checked={project.settings.enableQuickActionsKey}
                  onChange={(e) => updateSettings({ enableQuickActionsKey: e.target.checked })}
                />
                <label htmlFor={fid('quick-actions')}>
                  Quick Actions キー（Gキー）にも登録する（任意・既定OFF）
                </label>
              </div>

              <div className="checkbox-row">
                <input
                  id={fid('sync-players')}
                  type="checkbox"
                  checked={project.settings.syncToPlayers}
                  onChange={(e) => updateSettings({ syncToPlayers: e.target.checked })}
                />
                <label htmlFor={fid('sync-players')}>
                  Lキー進捗をサーバー全員へ自動付与する（ゲーム内OP画面で切替可）
                </label>
              </div>

              <div className="checkbox-row">
                <input
                  id={fid('notify-first')}
                  type="checkbox"
                  checked={project.settings.notifyFirstClear}
                  onChange={(e) => updateSettings({ notifyFirstClear: e.target.checked })}
                />
                <label htmlFor={fid('notify-first')}>
                  サーバー初回達成時に全体チャット通知を行う
                </label>
              </div>
            </fieldset>

            <div className="field-row">
              <div className="field">
                <label htmlFor={fid('gui-lang')}>GUI表示言語</label>
                <select
                  id={fid('gui-lang')}
                  value={project.settings.language}
                  onChange={(e) => updateSettings({ language: e.target.value as GuiLanguage })}
                >
                  <option value="ja_jp">日本語 (ja_jp)</option>
                  <option value="en_us">English (en_us)</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor={fid('page-size')}>1ページ表示件数 (4 - 12)</label>
                <input
                  id={fid('page-size')}
                  type="number"
                  min={4}
                  max={12}
                  inputMode="numeric"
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
              <label htmlFor={fid('poll-batch')}>分散ポーリング 1tick 判定件数 (1 - 32)</label>
              <input
                id={fid('poll-batch')}
                type="number"
                min={1}
                max={32}
                inputMode="numeric"
                aria-describedby={fid('poll-batch-hint')}
                value={project.settings.pollBatchSize}
                onChange={(e) =>
                  updateSettings({
                    pollBatchSize: Math.min(32, Math.max(1, Math.floor(Number(e.target.value) || 8))),
                  })
                }
              />
              <span id={fid('poll-batch-hint')} className="field-hint">
                既定値 8 でバニラ全進捗を約 0.8 秒で1周し、TPS 20 を維持します。
              </span>
            </div>
          </section>
        </div>

        {/* バニラ進捗カテゴリ選択＆プレビュー */}
        <section className="panel">
          <h2>バニラ進捗の監視対象（{project.pack.targetVersion}: 計 {profile.expectedVanillaAdvancementCount}件）</h2>
          <p>
            バニラ進捗JSONを上書きせず非侵襲で検知するため、他データパックと競合しません。チェックを外したカテゴリは監視・GUI表示から除外されます。
          </p>

          <fieldset className="checkbox-chip-fieldset">
            <legend className="checkbox-group-legend">監視するバニラカテゴリ</legend>
            <div className="checkbox-chip-grid">
              {VANILLA_CATEGORIES.map((cat) => {
                const count = getVanillaAdvancementsByCategory(project.pack.targetVersion, cat.key).length;
                const chipId = fid(`cat-${cat.key}`);
                return (
                  <div key={cat.key} className="checkbox-row checkbox-chip">
                    <input
                      id={chipId}
                      type="checkbox"
                      checked={project.settings.vanillaCategories[cat.key]}
                      onChange={(e) => toggleVanillaCat(cat.key, e.target.checked)}
                    />
                    <label htmlFor={chipId} className="tabular">
                      {cat.labelJa}（{count}件）
                    </label>
                  </div>
                );
              })}
            </div>
          </fieldset>

          <div className="catalog-filter-bar" role="group" aria-label="公式バニラ進捗カタログカテゴリ切替">
            <span className="catalog-filter-label">公式バニラ進捗カタログ</span>
            {VANILLA_CATEGORIES.map((cat) => (
              <button
                key={cat.key}
                type="button"
                className={`btn btn-sm btn-filter${previewCat === cat.key ? ' is-active' : ''}`}
                aria-current={previewCat === cat.key ? 'true' : undefined}
                onClick={() => setPreviewCat(cat.key)}
              >
                {cat.labelJa}
              </button>
            ))}
          </div>

          <div
            className="table-wrapper table-wrapper-sm"
            tabIndex={0}
            role="region"
            aria-labelledby={catalogCaptionId}
          >
            <table className="data-table">
              <caption id={catalogCaptionId} className="visually-hidden">
                {project.pack.targetVersion} 公式バニラ進捗カタログ（{currentCatMeta?.labelJa ?? previewCat}: {previewList.length}件）
              </caption>
              <thead>
                <tr>
                  <th scope="col">リソースID</th>
                  <th scope="col">アイコン</th>
                  <th scope="col">種別</th>
                  <th scope="col">導入バージョン</th>
                </tr>
              </thead>
              <tbody>
                {previewList.map((item) => (
                  <tr key={item.id}>
                    <td className="mono" data-label="リソースID">{item.id}</td>
                    <td className="mono" data-label="アイコン">{item.icon}</td>
                    <td data-label="種別">{FRAME_LABELS[item.frame]}</td>
                    <td className="mono tabular" data-label="導入バージョン">{item.minVersion}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* プロジェクトファイル操作 */}
        <section className="panel panel-compact">
          <div className="pane-header pane-header-wrap">
            <div>
              <h2>プロジェクトファイル管理</h2>
              <p>編集内容はブラウザへ自動保存されます。バックアップや別環境への移行には JSON を利用してください。</p>
            </div>
            <div className="inline-actions inline-actions-wrap">
              <button type="button" className="btn btn-sm" onClick={onExportJson}>
                <SaveIcon />
                <span>JSON保存</span>
              </button>
              <button type="button" className="btn btn-sm" onClick={onImportJson}>
                <UploadIcon />
                <span>JSON読込</span>
              </button>
              <button type="button" className="btn btn-sm" onClick={onLoadSample}>
                <FileTextIcon />
                <span>サンプル読込</span>
              </button>
              <button type="button" className="btn btn-sm btn-danger" onClick={onResetProject}>
                <RotateCcwIcon />
                <span>新規初期化</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
