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
  required?: boolean;
}

export function ResourcePicker({
  label,
  value,
  onChange,
  presets,
  placeholder,
  hint,
  required = false,
}: ResourcePickerProps) {
  const inputId = useId();
  const listId = useId();
  const hintId = useId();
  const matchedPreset = presets.find((p) => p.id === value);

  return (
    <div className="field">
      <label htmlFor={inputId}>
        {label}
        {matchedPreset ? ` (${matchedPreset.label})` : ''}
        {required ? <span className="required-mark" aria-hidden="true"> *</span> : null}
      </label>
      <input
        id={inputId}
        type="text"
        list={listId}
        value={value}
        placeholder={placeholder}
        required={required}
        maxLength={128}
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        aria-describedby={hint ? hintId : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      <datalist id={listId}>
        {presets.map((p) => (
          <option key={p.id} value={p.id}>
            {`${p.label} [${p.category}]`}
          </option>
        ))}
      </datalist>
      {hint ? (
        <span id={hintId} className="field-hint">
          {hint}
        </span>
      ) : null}
    </div>
  );
}
