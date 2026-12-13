/**
 * 外部データパック（.zip）から進捗定義を安全に抽出するパーサー。
 * ZIPボム・パストラバーサル・過大ファイル等のセキュリティ対策を標準実装しています。
 */

import { strFromU8, unzipSync } from 'fflate';
import { sanitizeSingleLine, toSafeStorageKey } from '../datapack/snbt.js';
import type {
  AdvancementFrame,
  ExternalAdvancementEntry,
  ExternalPackConfig,
} from '../schema/types.js';

/** セキュリティ制限値の設定型 */
export interface ExternalZipLimits {
  maxCompressedBytes: number;
  maxUncompressedBytes: number;
  maxEntryCount: number;
  maxSingleJsonBytes: number;
  maxEntriesPerPack: number;
}

/** セキュリティ制限の既定上限値 */
export const EXTERNAL_ZIP_LIMITS: Readonly<ExternalZipLimits> = {
  maxCompressedBytes: 20 * 1024 * 1024,
  maxUncompressedBytes: 50 * 1024 * 1024,
  maxEntryCount: 5000,
  maxSingleJsonBytes: 2 * 1024 * 1024,
  maxEntriesPerPack: 500,
};

/** 外部ZIP解析のセキュリティ・構造エラーコード */
export type ExternalZipErrorCode =
  | 'ZIP_TOO_LARGE'
  | 'ZIP_TOO_MANY_ENTRIES'
  | 'ZIP_UNCOMPRESSED_TOO_LARGE'
  | 'ZIP_PATH_TRAVERSAL'
  | 'ZIP_SINGLE_FILE_TOO_LARGE'
  | 'ZIP_PARSE_FAILED';

/** 外部ZIP解析時の構造化エラー */
export class ExternalZipError extends Error {
  readonly code: ExternalZipErrorCode;

  constructor(code: ExternalZipErrorCode, message: string) {
    super(message);
    this.name = 'ExternalZipError';
    this.code = code;
  }
}

/** 外部ZIP解析オプション */
export interface ParseExternalZipOptions {
  /** ZIPファイル名（カテゴリ表示名のフォールバックに使用） */
  fileName?: string;
  /** セキュリティ上限の上書き（テスト用） */
  limits?: Partial<ExternalZipLimits>;
  /** minecraft 名前空間の進捗を含めるか（既定: false、バニラ上書きファイル除外） */
  includeMinecraftNamespace?: boolean;
}

/** 外部ZIP解析結果 */
export interface ParsedExternalPackResult {
  /** 抽出された外部パックカテゴリ一覧（名前空間ごと） */
  packs: ExternalPackConfig[];
  /** 抽出された総進捗数 */
  extractedCount: number;
  /** recipes/ や display なし等で除外したファイル数 */
  skippedCount: number;
  /** JSON 構文エラー・旧形式検知などの警告メッセージ一覧 */
  warnings: string[];
}

const VALID_FRAMES = new Set<AdvancementFrame>(['task', 'goal', 'challenge']);
const ADV_PATH_RE = /^(?:[^/]+\/)?data\/([a-z0-9_.-]+)\/(advancement|advancements)\/([a-z0-9_./-]+)\.json$/;
const RESOURCE_ID_RE = /^[a-z0-9_.-]+:[a-z0-9_./-]+$/;

function isUnsafeZipPath(entryPath: string): boolean {
  if (!entryPath || entryPath.startsWith('/') || entryPath.includes('\\')) return true;
  if (/^[a-zA-Z]:/.test(entryPath)) return true;
  const segments = entryPath.split('/');
  return segments.some((seg) => seg === '..');
}

/**
 * Minecraft Text Component（文字列 / オブジェクト / 配列）から単一行テキストおよび翻訳キーを安全に抽出します。
 */
function extractTextComponent(
  raw: unknown,
  fallback: string,
): { text: string; translateKey?: string } {
  if (typeof raw === 'string') {
    const clean = sanitizeSingleLine(raw);
    return { text: clean || fallback };
  }

  if (Array.isArray(raw)) {
    const parts = raw
      .map((item) => extractTextComponent(item, '').text)
      .filter((s) => s.length > 0);
    const joined = sanitizeSingleLine(parts.join(''));
    return { text: joined || fallback };
  }

  if (typeof raw === 'object' && raw !== null) {
    const obj = raw as Record<string, unknown>;
    const translateKey =
      typeof obj.translate === 'string' && sanitizeSingleLine(obj.translate).length > 0
        ? sanitizeSingleLine(obj.translate)
        : undefined;

    const pieces: string[] = [];
    if (typeof obj.text === 'string') {
      pieces.push(obj.text);
    } else if (typeof obj.fallback === 'string') {
      pieces.push(obj.fallback);
    }
    if (Array.isArray(obj.extra)) {
      for (const ex of obj.extra) {
        const sub = extractTextComponent(ex, '').text;
        if (sub) pieces.push(sub);
      }
    }
    const cleanText = sanitizeSingleLine(pieces.join(''));
    if (translateKey) {
      return {
        text: cleanText || fallback,
        translateKey,
      };
    }
    return { text: cleanText || fallback };
  }

  return { text: fallback };
}

/**
 * 外部データパックの ZIP バイト配列を安全に解析し、監視・GUI表示対象にできる進捗一覧を抽出します。
 */
export function parseExternalDatapackZip(
  zipBytes: Uint8Array,
  options: ParseExternalZipOptions = {},
): ParsedExternalPackResult {
  const limits = { ...EXTERNAL_ZIP_LIMITS, ...options.limits };

  if (zipBytes.byteLength > limits.maxCompressedBytes) {
    throw new ExternalZipError(
      'ZIP_TOO_LARGE',
      `ZIPファイルサイズが上限（${Math.floor(limits.maxCompressedBytes / (1024 * 1024))}MB）を超えています。`,
    );
  }

  let entryCount = 0;
  let totalProjectedBytes = 0;
  let unzipped: Record<string, Uint8Array>;

  try {
    unzipped = unzipSync(zipBytes, {
      filter(file) {
        entryCount += 1;
        if (entryCount > limits.maxEntryCount) {
          throw new ExternalZipError(
            'ZIP_TOO_MANY_ENTRIES',
            `ZIP内のファイル数が上限（${limits.maxEntryCount}件）を超えています。`,
          );
        }
        if (isUnsafeZipPath(file.name)) {
          throw new ExternalZipError(
            'ZIP_PATH_TRAVERSAL',
            `不正なパスを含むZIPエントリを検出しました: ${file.name}`,
          );
        }
        if (file.originalSize > limits.maxSingleJsonBytes && file.name.endsWith('.json')) {
          throw new ExternalZipError(
            'ZIP_SINGLE_FILE_TOO_LARGE',
            `単一JSONファイルサイズが上限を超えています: ${file.name}`,
          );
        }
        totalProjectedBytes += file.originalSize;
        if (totalProjectedBytes > limits.maxUncompressedBytes) {
          throw new ExternalZipError(
            'ZIP_UNCOMPRESSED_TOO_LARGE',
            `展開後の合計サイズが上限（${Math.floor(limits.maxUncompressedBytes / (1024 * 1024))}MB）を超えています（ZIPボム対策により中断）。`,
          );
        }
        // 進捗JSONのみメモリ展開して I/O・メモリ消費を最小化
        return ADV_PATH_RE.test(file.name);
      },
    });
  } catch (err) {
    if (err instanceof ExternalZipError) {
      throw err;
    }
    throw new ExternalZipError(
      'ZIP_PARSE_FAILED',
      `ZIPファイルの展開に失敗しました: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  const warnings: string[] = [];
  let skippedCount = 0;
  let actualUncompressedBytes = 0;
  let warnedLegacyFolder = false;

  const groupedByNamespace = new Map<string, ExternalAdvancementEntry[]>();
  const seenAdvIds = new Set<string>();

  const sortedNames = Object.keys(unzipped).sort();
  for (const entryPath of sortedNames) {
    const rawBytes = unzipped[entryPath];
    if (!rawBytes) continue;

    actualUncompressedBytes += rawBytes.byteLength;
    if (actualUncompressedBytes > limits.maxUncompressedBytes) {
      throw new ExternalZipError(
        'ZIP_UNCOMPRESSED_TOO_LARGE',
        '展開後データの合計サイズが上限を超えました。',
      );
    }
    if (rawBytes.byteLength > limits.maxSingleJsonBytes) {
      throw new ExternalZipError(
        'ZIP_SINGLE_FILE_TOO_LARGE',
        `単一JSONファイルサイズが上限を超えています: ${entryPath}`,
      );
    }

    const match = ADV_PATH_RE.exec(entryPath);
    if (!match) continue;

    const namespace = match[1]!;
    const folderKind = match[2]!;
    const relAdvPath = match[3]!;

    if (folderKind === 'advancements' && !warnedLegacyFolder) {
      warnedLegacyFolder = true;
      warnings.push(
        '旧形式の複数形フォルダ "advancements/" を検出しました。Minecraft 1.21+ 環境では元データパック側の単数形 "advancement/" への更新も確認してください。',
      );
    }

    if (!options.includeMinecraftNamespace && namespace === 'minecraft') {
      skippedCount += 1;
      continue;
    }

    if (relAdvPath.startsWith('recipes/')) {
      skippedCount += 1;
      continue;
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(strFromU8(rawBytes));
    } catch {
      warnings.push(`JSON構文エラーのためスキップしました: ${entryPath}`);
      skippedCount += 1;
      continue;
    }

    if (typeof parsedJson !== 'object' || parsedJson === null || Array.isArray(parsedJson)) {
      skippedCount += 1;
      continue;
    }

    const advObj = parsedJson as Record<string, unknown>;
    if (typeof advObj.display !== 'object' || advObj.display === null || Array.isArray(advObj.display)) {
      // display を持たない内部検知用進捗は自動除外
      skippedCount += 1;
      continue;
    }

    const display = advObj.display as Record<string, unknown>;
    const advId = `${namespace}:${relAdvPath}`;
    if (seenAdvIds.has(advId)) {
      skippedCount += 1;
      continue;
    }
    seenAdvIds.add(advId);

    const iconObj =
      typeof display.icon === 'object' && display.icon !== null
        ? (display.icon as Record<string, unknown>)
        : {};
    const rawIconId =
      typeof iconObj.id === 'string'
        ? iconObj.id
        : typeof iconObj.item === 'string'
          ? iconObj.item
          : 'minecraft:book';
    const icon = RESOURCE_ID_RE.test(rawIconId) ? rawIconId : 'minecraft:book';

    const rawFrame = typeof display.frame === 'string' ? display.frame : 'task';
    const frame: AdvancementFrame = VALID_FRAMES.has(rawFrame as AdvancementFrame)
      ? (rawFrame as AdvancementFrame)
      : 'task';

    const titleInfo = extractTextComponent(display.title, relAdvPath);
    const descInfo = extractTextComponent(display.description, advId);

    const entry: ExternalAdvancementEntry = {
      advancementId: advId,
      title: titleInfo.text.slice(0, 160),
      description: descInfo.text.slice(0, 160),
      icon,
      frame,
    };
    if (titleInfo.translateKey) {
      entry.titleTranslateKey = titleInfo.translateKey.slice(0, 128);
    }
    if (descInfo.translateKey) {
      entry.descriptionTranslateKey = descInfo.translateKey.slice(0, 128);
    }

    const list = groupedByNamespace.get(namespace) ?? [];
    if (list.length >= limits.maxEntriesPerPack) {
      warnings.push(
        `名前空間 "${namespace}" の進捗数が上限（${limits.maxEntriesPerPack}件）を超えたため残りを省略しました。`,
      );
      skippedCount += 1;
      continue;
    }
    list.push(entry);
    groupedByNamespace.set(namespace, list);
  }

  const baseFileName = options.fileName
    ? sanitizeSingleLine(options.fileName.replace(/\.zip$/i, ''))
    : '';

  const packs: ExternalPackConfig[] = [];
  let extractedCount = 0;

  for (const [namespace, entries] of groupedByNamespace.entries()) {
    const id = toSafeStorageKey('ext', namespace).slice(0, 32);
    const displayName =
      groupedByNamespace.size === 1 && baseFileName
        ? baseFileName.slice(0, 160)
        : `外部パック (${namespace})`.slice(0, 160);
    packs.push({
      id,
      name: displayName,
      entries,
    });
    extractedCount += entries.length;
  }

  return {
    packs,
    extractedCount,
    skippedCount,
    warnings,
  };
}
