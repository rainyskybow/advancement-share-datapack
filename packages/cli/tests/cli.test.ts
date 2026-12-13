/**
 * @advancement-share/cli および Agent Skills (SKILL.md) 同梱スクリプトの自動テスト。
 * 全サブコマンドの正常系・異常系、実プロセス実行、Agent Skills frontmatter 仕様準拠を検証します。
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { strToU8, unzipSync, zipSync } from 'fflate';
import { generateDatapackFiles, validateProject } from '@advancement-share/core';
import type { AdvancementProject } from '@advancement-share/core';
import { runCli } from '../src/index.js';
import type { CliIo } from '../src/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

function createCaptureIo(): { io: CliIo; stdout: string[]; stderr: string[] } {
  const stdout: string[] = [];
  const stderr: string[] = [];
  return {
    stdout,
    stderr,
    io: {
      stdout: (text) => stdout.push(text),
      stderr: (text) => stderr.push(text),
    },
  };
}

function withTempDir(fn: (dir: string) => void): void {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'adv-share-cli-test-'));
  try {
    fn(tmpDir);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

test('1. init サブコマンドの正常系・上書き保護・--force・未対応バージョン拒否を検証すること', () => {
  withTempDir((tmpDir) => {
    const outPath = path.join(tmpDir, 'proj.json');

    const cap1 = createCaptureIo();
    const code1 = runCli(['init', outPath, '--version', '26.4', '--namespace', 'test_pack'], cap1.io);
    assert.equal(code1, 0);
    assert.equal(fs.existsSync(outPath), true);
    const created = JSON.parse(fs.readFileSync(outPath, 'utf8')) as {
      pack: { namespace: string; targetVersion: string };
    };
    assert.equal(created.pack.namespace, 'test_pack');
    assert.equal(created.pack.targetVersion, '26.4');

    // --force なしでの上書き拒否
    const cap2 = createCaptureIo();
    assert.equal(runCli(['init', outPath], cap2.io), 1);
    assert.ok(cap2.stderr.join('\n').includes('既に存在します'));

    // --force で上書き成功
    const cap3 = createCaptureIo();
    assert.equal(runCli(['init', outPath, '--version', '1.21.11', '--force'], cap3.io), 0);

    // 未対応バージョン拒否
    const cap4 = createCaptureIo();
    assert.equal(runCli(['init', path.join(tmpDir, 'bad.json'), '--version', '1.20.4'], cap4.io), 1);
    assert.ok(cap4.stderr.join('\n').includes('未対応のバージョン'));
  });
});

test('2. validate サブコマンドの正常系・--json出力・異常系を検証すること', () => {
  withTempDir((tmpDir) => {
    const samplePath = path.join(REPO_ROOT, 'examples/sample-project.json');
    const capOk = createCaptureIo();
    assert.equal(runCli(['validate', samplePath, '--json'], capOk.io), 0);
    const parsedOk = JSON.parse(capOk.stdout.join('\n')) as { valid: boolean; errors: unknown[] };
    assert.equal(parsedOk.valid, true);
    assert.equal(parsedOk.errors.length, 0);

    // 不正JSONファイル
    const invalidPath = path.join(tmpDir, 'invalid.json');
    fs.writeFileSync(invalidPath, JSON.stringify({ schemaVersion: '9.9.9' }), 'utf8');
    const capNg = createCaptureIo();
    assert.equal(runCli(['validate', invalidPath], capNg.io), 1);
    assert.ok(capNg.stderr.join('\n').includes('INVALID_SCHEMA_VERSION'));

    // 存在しないファイル
    const capMissing = createCaptureIo();
    assert.equal(runCli(['validate', path.join(tmpDir, 'not-found.json')], capMissing.io), 1);
  });
});

test('3. build サブコマンドの ZIP出力・ディレクトリ出力・不正形式拒否を検証すること', () => {
  withTempDir((tmpDir) => {
    const samplePath = path.join(REPO_ROOT, 'examples/sample-project.json');
    const outZip = path.join(tmpDir, 'out.zip');
    const outDir = path.join(tmpDir, 'out_dir');

    // ZIP ビルド
    const capZip = createCaptureIo();
    assert.equal(runCli(['build', samplePath, '--out', outZip, '--format', 'zip'], capZip.io), 0);
    assert.equal(fs.existsSync(outZip), true);
    const unzipped = unzipSync(new Uint8Array(fs.readFileSync(outZip)));
    assert.ok('pack.mcmeta' in unzipped);
    assert.ok('data/adv_share/dialog/launcher.json' in unzipped);

    // ディレクトリ ビルド
    const capDir = createCaptureIo();
    assert.equal(runCli(['build', samplePath, '--out', outDir, '--format', 'dir'], capDir.io), 0);
    assert.equal(fs.existsSync(path.join(outDir, 'pack.mcmeta')), true);
    assert.equal(fs.existsSync(path.join(outDir, 'data/adv_share/function/load.mcfunction')), true);

    // 未対応フォーマット
    const capBadFmt = createCaptureIo();
    assert.equal(runCli(['build', samplePath, '--format', 'tar'], capBadFmt.io), 1);
  });
});

test('4. import-zip サブコマンドの正常マージおよび不正ZIP拒否を検証すること', () => {
  withTempDir((tmpDir) => {
    const extZipPath = path.join(tmpDir, 'ext.zip');
    const mergedJsonPath = path.join(tmpDir, 'merged.json');
    const builtZipPath = path.join(tmpDir, 'merged-datapack.zip');

    const mockZip = zipSync({
      'data/my_ext/advancement/quest_one.json': strToU8(
        JSON.stringify({
          display: {
            icon: { id: 'minecraft:emerald' },
            title: '外部クエスト1',
            description: 'CLI import-zip テスト',
            frame: 'goal',
          },
          criteria: { c1: { trigger: 'minecraft:impossible' } },
        }),
      ),
    });
    fs.writeFileSync(extZipPath, mockZip);

    // 新規統合JSON出力
    const capImp = createCaptureIo();
    assert.equal(runCli(['import-zip', extZipPath, '--out', mergedJsonPath], capImp.io), 0);
    assert.equal(fs.existsSync(mergedJsonPath), true);

    // 統合結果からそのままビルド可能であること
    const capBuild = createCaptureIo();
    assert.equal(runCli(['build', mergedJsonPath, '--out', builtZipPath], capBuild.io), 0);
    assert.equal(fs.existsSync(builtZipPath), true);

    // パストラバーサルZIPの拒否
    const evilZipPath = path.join(tmpDir, 'evil.zip');
    fs.writeFileSync(evilZipPath, zipSync({ '../evil/data/a/advancement/x.json': strToU8('{}') }));
    const capEvil = createCaptureIo();
    assert.equal(runCli(['import-zip', evilZipPath], capEvil.io), 1);
    assert.ok(capEvil.stderr.join('\n').includes('ZIP_PATH_TRAVERSAL'));
  });
});

test('5. versions / help / 未定義コマンドの動作を検証すること', () => {
  const capVer = createCaptureIo();
  assert.equal(runCli(['versions'], capVer.io), 0);
  assert.ok(capVer.stdout.join('\n').includes('26.4'));

  const capHelp = createCaptureIo();
  assert.equal(runCli(['help'], capHelp.io), 0);
  assert.ok(capHelp.stdout.join('\n').includes('adv-share build'));

  const capUnknown = createCaptureIo();
  assert.equal(runCli(['unknown-cmd'], capUnknown.io), 1);
});

test('6. AIスキル同梱スクリプト build-datapack.mjs が実プロセスで検証およびZIPビルドできること', () => {
  withTempDir((tmpDir) => {
    const scriptPath = path.join(REPO_ROOT, 'skills/minecraft-custom-advancement/scripts/build-datapack.mjs');
    const samplePath = path.join(REPO_ROOT, 'examples/sample-project.json');
    const outZip = path.join(tmpDir, 'skill-built.zip');

    const valOut = execFileSync(process.execPath, [scriptPath, 'validate', samplePath], {
      encoding: 'utf8',
    });
    assert.ok(valOut.includes('検証成功'));

    const buildOut = execFileSync(process.execPath, [scriptPath, 'build', samplePath, '--out', outZip], {
      encoding: 'utf8',
    });
    assert.ok(buildOut.includes('データパックZIPを生成しました'));
    assert.equal(fs.existsSync(outZip), true);
  });
});

test('7. SKILL.md が Agent Skills 標準仕様（frontmatter・参照実在・掲載JSON有効性）を満たすこと', () => {
  const skillDir = path.join(REPO_ROOT, 'skills/minecraft-custom-advancement');
  const skillMdPath = path.join(skillDir, 'SKILL.md');
  const content = fs.readFileSync(skillMdPath, 'utf8');

  // YAML frontmatter 抽出
  const fmMatch = /^---\r?\n([\s\S]*?)\r?\n---/.exec(content);
  assert.ok(fmMatch, 'SKILL.md 冒頭に YAML frontmatter が必要です');
  const fm = fmMatch[1]!;

  const nameMatch = /^name:\s*(.+)$/m.exec(fm);
  const descMatch = /^description:\s*(.+)$/m.exec(fm);
  assert.ok(nameMatch, 'frontmatter に name が必要です');
  assert.ok(descMatch, 'frontmatter に description が必要です');

  const skillName = nameMatch[1]!.trim();
  const skillDesc = descMatch[1]!.trim();
  assert.equal(skillName, path.basename(skillDir), 'name は親ディレクトリ名と一致する必要があります');
  assert.match(skillName, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'name は小文字英数字とハイフンのみ許可されます');
  assert.ok(skillName.length <= 64, 'name は64文字以内である必要があります');
  assert.ok(skillDesc.length > 0 && skillDesc.length <= 1024, 'description は1〜1024文字である必要があります');

  // 参照ファイル・スクリプトの実在確認
  for (const rel of [
    'references/schema-reference.md',
    'references/triggers-catalog.md',
    'references/version-notes.md',
    'scripts/build-datapack.mjs',
  ]) {
    assert.equal(fs.existsSync(path.join(skillDir, rel)), true, `スキル参照ファイルが不足: ${rel}`);
  }

  // SKILL.md 内に掲載されている完全JSONコードブロックが validateProject を通過すること
  const jsonBlockMatch = /```json\r?\n([\s\S]*?)\r?\n```/.exec(content);
  assert.ok(jsonBlockMatch, 'SKILL.md にサンプル JSON コードブロックが必要です');
  const sampleFromSkill = JSON.parse(jsonBlockMatch[1]!) as unknown;
  const valResult = validateProject(sampleFromSkill);
  assert.equal(
    valResult.valid,
    true,
    `SKILL.md 内のサンプルJSONがバリデーションに失敗しました: ${JSON.stringify(valResult.errors)}`,
  );
});

test('8. WebチャットAI向け単一完結スキル(minecraft-advancement-chat-ai.md)が自己完結かつサンプルビルド可能であること', () => {
  const standalonePath = path.join(REPO_ROOT, 'skills/minecraft-advancement-chat-ai.md');
  assert.equal(fs.existsSync(standalonePath), true, '単一ファイル完結型スキルが存在する必要があります');
  const content = fs.readFileSync(standalonePath, 'utf8');

  // 他のローカルリファレンスファイルへの相対リンク依存がないこと（単体完結性）
  assert.equal(
    /\]\(\.\/references\/|\]\(\.\/scripts\//.test(content),
    false,
    '単一ファイル完結型スキルに他ファイルへの相対リンクを含めないでください',
  );

  // 末尾セクションの完全な出力サンプルJSONブロックを抽出し、検証・データパック生成まで通ること
  const jsonBlocks = [...content.matchAll(/^```json\r?\n([\s\S]*?)\r?\n^```$/gm)];
  assert.ok(jsonBlocks.length > 0, 'JSONコードブロックが必要です');
  const fullSampleBlock = jsonBlocks[jsonBlocks.length - 1]![1]!;
  const parsed = JSON.parse(fullSampleBlock) as unknown;
  const valResult = validateProject(parsed);
  assert.equal(
    valResult.valid,
    true,
    `単一完結スキルのサンプルJSONがバリデーション失敗: ${JSON.stringify(valResult.errors)}`,
  );

  const generated = generateDatapackFiles(parsed as AdvancementProject);
  assert.equal(generated.stats.customCount, 4, 'サンプルのオリジナル進捗4件が生成されること');
  assert.ok('pack.mcmeta' in generated.files);
});
