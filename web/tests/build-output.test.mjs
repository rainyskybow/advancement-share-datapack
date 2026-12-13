/**
 * 静的 Web GUI（web/dist）のビルド成果物・GitHub Pages 配信アセット・セキュリティ規約の自動検証テスト。
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WEB_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(WEB_DIR, '..');
const DIST_DIR = path.join(WEB_DIR, 'dist');

function walkFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full));
    } else {
      out.push(full);
    }
  }
  return out;
}

test('1. web/dist/index.html が生成され GitHub Pages ベースパス(/advancement-share-datapack/)が適用されていること', () => {
  const indexPath = path.join(DIST_DIR, 'index.html');
  assert.equal(fs.existsSync(indexPath), true, 'web/dist/index.html が存在する必要があります');
  const html = fs.readFileSync(indexPath, 'utf8');
  assert.ok(
    html.includes('/advancement-share-datapack/assets/'),
    '本番ビルドでは /advancement-share-datapack/assets/ 配下のアセットパスが設定されている必要があります',
  );
});

test('2. GitHub Pages 静的配信アセット（単一AIスキル・SKILL.md・サンプル・JSON Schema）が元ファイルと完全一致すること', () => {
  const expectedPairs = [
    ['skills/minecraft-advancement-chat-ai.md', 'minecraft-advancement-chat-ai.md'],
    ['skills/minecraft-custom-advancement/SKILL.md', 'SKILL.md'],
    ['examples/sample-project.json', 'sample-project.json'],
    ['packages/core/schemas/advancement-project.schema.json', 'advancement-project.schema.json'],
  ];

  for (const [srcRel, destRel] of expectedPairs) {
    const srcContent = fs.readFileSync(path.join(REPO_ROOT, srcRel), 'utf8');
    const distPath = path.join(DIST_DIR, destRel);
    assert.equal(fs.existsSync(distPath), true, `web/dist/${destRel} が出力されていません`);
    const distContent = fs.readFileSync(distPath, 'utf8');
    assert.equal(distContent, srcContent, `web/dist/${destRel} の内容が元ファイル (${srcRel}) と一致しません`);
  }
});

test('3. GitHub Actions ワークフロー（deploy-pages.yml / ci.yml）が正しく構成されていること', () => {
  const deployPath = path.join(REPO_ROOT, '.github/workflows/deploy-pages.yml');
  const ciPath = path.join(REPO_ROOT, '.github/workflows/ci.yml');
  assert.equal(fs.existsSync(deployPath), true);
  assert.equal(fs.existsSync(ciPath), true);

  const deployYml = fs.readFileSync(deployPath, 'utf8');
  assert.ok(deployYml.includes('actions/configure-pages@v5'));
  assert.ok(deployYml.includes('actions/upload-pages-artifact@v3'));
  assert.ok(deployYml.includes('actions/deploy-pages@v4'));
  assert.ok(deployYml.includes('./web/dist'));
});

test('4. web/src に XSS リスク（dangerouslySetInnerHTML）および絵文字が含まれていないこと', () => {
  const emojiRe = /\p{Extended_Pictographic}/u;
  const srcFiles = walkFiles(path.join(WEB_DIR, 'src'));
  assert.ok(srcFiles.length > 0);

  for (const file of srcFiles) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(
      content.includes('dangerouslySetInnerHTML'),
      false,
      `${path.relative(REPO_ROOT, file)}: dangerouslySetInnerHTML はセキュリティ規約により禁止です`,
    );
    assert.equal(
      emojiRe.test(content),
      false,
      `${path.relative(REPO_ROOT, file)}: 絵文字が含まれています（AGENTS.md 規約違反）`,
    );
  }
});
