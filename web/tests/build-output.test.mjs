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
  assert.ok(deployYml.includes('actions/configure-pages@v6'));
  assert.ok(deployYml.includes('actions/upload-pages-artifact@v5'));
  assert.ok(deployYml.includes('actions/deploy-pages@v5'));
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

test('5. Modern Web Guidance 準拠（color-scheme・structuredClone・A11y・ネイティブdialog・フォールバック）が維持されていること', () => {
  const indexHtml = fs.readFileSync(path.join(WEB_DIR, 'index.html'), 'utf8');
  assert.ok(
    indexHtml.includes('<meta name="color-scheme" content="dark"'),
    'web/index.html に <meta name="color-scheme" content="dark"> が必要です',
  );
  assert.ok(
    indexHtml.includes('<meta name="referrer" content="strict-origin-when-cross-origin"'),
    'web/index.html に referrer ポリシー設定が必要です',
  );

  const cssRaw = fs.readFileSync(path.join(WEB_DIR, 'src/styles/app.css'), 'utf8');
  const css = cssRaw.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(css.includes('color-scheme: dark;'), 'app.css の :root に color-scheme: dark が必要です');
  assert.ok(css.includes(':focus-visible'), 'app.css に :focus-visible フォーカスリング定義が必要です');

  const focusRules = [...css.matchAll(/:focus-visible[^{]*\{([^}]*)\}/g)].map((m) => m[1] ?? '');
  assert.ok(
    focusRules.some((rule) => /outline:\s*3px solid var\(--focus-ring\)/.test(rule)),
    '通常モードの :focus-visible に var(--focus-ring) を使った 3px の outline 定義が必要です',
  );
  assert.ok(
    focusRules.every((rule) => !/outline:\s*none/.test(rule)),
    ':focus-visible の outline を none で上書きしてはいけません',
  );

  assert.ok(css.includes('@media (forced-colors: active)'), 'app.css に Forced Colors Mode 対応が必要です');
  assert.ok(
    css.includes('@media (prefers-reduced-motion: no-preference)'),
    'app.css に prefers-reduced-motion 配慮が必要です',
  );
  assert.ok(
    css.includes('@supports not (scrollbar-color: auto)'),
    'app.css に scrollbar-color 非対応ブラウザ向けフォールバックが必要です',
  );
  assert.ok(css.includes('overscroll-behavior: contain;'), 'app.css にモーダル背面スクロール防止が必要です');
  assert.ok(css.includes('100dvh'), 'app.css に動的ビューポート単位 (100dvh) が必要です');
  assert.ok(css.includes('@container (width < 560px)'), 'app.css にコンテナクエリによるテーブル適応が必要です');
  assert.equal(
    /\.data-table[^{]*\bthead\b[^{]*\{[^}]*(?:display\s*:\s*none|visibility\s*:\s*hidden)/.test(css),
    false,
    '狭幅テーブルで thead を display: none や visibility: hidden にして支援技術から除外してはいけません',
  );

  const nodeInspectorTsx = fs
    .readFileSync(path.join(WEB_DIR, 'src/components/NodeInspector.tsx'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
  const inputChunks = nodeInspectorTsx.split(/<input\b/).slice(1);
  for (const fieldKey of ['tab-title', 'tab-desc', 'node-title', 'node-desc']) {
    const fieldChunk = inputChunks
      .map((chunk) => chunk.split('</div>')[0] ?? '')
      .find((chunk) => chunk.includes(`id={fid('${fieldKey}')}`));
    assert.ok(fieldChunk, `NodeInspector.tsx に ${fieldKey} の input が見つかりません`);
    assert.ok(
      /\bmaxLength=\{160\}/.test(fieldChunk),
      `NodeInspector.tsx の ${fieldKey} 入力欄は validator.ts に合わせ maxLength={160} である必要があります`,
    );
  }

  const srcFiles = walkFiles(path.join(WEB_DIR, 'src'));
  for (const file of srcFiles) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(
      content.includes('JSON.parse(JSON.stringify('),
      false,
      `${path.relative(REPO_ROOT, file)}: JSON.parse(JSON.stringify(...)) ではなく structuredClone() を使用してください`,
    );
  }

  const confirmDialogTsx = fs.readFileSync(path.join(WEB_DIR, 'src/components/ConfirmDialog.tsx'), 'utf8');
  assert.ok(confirmDialogTsx.includes('<dialog'), 'ConfirmDialog.tsx はネイティブ <dialog> を使用する必要があります');
  assert.ok(confirmDialogTsx.includes('showModal()'), 'ConfirmDialog.tsx は showModal() でモーダル表示する必要があります');
  assert.ok(
    confirmDialogTsx.includes("'closedBy' in HTMLDialogElement.prototype"),
    'ConfirmDialog.tsx は closedby 未対応ブラウザ向けフォールバックを備える必要があります',
  );
});

test('6. unslop ワークスペーススキル配置と日本語ワークベンチデザイン規約が維持されていること', () => {
  const emojiRe = /\p{Extended_Pictographic}/u;
  const skillDir = path.join(REPO_ROOT, '.agents/skills/unslop');
  const skillMdPath = path.join(skillDir, 'SKILL.md');
  const licensePath = path.join(skillDir, 'LICENSE');
  assert.equal(fs.existsSync(skillMdPath), true, '.agents/skills/unslop/SKILL.md が必要です');
  assert.equal(fs.existsSync(licensePath), true, '.agents/skills/unslop/LICENSE (CC BY 4.0) が必要です');

  const skillMd = fs.readFileSync(skillMdPath, 'utf8').replace(/\r\n/g, '\n');
  const frontmatter = /^---\n([\s\S]*?)\n---/.exec(skillMd)?.[1] ?? '';
  assert.match(frontmatter, /^name:\s*unslop$/m, 'SKILL.md の frontmatter に name: unslop が必要です');
  assert.match(frontmatter, /^license:\s*CC-BY-4\.0$/m, 'SKILL.md の frontmatter に license: CC-BY-4.0 が必要です');
  assert.ok(frontmatter.includes('author: Damir Sokolovsky'), 'SKILL.md の frontmatter に原作者名が必要です');
  assert.ok(
    frontmatter.includes('source: https://github.com/heydamir/unslop'),
    'SKILL.md の frontmatter に元リポジトリ URL が必要です',
  );
  assert.ok(
    skillMd.includes('https://creativecommons.org/licenses/by/4.0/'),
    'SKILL.md に CC BY 4.0 正規ライセンス URI へのリンクが必要です',
  );
  assert.equal(emojiRe.test(skillMd), false, 'SKILL.md に絵文字が含まれています');

  const license = fs.readFileSync(licensePath, 'utf8');
  assert.ok(
    license.includes('Attribution 4.0 International'),
    '.agents/skills/unslop/LICENSE は CC BY 4.0 本文である必要があります',
  );

  for (const ref of ['cjk.md', 'effects.md', 'refs.md', 'signs.md', 'tokens.md', 'visuals.md']) {
    const refPath = path.join(skillDir, 'references', ref);
    assert.equal(fs.existsSync(refPath), true, `references/${ref} が存在する必要があります`);
    const refMd = fs.readFileSync(refPath, 'utf8');
    assert.ok(
      refMd.includes('Damir Sokolovsky') && refMd.includes('https://creativecommons.org/licenses/by/4.0/'),
      `references/${ref} に原作者クレジットと CC BY 4.0 URI リンクが必要です`,
    );
    assert.equal(emojiRe.test(refMd), false, `references/${ref} に絵文字が含まれています`);
  }

  const indexHtml = fs
    .readFileSync(path.join(WEB_DIR, 'index.html'), 'utf8')
    .replace(/<!--[\s\S]*?-->/g, '');
  assert.match(
    indexHtml,
    /<link[^>]+rel="stylesheet"[^>]+family=JetBrains\+Mono:wght@400;500&family=Noto\+Sans\+JP:wght@400;500;700&display=swap"[^>]+referrerpolicy="no-referrer"/,
    'web/index.html に Noto Sans JP (400/500/700) と JetBrains Mono (400/500) の no-referrer 読込が必要です',
  );

  const css = fs
    .readFileSync(path.join(WEB_DIR, 'src/styles/app.css'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '');

  const rootRules = [...css.matchAll(/#root[^{]*\{([^}]*)\}/g)].map((m) => m[1] ?? '');
  const rootLineBreaks = rootRules
    .flatMap((rule) => [...rule.matchAll(/\bline-break\s*:\s*([^;]+);/g)])
    .map((m) => (m[1] ?? '').trim());
  assert.ok(rootLineBreaks.length > 0, 'app.css の #root ルールに line-break 指定が必要です');
  assert.equal(
    rootLineBreaks[rootLineBreaks.length - 1],
    'strict',
    'app.css の #root ルールの最終的な line-break は strict である必要があります',
  );

  const tabularRules = [...css.matchAll(/\.tabular[^{]*\{([^}]*)\}/g)].map((m) => m[1] ?? '');
  const tabularValues = tabularRules
    .flatMap((rule) => [...rule.matchAll(/\bfont-variant-numeric\s*:\s*([^;]+);/g)])
    .map((m) => (m[1] ?? '').trim());
  assert.ok(tabularValues.length > 0, 'app.css の .tabular に font-variant-numeric 指定が必要です');
  assert.equal(
    tabularValues[tabularValues.length - 1],
    'tabular-nums',
    'app.css の .tabular の最終的な font-variant-numeric は tabular-nums である必要があります',
  );

  const navTabContainerRules = [...css.matchAll(/\.nav-tabs[^{]*\{([^}]*)\}/g)].map((m) => m[1] ?? '');
  assert.ok(
    navTabContainerRules.some((rule) => /\bscroll-padding-inline\s*:/.test(rule)),
    'app.css の .nav-tabs に横スクロール時のフォーカスリング保護用 scroll-padding-inline が必要です',
  );

  const brandRules = [...css.matchAll(/\.brand-mark[^{]*\{([^}]*)\}/g)].map((m) => m[1] ?? '');
  assert.ok(brandRules.length > 0, 'app.css に .brand-mark 定義が必要です');
  assert.ok(
    brandRules.every((rule) => !/(linear|radial|conic)-gradient/.test(rule)),
    '.brand-mark はフラット単色デザインとし、グラデーションを使用しないでください',
  );
});
