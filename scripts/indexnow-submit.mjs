#!/usr/bin/env node
// 배포 뒤에 실행하는 IndexNow 제출. INDEXNOW_KEY 가 없으면 제출하지 않고 끝난다.
// 상태 파일에는 주소와 lastmod 만 있고 키는 넣지 않는다.
//   INDEXNOW_KEY=... node scripts/indexnow-submit.mjs
//   node scripts/indexnow-submit.mjs --dry-run

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  indexnowKey, indexnowDiff, indexnowBatches, indexnowPost, parseSitemapXml, INDEXNOW_ENDPOINT,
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
    console.log('IndexNow 꺼짐: INDEXNOW_KEY 가 없습니다. 제출하지 않습니다.');
    return;
  }
  const entries = await loadEntries(sitemapUrl, globalThis.fetch);
  const state = readState();
  const todo = indexnowDiff(entries, state.urls || {});
  console.log('사이트맵 ' + entries.length + '개 · 변경 ' + todo.length + '개 · ' + INDEXNOW_ENDPOINT);
  if (!todo.length) {
    console.log('보낼 주소가 없습니다.');
    return;
  }
  if (dry) {
    console.log('--dry-run: 제출하지 않습니다. 예) ' + todo.slice(0, 5).join(' '));
    return;
  }
  const batches = indexnowBatches(todo, 10000);
  const lastmods = {};
  for (const e of entries) lastmods[e.url] = e.lastmod || '';
  const urls = Object.assign({}, state.urls || {});
  let sent = 0;
  for (let i = 0; i < batches.length; i++) {
    const batch = batches[i];
    const result = await indexnowPost(globalThis.fetch, {
      host, key, urlList: batch, keyLocation: origin + '/' + key + '.txt',
    });
    console.log('묶음 ' + (i + 1) + '/' + batches.length + ' · ' + result.status + (result.ok ? ' 접수' : ' 실패') + ' · ' + batch.length + '개' + (result.body ? ' · ' + result.body : '') + (result.error ? ' · ' + result.error : ''));
    if (result.ok) {
      for (const u of batch) urls[u] = lastmods[u] || '';
      sent += batch.length;
    } else if (result.status === 429 || !result.status) {
      console.log('한도가 걸렸거나 연결이 되지 않아 나머지를 다음 실행으로 넘깁니다.');
      break;
    } else {
      console.log('4xx 응답이라 이 묶음은 보낸 것으로 기록하지 않습니다.');
      break;
    }
  }
  fs.mkdirSync(path.dirname(statePath), {recursive: true});
  fs.writeFileSync(statePath, JSON.stringify({at: new Date().toISOString(), count: sent, urls}, null, 2));
  console.log('기록: ' + statePath + ' · 이번 접수 ' + sent + '개');
}

main().catch(e => {
  console.error(String(e && e.message || e));
  process.exit(1);
});
