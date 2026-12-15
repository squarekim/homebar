/**
 * migrate.ts — 최초 실행 시 시드 및 레거시 데이터 이관.
 * - 재고: 레거시 localStorage['homebar.v54.held'](재료명 배열)이 있으면 이관, 없으면 원본 own 플래그.
 * - 대체재: adapters.substitutions 시드.
 * - 취향: 중립 프로필 'me' 1개 생성.
 */
import { db } from './schema';
import { ingredients, ingredientIdOf, substitutions as seedSubs } from '../data/adapters';
import { type InventoryItem, type TasteProfile, FLAVOR_AXES, type FlavorVector } from '../models/types';
import { liquorMasterById } from '../data/liquorMaster';
import { IS_PUBLIC, STARTER_INVENTORY, LEGACY_STARTER_INVENTORY } from '../config';

const STARTER = new Set(STARTER_INVENTORY);
const LEGACY_STARTER = new Set(LEGACY_STARTER_INVENTORY);
/**
 * 처음 설치했을 때의 재고. 공개 배포는 아무것도 가진 것으로 두지 않는다 —
 * 넣지도 않은 술로 "지금 만들 수 있어요"라고 말하면 거짓이 된다. 개인 빌드는 원본 own 플래그를 따른다.
 */
function defaultOwned(ing: { name: string; seedOwned: boolean }): boolean {
  return IS_PUBLIC ? false : ing.seedOwned;
}
/** 사용자가 "예시로 둘러보기"를 직접 골랐을 때만 쓰는 기본 홈바 세트 */
function exampleOwned(ing: { name: string; seedOwned: boolean }): boolean {
  return IS_PUBLIC ? STARTER.has(ing.name) : ing.seedOwned;
}

/** 예시 세트를 켜 둔 상태인지 — 화면이 "예시로 보는 중"이라고 알려 주는 데 쓴다 */
const EXAMPLE_KEY = 'homebar.exampleInventory';
export function isExampleOn(): boolean { try { return localStorage.getItem(EXAMPLE_KEY) === '1'; } catch { return false; } }
export function setExample(on: boolean): void { try { if (on) localStorage.setItem(EXAMPLE_KEY, '1'); else localStorage.removeItem(EXAMPLE_KEY); } catch { /* 저장이 막혀도 계속 */ } }

const SEED_VERSION = 8;
/**
 * 버전마다 새로 생긴 재료 — 이미 시드된 기기에도 재고 줄(미보유)과 그 재료의 대체 관계만 더한다.
 * 사용자가 지운 대체 관계를 되살리지 않도록, 그 버전에 처음 생긴 재료의 것만 넣는다.
 *   3: 한 레시피에만 쓰이던 병의 대체 관계
 *   2: 마이 타이를 IBA 원문대로 고치며 생긴 '오렌지 큐라소'(scripts/fixIbaMaiTai.mjs)
 */
const ADDED_IN: Record<number, string[]> = {
  2: ['오렌지 큐라소'],
  // 7: '기타 리큐르'를 레시피가 쓰는 술로 나눴다(scripts/splitOtherLiqueur.mjs). 소주·맥주는 addKoreanBasics 에서 생겼다
  7: ['엘더플라워 리큐르(생제르맹)', '헤이즐넛 리큐르(프란젤리코)', '패션프루트 리큐르', '올스파이스 드램', '소주', '맥주'],
  // 3: 한 레시피에만 쓰이던 병에 대체 관계를 더했다(이미 있는 재료라 재고 줄은 그대로, 대체 관계만 들어간다)
  // 5: 좁게 적힌 재료를 같은 술의 넓은 이름으로 잇는 대체 관계만 더한다
  5: ['쿠바산 화이트 럼', '100% 아가베 데킬라', '버번 또는 라이'],
  4: ['셰리(아몬티야도)'],
  3: ['그린 크렘 드 멘트', '화이트 크렘 드 멘트', '크렘 드 멘트', '크렘 드 뮈르', '보드카 시트론', '블렌디드 스카치', 'XO 브랜디(코냑 외)'],
};
const LEGACY_KEY = 'homebar.v54.held';

function neutralVector(): FlavorVector {
  return FLAVOR_AXES.reduce((v, a) => { v[a] = 5; return v; }, {} as FlavorVector);
}

function readLegacyHeld(): Set<string> | null {
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    if (!raw) return null;
    const names: string[] = JSON.parse(raw);
    if (!Array.isArray(names)) return null;
    return new Set(names);
  } catch {
    return null;
  }
}

export async function ensureSeeded(): Promise<void> {
  const seeded = await db.meta.get('seedVersion');
  if (seeded && seeded.value === SEED_VERSION) return;

  const legacy = readLegacyHeld();
  const now = Date.now();
  const untouchedElsewhere = (await db.userBottles.count()) === 0 && (await db.drinkLogs.count()) === 0;

  await db.transaction('rw', [db.inventory, db.tasteProfiles, db.substitutions, db.meta, db.userBottles], async () => {
    // 재고 시드 (기존 레코드가 없을 때만)
    const invCount = await db.inventory.count();
    if (invCount === 0) {
      const rows: InventoryItem[] = ingredients.map((ing) => {
        const owned = legacy ? legacy.has(ing.name) : defaultOwned(ing);
        return {
          ingredientId: ing.id,
          ingredientName: ing.name,
          owned,
          remaining: owned ? 100 : 0,
          updatedAt: now,
        };
      });
      await db.inventory.bulkPut(rows);
    }

    // 대체재 시드
    const subCount = await db.substitutions.count();
    if (subCount === 0 && seedSubs.length) {
      await db.substitutions.bulkPut(seedSubs);
    }

    // 취향 프로필 시드
    const tpCount = await db.tasteProfiles.count();
    if (tpCount === 0) {
      const me: TasteProfile = { id: 'me', name: '나', vector: neutralVector(), updatedAt: now, source: 'manual' };
      await db.tasteProfiles.put(me);
    }

    // 이전 버전에서 올라온 기기: 그 뒤로 생긴 재료만 더한다
    const from = typeof seeded?.value === 'number' ? seeded.value : SEED_VERSION;
    for (let v = from + 1; v <= SEED_VERSION; v++) {
      for (const name of ADDED_IN[v] ?? []) {
        const id = ingredientIdOf(name);
        if (!(await db.inventory.get(id))) {
          await db.inventory.put({ ingredientId: id, ingredientName: name, owned: false, remaining: 0, updatedAt: now });
        }
        const subs = seedSubs.filter((x) => x.ingredientId === id);
        for (const sub of subs) if (!(await db.substitutions.get(sub.id))) await db.substitutions.put(sub);
      }
    }

    // 6: 공개 배포가 예전에 미리 켜 두던 기본 홈바 세트를 끈다 — 손대지 않은 기기에서만
    //    (재고가 세트와 똑같고, 넣은 술도 기록도 없을 때). 하나라도 바꿨다면 사용자의 것으로 보고 그대로 둔다.
    if (IS_PUBLIC && typeof seeded?.value === 'number' && seeded.value < 6) {
      const inv = await db.inventory.toArray();
      const owned = inv.filter((r) => r.owned).map((r) => r.ingredientName);
      const untouched = owned.length === LEGACY_STARTER.size && owned.every((n) => LEGACY_STARTER.has(n));
      if (untouched && untouchedElsewhere) {
        await db.inventory.bulkPut(inv.map((r) => ({ ...r, owned: false, remaining: 0, updatedAt: now })));
      }
    }

    // 7: '기타 리큐르' 재고를 나눈 술로 옮긴다
    if (typeof seeded?.value === 'number' && seeded.value < 7) await splitOtherLiqueurStock(now);
    // 8: 소주·라거 병이 재료로 이어지기 전에 넣어 둔 병을 잇는다
    if (typeof seeded?.value === 'number' && seeded.value < 8) await linkUnlinkedBottles(now);

    await db.meta.put({ key: 'seedVersion', value: SEED_VERSION });
    if (legacy) await db.meta.put({ key: 'legacyImported', value: now });
  });
}

const OTHER_LIQUEUR = '기타 리큐르';
/** 기준 DB 병 → 그 병이 채우는 나눈 리큐르 (병을 등록할 때 재고에 켜진 것을 되짚는다) */
const SPLIT_BY_MASTER: Record<string, string> = {
  m_stgermain: '엘더플라워 리큐르(생제르맹)',
  m_frangelico: '헤이즐넛 리큐르(프란젤리코)',
};
/**
 * '기타 리큐르' 한 칸이 리큐르 여섯 자리를 대신하던 재고를 나눈 술로 옮긴다(시드 버전 7).
 * - 생제르맹·프란젤리코 병을 넣어 둔 기기: 그 병의 술을 켠다.
 * - 직접 체크했거나 원본 컬렉션으로 켜진 '기타 리큐르'(병으로 설명되지 않는 것): 엘더플라워로 옮긴다.
 *   그 칸을 쓰던 레시피 여섯 중 셋이 엘더플라워이고, 원본 컬렉션의 그 병도 생제르맹이다.
 * - 예거마이스터·리몬첼로처럼 칵테일에 안 쓰는 병 때문에 켜진 것이면 아무것도 켜지 않는다.
 * 병에 적어 둔 표준 재료도 새 이름으로 바꾸고, 옛 재고 줄은 지운다.
 */
async function splitOtherLiqueurStock(now: number): Promise<void> {
  const oldId = ingredientIdOf(OTHER_LIQUEUR);
  const old = await db.inventory.get(oldId);
  const bottles = await db.userBottles.toArray();
  const turnOn = new Set<string>();
  let fromOtherBottle = false;
  for (const b of bottles) {
    const to = b.masterId ? SPLIT_BY_MASTER[b.masterId] : undefined;
    if (to) {
      turnOn.add(to);
      await db.userBottles.put({ ...b, ingredientId: ingredientIdOf(to), ingredientName: to });
    } else if (b.ingredientName === OTHER_LIQUEUR) {
      fromOtherBottle = true;
      await db.userBottles.put({ ...b, ingredientId: undefined, ingredientName: undefined });
    }
  }
  if (old?.owned && turnOn.size === 0 && !fromOtherBottle) turnOn.add('엘더플라워 리큐르(생제르맹)');
  for (const name of turnOn) {
    await db.inventory.put({ ingredientId: ingredientIdOf(name), ingredientName: name, owned: true, remaining: old?.remaining || 100, updatedAt: now });
  }
  if (old) await db.inventory.delete(oldId);
}

/** 재료 없이 저장된 병이 지금 기준 DB에서 잇는 재료 — 희석식 소주·라거처럼 나중에 재료가 생긴 병 */
export function relinkTarget(b: { masterId?: string | undefined; ingredientName?: string | undefined }): string | undefined {
  if (b.ingredientName || !b.masterId) return undefined;
  const name = liquorMasterById.get(b.masterId)?.ingredientName;
  return name && ingredients.some((i) => i.name === name) ? name : undefined;
}

/** 재료가 생기기 전에 넣은 병(카스·참이슬 등)을 그 재료로 잇고 재고를 켠다(시드 버전 8) */
async function linkUnlinkedBottles(now: number): Promise<void> {
  for (const b of await db.userBottles.toArray()) {
    const to = relinkTarget(b);
    if (!to) continue;
    await db.userBottles.put({ ...b, ingredientId: ingredientIdOf(to), ingredientName: to });
    await db.inventory.put({ ingredientId: ingredientIdOf(to), ingredientName: to, owned: true, remaining: 100, updatedAt: now });
  }
}

/** 예시 재고 켜기 — 공개 배포는 기본 홈바 세트, 개인 빌드는 원본 컬렉션 */
export async function resetInventoryToSeed(): Promise<void> {
  const now = Date.now();
  // 예시를 켜기 전 재고를 남겨 둔다 — 끌 때 되돌린다(이미 예시 중이면 처음 것을 지킨다)
  const prev = (await db.meta.get('preExample'))?.value as { rows: InventoryItem[] } | undefined;
  await db.meta.put({ key: 'preExample', value: { at: now, rows: prev?.rows ?? await db.inventory.toArray() } });
  const rows: InventoryItem[] = ingredients.map((ing) => {
    const owned = exampleOwned(ing);
    return { ingredientId: ing.id, ingredientName: ing.name, owned, remaining: owned ? 100 : 0, updatedAt: now };
  });
  await db.inventory.bulkPut(rows);
  if (IS_PUBLIC) setExample(true);
}

/** 예시 재고 끄기 — 예시 세트에 든 재료만 끈다. 그 사이 사용자가 따로 켠 재료는 남긴다 */
export async function turnOffExample(): Promise<void> {
  const now = Date.now();
  const saved = (await db.meta.get('preExample'))?.value as { at: number; rows: InventoryItem[] } | undefined;
  const cur = await db.inventory.toArray();
  if (saved) {
    // 예시를 켠 뒤 손대지 않은 재료만 켜기 전 상태로 되돌린다. 그 사이 직접 바꾼 재료는 그대로 둔다
    const before = new Map(saved.rows.map((r) => [r.ingredientId, r]));
    const back = cur.filter((r) => r.updatedAt <= saved.at).map((r) => before.get(r.ingredientId) ?? { ...r, owned: false, remaining: 0 });
    await db.inventory.bulkPut(back.map((r) => ({ ...r, updatedAt: now })));
    await db.meta.delete('preExample');
  } else {
    // 켜기 전 재고가 없는 예전 기기 — 예시 세트에 든 재료 중 예시 뒤로 손대지 않은 것만 끈다
    const rows = cur.filter((r) => r.owned && (STARTER.has(r.ingredientName) || LEGACY_STARTER.has(r.ingredientName)));
    await db.inventory.bulkPut(rows.map((r) => ({ ...r, owned: false, remaining: 0, updatedAt: now })));
  }
  setExample(false);
}
/** 예시 표시만 내린다 — 재고는 그대로 두고 사용자가 직접 고쳐 쓰기로 했을 때 */
export function keepExampleAsMine(): void { setExample(false); void db.meta.delete('preExample'); }

/** ingredientId 매핑 재노출(마이그레이션 유틸) */
export { ingredientIdOf };
