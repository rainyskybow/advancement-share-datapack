/**
 * advancement-share-datapack CLI コアロジック。
 * プロジェクトJSONの初期化・検証・データパックZIP/ディレクトリビルド・外部ZIP取り込み・対応バージョン一覧表示を提供します。
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_MC_VERSION,
  DatapackGenerationError,
  EXTERNAL_ZIP_LIMITS,
  ExternalZipError,
  SUPPORTED_MC_VERSIONS,
  VERSION_PROFILES,
  createDefaultProject,
  generateDatapackFiles,
  generateDatapackZip,
  isSupportedMinecraftVersion,
  parseExternalDatapackZip,
  validateProject,
} from '@advancement-share/core';
import type { AdvancementProject } from '@advancement-share/core';

/** JSON ファイル読み込み時の最大サイズ上限（10 MB） */
const MAX_JSON_FILE_BYTES = 10 * 1024 * 1024;

/** CLI の標準出力・標準エラー出力インターフェース（テスト差し替え対応） */
export interface CliIo {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

const DEFAULT_IO: CliIo = {
  stdout: (text) => process.stdout.write(`${text}\n`),
  stderr: (text) => process.stderr.write(`${text}\n`),
};

/** 簡易引数パーサーの解析結果 */
interface ParsedArgs {
  positionals: string[];
  flags: Record<string, string | boolean>;
}

/**
 * CLI 引数配列を位置引数とオプションフラグへ分解します。
 */
function parseArgs(args: string[]): ParsedArgs {
  const positionals: string[] = [];
  const flags: Record<string, string | boolean> = {};

  for (let i = 0; i < args.length; i += 1) {
    const token = args[i]!;
    if (token === '--') {
      positionals.push(...args.slice(i + 1));
      break;
    }
    if (token.startsWith('--')) {
      const eqIdx = token.indexOf('=');
      if (eqIdx !== -1) {
        flags[token.slice(2, eqIdx)] = token.slice(eqIdx + 1);
      } else {
        const key = token.slice(2);
        const next = args[i + 1];
        if (next !== undefined && !next.startsWith('-')) {
          flags[key] = next;
          i += 1;
        } else {
          flags[key] = true;
        }
      }
    } else if (token.startsWith('-') && token.length === 2) {
      const shortKey = token.slice(1);
      const next = args[i + 1];
      if (shortKey === 'h' || shortKey === 'f') {
        flags[shortKey] = true;
      } else if (next !== undefined && !next.startsWith('-')) {
        flags[shortKey] = next;
        i += 1;
      } else {
        flags[shortKey] = true;
      }
    } else {
      positionals.push(token);
    }
  }

  return { positionals, flags };
}

function getStringFlag(flags: Record<string, string | boolean>, ...keys: string[]): string | undefined {
  for (const k of keys) {
    const v = flags[k];
    if (typeof v === 'string') return v;
  }
  return undefined;
}

function getBoolFlag(flags: Record<string, string | boolean>, ...keys: string[]): boolean {
  for (const k of keys) {
    if (flags[k] === true) return true;
  }
  return false;
}

/**
 * JSON ファイルをサイズ検証付きで安全に読み込みます。
 */
function readJsonFileSafely(filePath: string): unknown {
  const resolved = path.resolve(filePath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`ファイルが見つかりません: ${filePath}`);
  }
  const stat = fs.statSync(resolved);
  if (!stat.isFile()) {
    throw new Error(`通常ファイルではありません: ${filePath}`);
  }
  if (stat.size > MAX_JSON_FILE_BYTES) {
    throw new Error(`JSONファイルサイズが上限（10MB）を超えています: ${filePath}`);
  }
  const rawText = fs.readFileSync(resolved, 'utf8');
  try {
    return JSON.parse(rawText);
  } catch (err) {
    throw new Error(
      `JSONの構文解析に失敗しました (${filePath}): ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}

/**
 * 出力ファイルパスが意図したベースディレクトリ配下であることを検証して安全に書き出します。
 */
function writeGeneratedDirectory(baseDir: string, files: Record<string, string>): void {
  const resolvedBase = path.resolve(baseDir);
  fs.mkdirSync(resolvedBase, { recursive: true });

  const sortedPaths = Object.keys(files).sort();
  for (const relPath of sortedPaths) {
    const content = files[relPath];
    if (content === undefined) continue;
    const targetPath = path.resolve(resolvedBase, relPath);
    const relativeCheck = path.relative(resolvedBase, targetPath);
    if (relativeCheck.startsWith('..') || path.isAbsolute(relativeCheck)) {
      throw new Error(`出力パスが基準ディレクトリ外を指しています: ${relPath}`);
    }
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, content, 'utf8');
  }
}

/**
 * ヘルプメッセージ文字列を返します。
 */
export function getHelpText(): string {
  return [
    'advancement-share-datapack CLI (adv-share)',
    '',
    '使い方:',
    '  adv-share init [出力JSONパス] [--version <ver>] [--namespace <ns>] [--name <名前>] [--force]',
    '      初期設定済みの共通プロジェクトJSONを生成します。',
    '',
    '  adv-share validate <project.json> [--json]',
    '      プロジェクトJSONを厳密検証し、エラーおよび警告を表示します。',
    '',
    '  adv-share build <project.json> [--out <出力先>] [--format zip|dir]',
    '      データパックを .zip（既定）または展開済みフォルダとしてビルドします。',
    '',
    '  adv-share import-zip <external.zip> [--project <project.json>] [--out <出力JSON>] [--include-minecraft]',
    '      外部データパックZIPから監視対象進捗を抽出し、プロジェクトJSONへ統合します。',
    '',
    '  adv-share versions',
    '      サポート対象の Minecraft Java Edition バージョン一覧と仕様を表示します。',
    '',
    '  adv-share help',
    '      このヘルプを表示します。',
  ].join('\n');
}

function handleInit(args: ParsedArgs, io: CliIo): number {
  const outFile = args.positionals[0] ?? 'advancement-project.json';
  const versionFlag = getStringFlag(args.flags, 'version', 'v') ?? DEFAULT_MC_VERSION;
  const nsFlag = getStringFlag(args.flags, 'namespace', 'n');
  const nameFlag = getStringFlag(args.flags, 'name');
  const force = getBoolFlag(args.flags, 'force', 'f');

  if (!isSupportedMinecraftVersion(versionFlag)) {
    io.stderr(
      `エラー: 未対応のバージョン "${versionFlag}" です。対応バージョン: ${SUPPORTED_MC_VERSIONS.join(', ')}`,
    );
    return 1;
  }

  const resolvedOut = path.resolve(outFile);
  if (fs.existsSync(resolvedOut) && !force) {
    io.stderr(`エラー: 出力先ファイルが既に存在します: ${outFile}（上書きする場合は --force を指定してください）`);
    return 1;
  }

  const project = createDefaultProject(versionFlag);
  if (nsFlag) {
    project.pack.namespace = nsFlag;
  }
  if (nameFlag) {
    project.pack.name = nameFlag;
  }

  const validation = validateProject(project);
  if (!validation.valid) {
    io.stderr('エラー: 指定された初期設定に不備があります。');
    for (const err of validation.errors) {
      io.stderr(`  [${err.code}] ${err.path}: ${err.message}`);
    }
    return 1;
  }

  fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
  fs.writeFileSync(resolvedOut, `${JSON.stringify(project, null, 2)}\n`, 'utf8');
  io.stdout(`プロジェクトJSONを作成しました: ${outFile} (対象バージョン: ${versionFlag})`);
  return 0;
}

function handleValidate(args: ParsedArgs, io: CliIo): number {
  const projectFile = args.positionals[0];
  const jsonOutput = getBoolFlag(args.flags, 'json');

  if (!projectFile) {
    io.stderr('エラー: 検証対象のプロジェクトJSONパスを指定してください。');
    return 1;
  }

  let parsed: unknown;
  try {
    parsed = readJsonFileSafely(projectFile);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (jsonOutput) {
      io.stdout(JSON.stringify({ valid: false, errors: [{ code: 'READ_ERROR', path: '$', message }], warnings: [] }, null, 2));
    } else {
      io.stderr(`エラー: ${message}`);
    }
    return 1;
  }

  const result = validateProject(parsed);
  if (jsonOutput) {
    io.stdout(JSON.stringify(result, null, 2));
    return result.valid ? 0 : 1;
  }

  if (result.valid) {
    io.stdout(`検証成功: ${projectFile} は有効なプロジェクトJSONです。`);
  } else {
    io.stderr(`検証失敗: ${result.errors.length} 件のエラーが見つかりました。`);
    for (const err of result.errors) {
      io.stderr(`  [ERROR][${err.code}] ${err.path}: ${err.message}`);
    }
  }

  for (const warn of result.warnings) {
    io.stdout(`  [WARN][${warn.code}] ${warn.path}: ${warn.message}`);
  }

  return result.valid ? 0 : 1;
}

function handleBuild(args: ParsedArgs, io: CliIo): number {
  const projectFile = args.positionals[0];
  const format = getStringFlag(args.flags, 'format') ?? 'zip';
  const outFlag = getStringFlag(args.flags, 'out', 'o');

  if (!projectFile) {
    io.stderr('エラー: ビルド対象のプロジェクトJSONパスを指定してください。');
    return 1;
  }
  if (format !== 'zip' && format !== 'dir') {
    io.stderr(`エラー: --format には "zip" または "dir" を指定してください（指定値: ${format}）。`);
    return 1;
  }

  let parsed: unknown;
  try {
    parsed = readJsonFileSafely(projectFile);
  } catch (err) {
    io.stderr(`エラー: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  }

  const validation = validateProject(parsed);
  if (!validation.valid) {
    io.stderr(`ビルド中止: ${validation.errors.length} 件のバリデーションエラーがあります。`);
    for (const err of validation.errors) {
      io.stderr(`  [ERROR][${err.code}] ${err.path}: ${err.message}`);
    }
    return 1;
  }

  for (const warn of validation.warnings) {
    io.stdout(`  [WARN][${warn.code}] ${warn.path}: ${warn.message}`);
  }

  const project = parsed as AdvancementProject;
  const defaultBase = `${project.pack.namespace}-${project.pack.targetVersion}`;

  try {
    if (format === 'zip') {
      const outPath = outFlag ?? `${defaultBase}.zip`;
      const { zipBytes, generated } = generateDatapackZip(project);
      const resolvedOut = path.resolve(outPath);
      fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
      fs.writeFileSync(resolvedOut, zipBytes);

      io.stdout(`データパックZIPを生成しました: ${outPath}`);
      io.stdout(
        `  対象バージョン: ${generated.stats.targetVersion} | 名前空間: ${generated.stats.namespace} | 総進捗: ${generated.stats.totalTrackedAdvancements}件 (バニラ:${generated.stats.vanillaCount} / オリジナル:${generated.stats.customCount} / 外部:${generated.stats.externalCount}) | ファイル数: ${generated.stats.fileCount} | ZIPサイズ: ${zipBytes.byteLength} bytes`,
      );
      return 0;
    }

    const outDir = outFlag ?? defaultBase;
    const generated = generateDatapackFiles(project);
    writeGeneratedDirectory(outDir, generated.files);
    io.stdout(`データパックフォルダを生成しました: ${outDir}`);
    io.stdout(
      `  対象バージョン: ${generated.stats.targetVersion} | 名前空間: ${generated.stats.namespace} | 総進捗: ${generated.stats.totalTrackedAdvancements}件 | ファイル数: ${generated.stats.fileCount}`,
    );
    return 0;
  } catch (err) {
    if (err instanceof DatapackGenerationError) {
      io.stderr(`ビルドエラー: ${err.message}`);
      return 1;
    }
    io.stderr(`ビルド中に予期しないエラーが発生しました: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  }
}

function handleImportZip(args: ParsedArgs, io: CliIo): number {
  const zipFile = args.positionals[0];
  const projectFile = getStringFlag(args.flags, 'project', 'p');
  const outFlag = getStringFlag(args.flags, 'out', 'o');
  const includeMinecraft = getBoolFlag(args.flags, 'include-minecraft');

  if (!zipFile) {
    io.stderr('エラー: 解析対象の外部データパック .zip パスを指定してください。');
    return 1;
  }

  const resolvedZip = path.resolve(zipFile);
  if (!fs.existsSync(resolvedZip) || !fs.statSync(resolvedZip).isFile()) {
    io.stderr(`エラー: ZIPファイルが見つかりません: ${zipFile}`);
    return 1;
  }
  const zipStat = fs.statSync(resolvedZip);
  if (zipStat.size > EXTERNAL_ZIP_LIMITS.maxCompressedBytes) {
    io.stderr('エラー: ZIPファイルサイズが上限（20MB）を超えています。');
    return 1;
  }

  let parsedZip;
  try {
    const rawBuffer = fs.readFileSync(resolvedZip);
    parsedZip = parseExternalDatapackZip(new Uint8Array(rawBuffer), {
      fileName: path.basename(resolvedZip),
      includeMinecraftNamespace: includeMinecraft,
    });
  } catch (err) {
    if (err instanceof ExternalZipError) {
      io.stderr(`ZIP解析エラー [${err.code}]: ${err.message}`);
      return 1;
    }
    io.stderr(`ZIP読み込みに失敗しました: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  }

  io.stdout(
    `外部ZIP解析完了: ${parsedZip.packs.length}カテゴリ / ${parsedZip.extractedCount}件の進捗を抽出（スキップ: ${parsedZip.skippedCount}件）`,
  );
  for (const warn of parsedZip.warnings) {
    io.stdout(`  [WARN] ${warn}`);
  }

  if (parsedZip.packs.length === 0) {
    io.stdout('監視対象として抽出できる表示進捗が見つかりませんでした。');
    return 0;
  }

  // 既存プロジェクトまたは新規デフォルトプロジェクトへマージ出力
  if (projectFile || outFlag) {
    let baseProject: AdvancementProject;
    if (projectFile) {
      try {
        const rawProj = readJsonFileSafely(projectFile);
        const val = validateProject(rawProj);
        if (!val.valid) {
          io.stderr('エラー: 指定された既存プロジェクトJSONにバリデーションエラーがあります。');
          for (const e of val.errors) {
            io.stderr(`  [ERROR][${e.code}] ${e.path}: ${e.message}`);
          }
          return 1;
        }
        baseProject = rawProj as AdvancementProject;
      } catch (err) {
        io.stderr(`エラー: ${err instanceof Error ? err.message : String(err)}`);
        return 1;
      }
    } else {
      baseProject = createDefaultProject(DEFAULT_MC_VERSION);
    }

    const existingIds = new Set<string>([
      ...baseProject.customTabs.map((t) => t.id),
      ...baseProject.externalPacks.map((e) => e.id),
    ]);
    const existingAdvIds = new Set<string>(
      baseProject.externalPacks.flatMap((e) => e.entries.map((ent) => ent.advancementId)),
    );

    let mergedCount = 0;
    for (const extPack of parsedZip.packs) {
      const uniqueEntries = extPack.entries.filter((ent) => !existingAdvIds.has(ent.advancementId));
      if (uniqueEntries.length === 0) continue;

      let candidateId = extPack.id;
      let suffix = 2;
      while (existingIds.has(candidateId)) {
        candidateId = `${extPack.id.slice(0, 28)}_${suffix}`;
        suffix += 1;
      }
      existingIds.add(candidateId);
      for (const ent of uniqueEntries) existingAdvIds.add(ent.advancementId);

      baseProject.externalPacks.push({
        id: candidateId,
        name: extPack.name,
        entries: uniqueEntries,
      });
      mergedCount += uniqueEntries.length;
    }

    const targetOut = outFlag ?? projectFile!;
    const resolvedOut = path.resolve(targetOut);
    fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
    fs.writeFileSync(resolvedOut, `${JSON.stringify(baseProject, null, 2)}\n`, 'utf8');
    io.stdout(`プロジェクトJSONへ ${mergedCount} 件の外部進捗を統合しました: ${targetOut}`);
  } else {
    for (const p of parsedZip.packs) {
      io.stdout(`  - カテゴリ "${p.name}" (id: ${p.id}): ${p.entries.length}件`);
    }
  }

  return 0;
}

function handleVersions(io: CliIo): number {
  io.stdout('サポート対象の Minecraft Java Edition バージョン一覧:');
  io.stdout('バージョン  | DataPack形式 | 進捗通知ルール            | バニラ進捗数');
  io.stdout('------------|--------------|---------------------------|-------------');
  for (const ver of SUPPORTED_MC_VERSIONS) {
    const p = VERSION_PROFILES[ver];
    const fmt =
      p.packFormatMode === 'legacy'
        ? `${p.dataPackFormat[0]} (legacy)`
        : `[${p.dataPackFormat[0]}, ${p.dataPackFormat[1]}]`;
    io.stdout(
      `${ver.padEnd(11)} | ${fmt.padEnd(12)} | ${p.advancementMessageGamerule.padEnd(25)} | ${p.expectedVanillaAdvancementCount}件`,
    );
  }
  return 0;
}

/**
 * CLI 引数を受け取り、サブコマンドを実行して終了コード（0: 成功, 1: 失敗）を返します。
 */
export function runCli(argv: string[], io: CliIo = DEFAULT_IO): number {
  if (argv.length === 0 || argv[0] === 'help' || argv[0] === '--help' || argv[0] === '-h') {
    io.stdout(getHelpText());
    return 0;
  }

  const command = argv[0]!;
  const parsed = parseArgs(argv.slice(1));

  if (getBoolFlag(parsed.flags, 'help', 'h')) {
    io.stdout(getHelpText());
    return 0;
  }

  switch (command) {
    case 'init':
      return handleInit(parsed, io);
    case 'validate':
      return handleValidate(parsed, io);
    case 'build':
      return handleBuild(parsed, io);
    case 'import-zip':
      return handleImportZip(parsed, io);
    case 'versions':
      return handleVersions(io);
    default:
      io.stderr(`エラー: 未定義のサブコマンド "${command}" です。`);
      io.stderr('利用可能なコマンドを確認するには "adv-share help" を実行してください。');
      return 1;
  }
}
