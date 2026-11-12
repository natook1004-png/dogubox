#!/usr/bin/env node
// 배포 뒤에 실행하는 IndexNow 제출. 키는 환경 변수 INDEXNOW_KEY 만 읽는다. 저장소의 공개 키는 읽지 않는다.
// 워커는 변수가 없으면 빌드에 들어 있는 공개 키로 계속 보낸다. 이 스크립트는 그때 제출하지 않고 끝난다.
// 상태 파일에는 주소와 lastmod 만 있고 키는 넣지 않는다.
//   INDEXNOW_KEY=... node scripts/indexnow-submit.mjs
//   node scripts/indexnow-submit.mjs --dry-run

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  indexnowKey, indexnowDiff, indexnowPost, parseSitemapXml, INDEXNOW_ENDS,
} from '../src/seo/indexnow.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const dry = process.argv.includes('--dry-run');
const key = indexnowKey({INDEXNOW_KEY: process.env.INDEXNOW_KEY || ''});
const host = 'dogubox.kr';
const origin = 'https://' + host;
const sitemapUrl = process.env.INDEXNOW_SITEMAP_URL || (origin + '/sitemap.xml');
const statePath = process.env.INDEXNOW_STATE || path.join(here, '.indexnow-state.json');

function readState() {
  try { return JSON.parse(fs.readFileSync(statePath, 'utf8')); } catch (e) { return {urls: {}}; }
}

async function loadEntries(url, fetchFn) {
  const r = await fetchFn(url);
  if (!r.ok) throw new Error('sitemap ' + r.status + ' ' + url);
  const xml = await r.text();
  if (/<sitemapindex[\s>]/i.test(xml)) {
    const locs = [...xml.matchAll(/<loc>([\s\S]*?)<\/loc>/gi)].map(m => m[1].replace(/&amp;/g, '&').trim());
    const all = [];
    for (const loc of locs) all.push(...await loadEntries(loc, fetchFn));
    return all;
  }
  return parseSitemapXml(xml);
}

async function main() {
  if (!key) {
    console.log('이 스크립트는 INDEXNOW_KEY 가 없으면 제출하지 않습니다. 워커는 변수가 없어도 빌드의 공개 키로 동작합니다. 키는 저장소에서 읽지 않습니다.');
    return;
  }
  const entries = await loadEntries(sitemapUrl, globalThis.fetch);
  const state = readState();
  const todo = indexnowDiff(entries, state.urls || {});
  console.log('사이트맵 ' + entries.length + '개 · 변경 ' + todo.length + '개');
  if (!todo.length) {
    console.log('보낼 주소가 없습니다.');
    return;
  }
  if (dry) {
    console.log('--dry-run: 제출하지 않습니다. 예) ' + todo.slice(0, 5).join(' '));
    return;
  }
  const lastmods = {};
  for (const e of entries) lastmods[e.url] = e.lastmod || '';
  const urls = Object.assign({}, state.urls || {});
  let sent = 0;
  let naverOk = false;
  for (const [name, endpoint, cap] of INDEXNOW_ENDS) {
    const batch = todo.slice(0, cap);
    const result = await indexnowPost(globalThis.fetch, {
      host, key, urlList: batch, endpoint, limit: cap, keyLocation: origin + '/' + key + '.txt',
    });
    console.log(name + ' · ' + result.status + (result.ok ? ' 접수' : ' 실패') + ' · ' + batch.length + '개' + (result.body ? ' · ' + result.body : '') + (result.error ? ' · ' + result.error : ''));
    if (name === '네이버' && result.ok) {
      naverOk = true;
      for (const u of batch) urls[u] = lastmods[u] || '';
      sent += batch.length;
    }
  }
  if (!naverOk) console.log('네이버가 접수하지 않아 보낸 주소로 기록하지 않습니다.');
  fs.mkdirSync(path.dirname(statePath), {recursive: true});
  fs.writeFileSync(statePath, JSON.stringify({at: new Date().toISOString(), count: sent, urls}, null, 2));
  console.log('기록: ' + statePath + ' · 이번 접수 ' + sent + '개');
}

main().catch(e => {
  console.error(String(e && e.message || e));
  process.exit(1);
});
