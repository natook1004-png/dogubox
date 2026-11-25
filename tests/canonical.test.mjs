import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function loadScript(relPath, extraGlobals) {
  const code = fs.readFileSync(new URL('../' + relPath, import.meta.url), 'utf8');
  const ctx = {
    console, URL, URLSearchParams, TextEncoder, TextDecoder, Date, Math, JSON, Set, Map, Array, Object, RegExp, String, Number, Boolean, Promise, Error,
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    crypto: globalThis.crypto,
    ...extraGlobals,
  };
  vm.runInNewContext(code, ctx, { filename: relPath });
  return ctx;
}

const makeShell = (basePath) =>
  `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>@@T@@</title>\n` +
  `<link rel="canonical" href="https://dogubox.kr${basePath}"><meta property="og:url" content="https://dogubox.kr${basePath}">\n` +
  `<meta name="description" content="@@D@@"><meta property="og:image" content="https://dogubox.kr/og.png"><meta property="og:image:height" content="630"></head><body><main>@@B@@</main></body></html>`;

function checkSingleCanonicalAndOgUrl(html, expectedUrl) {
  const canonMatches = [...html.matchAll(/<link\s+rel="canonical"\s+href="([^"]*)"/gi)];
  const ogUrlMatches = [...html.matchAll(/<meta\s+property="og:url"\s+content="([^"]*)"/gi)];
  assert.equal(canonMatches.length, 1, `expected 1 canonical tag, got ${canonMatches.length}`);
  assert.equal(ogUrlMatches.length, 1, `expected 1 og:url tag, got ${ogUrlMatches.length}`);
  assert.equal(canonMatches[0][1], expectedUrl);
  assert.equal(ogUrlMatches[0][1], expectedUrl);
}

test('블로그 bShell은 기존 /blog/ canonical·og:url을 제거하고 자기 주소 1개만 남긴다', () => {
  const ctx = loadScript('src/blog/blog.js', {
    BLOG_SHELL: makeShell('/blog/'),
    BLOG_TOOLS: [],
    BLOG_EXIST: [],
    BLOG_IDXN_KEY: '0123456789abcdef',
    PAGE_HASH: {},
  });
  for (const path of ['/blog/', '/blog/c/pdf/', '/blog/pdf-service-contract-signature-stamp/', '/blog/draft/0123456789abcdef/']) {
    const html = ctx.bShell('https://dogubox.kr', path, '제목', '설명', '<p>본문</p>', path.includes('/draft/'));
    checkSingleCanonicalAndOgUrl(html, 'https://dogubox.kr' + path);
  }
});

test('Q&A qShell은 기존 /qna/ canonical·og:url을 제거하고 자기 주소 1개만 남긴다', () => {
  const ctx = loadScript('src/qna/qna.js', {
    QNA_SHELL: makeShell('/qna/'),
  });
  for (const path of ['/qna/', '/qna/42/', '/qna/?cat=pdf']) {
    const html = ctx.qShell('제목', '설명', '<p>본문</p>', path, '');
    checkSingleCanonicalAndOgUrl(html, 'https://dogubox.kr' + path);
  }
});
