/**
 * Minecraft リソースID（アイテム・モブ・バイオーム・ディメンション・背景）を
 * 日本語名・英語IDのどちらでも検索選択でき、自由入力にも対応する共通ピッカーコンポーネント。
 */

import { useId } from 'react';
import type { ResourcePreset } from '../data/presets.js';

interface ResourcePickerProps {
  label: string;
  value: string;
  onChange: (nextValue: string) => void;
  presets: readonly ResourcePreset[];
  placeholder?: string;
  hint?: string;
}

export function ResourcePicker({
  label,
  value,
  onChange,
  presets,
  placeholder,
  hint,
}: ResourcePickerProps) {
  const listId = useId();
  const matchedPreset = presets.find((p) => p.id === value);

  return (
    <div className="field">
      <label>
        {label}
        {matchedPreset ? ` (${matchedPreset.label})` : ''}
      </label>
      <input
        type="text"
        list={listId}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      <datalist id={listId}>
        {presets.map((p) => (
          <option key={p.id} value={p.id}>
            {`${p.label} [${p.category}]`}
          </option>
        ))}
      </datalist>
      {hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  );
}
