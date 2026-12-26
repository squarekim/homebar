/**
 * addKoreanBasics.mjs — 소주·맥주 재료와 그것으로 만드는 비IBA 잔을 더한다 (TODO W1, 2026-12-01).
 *
 * 소주·맥주·레몬·사이다만 가진 초보도 추천이 0잔이 되지 않게 한다(GPT 초보 검토).
 *  - 재료: 소주(희석식), 맥주(라거). 분류는 새 칸 '소주·맥주'.
 *  - 레시피는 한국에서 흔히 마시는 비율로 적는다. 잔은 하이볼(맥주잔이 따로 없다), 바로 붓기(Build).
 *  - 레몬 소주 하이볼의 레몬은 레몬즙으로 적는다 — 생레몬(가니시 재고)을 가지면 레몬즙도 가진 것으로 친다.
 *
 * 원본 seed.ts 는 손으로 고치지 않는다. 이 스크립트로만 변환한다. 여러 번 돌려도 결과가 같다.
 * 사용: node scripts/addKoreanBasics.mjs [--dry]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { isMain } from './isMain.mjs';
import { fileURLToPath } from 'node:url';

const SEED = resolve(dirname(fileURLToPath(import.meta.url)), '../src/data/seed.ts');
const L = (name, raw, optional = 0) => [name, raw, optional, 0];
const CAT = '소주·맥주';
const SODA = '레몬라임 소다(스프라이트/세븐업)';

const INGS = ['소주', '맥주'];
const RECIPES = [
  { n: '소맥', b: '소주', iba: '비IBA', m: 'Build', gl: 'highball', u: '', en: 'Somaek',
    i: [L('맥주', '맥주 200ml'), L('소주', '소주 50ml')],
    note: '소주 1에 맥주 4 비율로, 맥주를 먼저 따르고 소주를 부어요.',
    tl: '맥주의 구수한 맛에 소주의 깔끔한 알코올이 더해져 시원하게 넘어감' },
  { n: '소토닉', b: '소주', iba: '비IBA', m: 'Build', gl: 'highball', u: '', en: 'Soju Tonic',
    i: [L('소주', '소주 50ml'), L('토닉워터', '토닉워터 150ml')],
    note: '얼음 잔에 소주를 붓고 토닉워터로 채워요.',
    tl: '쌉쌀한 토닉과 은은한 단맛이 소주의 알코올 맛을 가볍게 덮음' },
  { n: '레몬 소주 하이볼', b: '소주', iba: '비IBA', m: 'Build', gl: 'highball', u: '', en: 'Lemon Soju Highball',
    i: [L('소주', '소주 50ml'), L(SODA, `${SODA} 150ml`), L('레몬즙', '레몬즙 10ml')],
    g: '레몬 슬라이스',
    note: '얼음 잔에 소주와 레몬즙을 넣고 사이다로 채워요.',
    tl: '상큼한 레몬과 달콤한 사이다가 소주를 가볍게 감쌈' },
  { n: '섄디', b: '맥주', iba: '비IBA', m: 'Build', gl: 'highball', u: '', en: 'Shandy',
    i: [L('맥주', '맥주 150ml'), L(SODA, `${SODA} 150ml`)],
    note: '맥주와 사이다를 1:1로 섞어 가볍게 마셔요.',
    tl: '맥주의 쌉쌀함이 레몬 향 단맛에 묻혀 가볍고 상큼함' },
];

export function addKoreanBasics({ dry = false } = {}) {
  const text = readFileSync(SEED, 'utf8');
  const marker = 'export const SEED: RawData = ';
  const start = text.indexOf(marker) + marker.length;
  const head = text.slice(0, start);
  const tail = text.slice(start).match(/(\s*as\s+RawData\s*;?\s*)$/)?.[1] ?? ' as RawData;\n';
  const data = JSON.parse(text.slice(start).replace(/\s*as\s+RawData\s*;?\s*$/, ''));
  const before = JSON.stringify(data);

  if (!data.cats.includes(CAT)) data.cats.splice(data.cats.indexOf('베르무트·와인') + 1, 0, CAT);
  for (const n of INGS) if (!data.ings.some((x) => x.n === n)) data.ings.push({ n, c: CAT, q: 0, own: 0 });
  const names = new Set(data.ings.map((x) => x.n));
  for (const r of RECIPES) {
    for (const [n] of r.i) if (!names.has(n)) throw new Error(`재료 마스터에 없는 재료: ${n}`);
    const at = data.recipes.findIndex((x) => x.n === r.n);
    if (at >= 0) data.recipes[at] = r; else data.recipes.push(r);
  }
  const count = new Map();
  for (const r of data.recipes) for (const n of new Set(r.i.map(([x]) => x))) count.set(n, (count.get(n) ?? 0) + 1);
  for (const ing of data.ings) ing.q = count.get(ing.n) ?? 0;

  const changed = JSON.stringify(data) !== before;
  if (!dry && changed) writeFileSync(SEED, `${head}${JSON.stringify(data)}${tail}`);
  return { changed };
}

if (isMain(import.meta.url)) {
  console.log(addKoreanBasics({ dry: process.argv.includes('--dry') }).changed ? '바뀜' : '그대로');
}
