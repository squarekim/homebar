/**
 * splitOtherLiqueur.mjs — 재료 '기타 리큐르'를 레시피가 실제로 쓰는 리큐르 4종으로 나눈다 (2026-12-02 점검, Gemini T-13).
 *
 * '기타 리큐르' 한 칸이 서로 다른 술 여섯 자리를 대신하고 있었다.
 *   엘더플라워(프렌치 김렛·엘더플라워 사워·생제르맹 하이볼), 프란젤리코(IBA 티키),
 *   패션프루트 리큐르(포른 스타 마티니), 올스파이스 드램(스리 도츠 앤 어 대시)
 * 그래서 엘더플라워 리큐르 한 병만 있어도 포른 스타 마티니가 '만들 수 있음'이 되고,
 * 구매 추천은 "기타 리큐르를 사면 3잔"처럼 무엇을 사라는지 알 수 없는 말을 했다.
 *
 *  - 새 재료(분류 '리큐르'): 엘더플라워 리큐르(생제르맹) · 헤이즐넛 리큐르(프란젤리코) · 패션프루트 리큐르 · 올스파이스 드램
 *  - 레시피 원문 표기 "(원문: …)"는 재료 이름이 그 술을 직접 말하게 되므로 뺀다.
 *  - 보유 표시(own)는 기존 '기타 리큐르'의 값을 엘더플라워에만 옮긴다. 원본 컬렉션의 그 병은 생제르맹이다(bottles: stgermain).
 *  - 엘더플라워 소다(믹서 조합 '생제르맹 + 클럽소다')는 생제르맹이 코디얼로 잘못 이어져 있어서 무알코올 '엘더플라워 코디얼'로
 *    들어가 있었다. 생제르맹 리큐르로 바꾼다. IBA 스파이시 피프티의 코디얼(원문 "Elderflower cordial")은 그대로 둔다.
 *  - 이미 쓰던 기기의 재고는 db/migrate.ts 의 시드 버전 7 단계가 옮긴다.
 *
 * 원본 seed.ts 는 손으로 고치지 않는다. 이 스크립트로만 변환한다. 여러 번 돌려도 결과가 같다.
 * 사용: node scripts/splitOtherLiqueur.mjs [--dry]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { isMain } from './isMain.mjs';
import { fileURLToPath } from 'node:url';

const SEED = resolve(dirname(fileURLToPath(import.meta.url)), '../src/data/seed.ts');
const OLD = '기타 리큐르';
export const ELDER = '엘더플라워 리큐르(생제르맹)';
export const HAZEL = '헤이즐넛 리큐르(프란젤리코)';
export const PASSION = '패션프루트 리큐르';
export const ALLSPICE = '올스파이스 드램';
/** 레시피 → 그 레시피의 '기타 리큐르' 자리에 들어갈 술 */
const BY_RECIPE = {
  '프렌치 김렛': ELDER, '엘더플라워 사워': ELDER, '생제르맹 하이볼': ELDER,
  'IBA 티키': HAZEL, '포른 스타 마티니': PASSION, '스리 도츠 앤 어 대시': ALLSPICE,
};

export function splitOtherLiqueur({ dry = false } = {}) {
  const text = readFileSync(SEED, 'utf8');
  const marker = 'export const SEED: RawData = ';
  const start = text.indexOf(marker) + marker.length;
  const head = text.slice(0, start);
  const tail = text.slice(start).match(/(\s*as\s+RawData\s*;?\s*)$/)?.[1] ?? ' as RawData;\n';
  const data = JSON.parse(text.slice(start).replace(/\s*as\s+RawData\s*;?\s*$/, ''));
  const before = JSON.stringify(data);

  const at = data.ings.findIndex((x) => x.n === OLD);
  if (at >= 0) {
    const own = data.ings[at].own;
    const add = [ELDER, HAZEL, PASSION, ALLSPICE]
      .filter((n) => !data.ings.some((x) => x.n === n))
      .map((n) => ({ n, c: '리큐르', q: 0, own: n === ELDER ? own : 0 }));
    data.ings.splice(at, 1, ...add);
  }

  for (const r of data.recipes) {
    if (!r.i.some(([n]) => n === OLD)) continue;
    const to = BY_RECIPE[r.n];
    if (!to) throw new Error(`'${OLD}'를 쓰는데 어느 술인지 정하지 않은 레시피: ${r.n}`);
    r.i = r.i.map((row) => {
      if (row[0] !== OLD) return row;
      const raw = row[1].replace(OLD, to).replace(/\s*\(원문:[^)]*\)/, '');
      return [to, raw, row[2], row[3]];
    });
  }

  const soda = data.recipes.find((x) => x.n === '엘더플라워 소다');
  if (soda) soda.i = soda.i.map((row) => (row[0] === '엘더플라워 코디얼' ? [ELDER, row[1].replace('엘더플라워 코디얼', ELDER), row[2], row[3]] : row));

  const names = new Set(data.ings.map((x) => x.n));
  for (const r of data.recipes) for (const [n] of r.i) if (!names.has(n)) throw new Error(`재료 마스터에 없는 재료: ${n} (${r.n})`);
  const count = new Map();
  for (const r of data.recipes) for (const n of new Set(r.i.map(([x]) => x))) count.set(n, (count.get(n) ?? 0) + 1);
  for (const ing of data.ings) ing.q = count.get(ing.n) ?? 0;

  const changed = JSON.stringify(data) !== before;
  if (!dry && changed) writeFileSync(SEED, `${head}${JSON.stringify(data)}${tail}`);
  return { changed };
}

if (isMain(import.meta.url)) {
  console.log(splitOtherLiqueur({ dry: process.argv.includes('--dry') }).changed ? '바뀜' : '그대로');
}
