/**
 * Minecraft SNBT および .mcfunction 向けの安全な文字列シリアライズ・サニタイズユーティリティ。
 * マクロ展開時の改行破綻（\n 混入）およびコマンドインジェクションを防止します。
 */

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;

/**
 * 文字列から改行および制御文字を除去して単一行化します。
 */
export function sanitizeSingleLine(value: string): string {
  return value.replace(CONTROL_CHARS_RE, ' ').trim();
}

/**
 * SNBT 文字列リテラルの中身として安全にエスケープします（外側のダブルクォートは含めません）。
 * 改行文字や制御文字は空白へ置換し、バックスラッシュとダブルクォートをエスケープします。
 */
export function escapeSnbtContent(value: string): string {
  return sanitizeSingleLine(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

/**
 * SNBT のダブルクォート文字列リテラル（"..."）を生成します。
 */
export function snbtString(value: string): string {
  return `"${escapeSnbtContent(value)}"`;
}

/**
 * テキストコンポーネント（translate または text）の SNBT 表現を生成します。
 */
export function snbtTextComponent(
  kind: 'translate' | 'text',
  value: string,
  extraProps: Record<string, string | boolean> = {},
): string {
  const fields: string[] = [`${kind}:${snbtString(value)}`];
  for (const [k, v] of Object.entries(extraProps)) {
    if (typeof v === 'boolean') {
      fields.push(`${k}:${v ? 'true' : 'false'}`);
    } else {
      fields.push(`${k}:${snbtString(v)}`);
    }
  }
  return `{${fields.join(',')}}`;
}

/**
 * 任意のリソースIDや文字列から、NBTキー・関数名に安全な英小文字スネークケース識別子を生成します。
 */
export function toSafeStorageKey(prefix: string, raw: string): string {
  const body = raw.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  return `${prefix}_${body || 'item'}`;
}
