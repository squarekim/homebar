/**
 * fixAuditRecipes.mjs — 2026-12-02 GPT·Gemini 점검에서 확인된 레시피 데이터 오류를 고친다.
 *
 *  1. 미모사 재료: 샴페인 → 프로세코. IBA 원문 "75 ml Prosecco"
 *     (https://iba-world.com/iba-cocktail/mimosa/, 2026-12-02 확인). 붓는 순서(주스 먼저)는 목록 순서 그대로다.
 *  2. 기주 '리큐르' → '와인': 미모사·벨리니·샴페인 칵테일. 셋 다 리큐르가 하나도 들어가지 않고
 *     잔의 대부분이 스파클링 와인이다. 키르(카시스)·스프리츠(아페롤)는 리큐르가 맛을 정하므로 그대로 둔다.
 *     같은 이유로 리큐르가 없는데 기주가 '리큐르'인 잔: 아이리시 커피 → 위스키, 칸찬차라 → 럼,
 *     스파이시 피프티 → 보드카(엘더플라워 코디얼은 무알코올 시럽이다). 로즈는 체리 리큐르(상궤 모를라코)가 있어 그대로 둔다.
 *  3. 미도리 스플래시 맛 한 줄: 재료에 탄산이 없는데 "가벼운 탄산"이라고 적혀 있었다.
 *     재료(미도리·코코넛 럼·파인애플·크랜베리 주스)에서 읽히는 맛만 남긴다.
 *
 * 원본 seed.ts 는 손으로 고치지 않는다. 이 스크립트로만 변환한다. 여러 번 돌려도 결과가 같다.
 * 사용: node scripts/fixAuditRecipes.mjs [--dry]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SEED = resolve(dirname(fileURLToPath(import.meta.url)), '../src/data/seed.ts');
const WINE_BASE = ['미모사', '벨리니', '샴페인 칵테일'];
const SPIRIT_BASE = { '아이리시 커피': '위스키', '칸찬차라': '럼', '스파이시 피프티': '보드카' };
const MIDORI_SPLASH_TL = '멜론과 코코넛의 단맛을 파인애플과 크랜베리 과즙이 새콤하게 받쳐 줌';

export function fixAuditRecipes({ dry = false } = {}) {
  const text = readFileSync(SEED, 'utf8');
  const marker = 'export const SEED: RawData = ';
  const start = text.indexOf(marker) + marker.length;
  const head = text.slice(0, start);
  const tail = text.slice(start).match(/(\s*as\s+RawData\s*;?\s*)$/)?.[1] ?? ' as RawData;\n';
  const data = JSON.parse(text.slice(start).replace(/\s*as\s+RawData\s*;?\s*$/, ''));
  const before = JSON.stringify(data);
  const recipe = (n) => {
    const r = data.recipes.find((x) => x.n === n);
    if (!r) throw new Error(`레시피 없음: ${n}`);
    return r;
  };

  const mimosa = recipe('미모사');
  mimosa.i = mimosa.i.map((row) => (row[0] === '샴페인' ? ['프로세코', row[1].replace('샴페인', '프로세코'), row[2], row[3]] : row));
  for (const n of WINE_BASE) recipe(n).b = '와인';
  for (const [n, b] of Object.entries(SPIRIT_BASE)) recipe(n).b = b;
  recipe('미도리 스플래시').tl = MIDORI_SPLASH_TL;

  const count = new Map();
  for (const r of data.recipes) for (const n of new Set(r.i.map(([x]) => x))) count.set(n, (count.get(n) ?? 0) + 1);
  for (const ing of data.ings) ing.q = count.get(ing.n) ?? 0;

  const changed = JSON.stringify(data) !== before;
  if (!dry && changed) writeFileSync(SEED, `${head}${JSON.stringify(data)}${tail}`);
  return { changed };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(fixAuditRecipes({ dry: process.argv.includes('--dry') }).changed ? '바뀜' : '그대로');
}
