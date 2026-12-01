/** 잔 수와 단위에 맞춘 용량 표기. ml 로 환산되지 않는 재료(dash·적당량)는 null — 원문을 그대로 쓴다. */
export type AmountUnit = 'ml' | 'oz';

/** 내 비율 — 칵테일별로 재료 순번 → 1잔 기준 ml 가감. localStorage 에 두고 백업 파일에도 넣는다. */
type MyRatio = Record<string, number>;
const RATIO_KEY = 'homebar.myRatio';
export function readAll(): Record<string, MyRatio> {
  try { return JSON.parse(localStorage.getItem(RATIO_KEY) || '{}'); } catch { return {}; }
}
export function writeAll(all: Record<string, MyRatio>): void {
  try { localStorage.setItem(RATIO_KEY, JSON.stringify(all)); } catch { /* 저장소가 막힌 브라우저 */ }
}
export function myRatio(cocktailId: string): MyRatio { return readAll()[cocktailId] ?? {}; }
export function saveMyRatio(cocktailId: string, r: MyRatio): void {
  const all = readAll();
  if (Object.values(r).some((v) => v !== 0)) all[cocktailId] = r; else delete all[cocktailId];
  writeAll(all);
}

export function scaledAmount(amountMl: number | null, servings: number, unit: AmountUnit): string | null {
  if (amountMl == null) return null;
  const ml = amountMl * servings;
  if (unit === 'oz') return `${+(Math.round((ml / 30) * 4) / 4).toFixed(2)} oz`; // 1 oz = 30ml, 1/4 단위
  return `${+ml.toFixed(1)}ml`;
}

/** 대시·방울·티스푼·바스푼처럼 바에서 개수로 재는 단위 — ml 로 바꾸면 '0.9ml', '0 oz' 처럼 읽기 어렵다 */
const COUNT_UNITS = new Set(['dash', 'dashes', '방울', 'drop', 'drops', 'tsp', '티스푼', '바스푼', 'tbsp']);

/** 개수 단위면 잔 수만큼 곱한 개수 표기('2dash' → 2잔 '4dash'), 아니면 null */
export function countAmount(amount: number | null, unit: string | null, servings: number): string | null {
  if (amount == null || !unit || !COUNT_UNITS.has(unit)) return null;
  return `${+(amount * servings).toFixed(2)}${unit}`;
}
