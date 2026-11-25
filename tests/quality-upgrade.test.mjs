import assert from 'node:assert/strict';
import { renderTrustBadgeHTML } from '../src/shared/trust-badge.mjs';
import { renderNextToolCTAHTML } from '../src/shared/next-tool-cta.mjs';

const laborBadge = renderTrustBadgeHTML('/labor-contract/');
assert.ok(laborBadge.includes('2026년 최신 법정 기준 반영'), '근로계약서 신뢰 배지 포함');
assert.ok(laborBadge.includes('10,320원'), '2026년 최저임금 시급 포함');
assert.ok(laborBadge.includes('moel.go.kr'), '고용노동부 공식 출처 링크 포함');

const dojangCta = renderNextToolCTAHTML('/dojang/');
assert.ok(dojangCta.includes('/labor-contract/'), '도장 페이지 -> 근로계약서 CTA 링크 포함');
assert.ok(dojangCta.includes('/quotation/'), '도장 페이지 -> 견적서 CTA 링크 포함');
assert.ok(dojangCta.includes('/pdf-sign/'), '도장 페이지 -> PDF 날인 CTA 링크 포함');

assert.equal(renderTrustBadgeHTML('/unknown/'), '');
assert.equal(renderNextToolCTAHTML('/unknown/'), '');

console.log('OK: dogubox quality upgrade tests passed');
