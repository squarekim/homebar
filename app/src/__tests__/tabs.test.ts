import { describe, it, expect } from 'vitest';
import { ingredients, whiskies } from '../data/adapters';
import { deriveTasteFromLogs, summarizeLogs, TASTE_MIN_LOGS } from '../services/flavorService';
import { cocktailsForBottle } from '../services/pairingService';
import { type DrinkLog } from '../models/types';

const log = (name: string, rating: number, type: DrinkLog['drinkType'] = 'cocktail', retry = false): DrinkLog => ({
  id: `${name}-${rating}-${Math.round(rating * 7)}`, drinkId: name, drinkType: type, drinkName: name,
  date: '2026-11-01', servingStyle: type === 'cocktail' ? 'cocktail' : 'neat', rating, retryIntent: retry, flavorRatings: { sweet: 5 },
});

describe('취향 화면의 기록 요약', () => {
  it('3잔 미만이면 취향을 말하지 않는다', () => {
    expect(TASTE_MIN_LOGS).toBe(3);
    expect(summarizeLogs([]).enough).toBe(false);
    expect(summarizeLogs([log('네그로니', 4), log('김렛', 3)]).enough).toBe(false);
  });
  it('잔 수·평균·종류·자주 마신 잔·높게 평가한 잔을 센다', () => {
    const s = summarizeLogs([log('네그로니', 5, 'cocktail', true), log('네그로니', 3), log('김렛', 4), log('탈리스커 10년', 2, 'whisky')]);
    expect(s.enough).toBe(true);
    expect(s.count).toBe(4);
    expect(s.avg).toBeCloseTo(3.5);
    expect(s.retry).toBe(1);
    expect(s.kinds).toEqual({ cocktail: 3, whisky: 1, other: 0 });
    expect(s.often).toEqual([{ name: '네그로니', n: 2 }]);
    expect(s.loved).toEqual([{ name: '네그로니', rating: 5 }, { name: '김렛', rating: 4 }]);
  });
});

describe('이 위스키로 만들면 좋아요', () => {
  const held = new Set(ingredients.filter((i) => i.seedOwned).map((i) => i.id));
  it('그 병이 재료로 들어가는 칵테일만 최대 2개 고른다', () => {
    const w = whiskies.find((b) => b.ingredientIds.length > 0)!;
    const pairs = cocktailsForBottle(w, held, new Map());
    expect(pairs.length).toBeGreaterThan(0);
    expect(pairs.length).toBeLessThanOrEqual(2);
    for (const p of pairs) expect(p.cocktail.ingredients.some((i) => w.ingredientIds.includes(i.ingredientId))).toBe(true);
  });
  it('만들 수 있는 잔이 부족한 잔보다 먼저 온다', () => {
    const w = whiskies.find((b) => b.ingredientIds.length > 0)!;
    const all = cocktailsForBottle(w, held, new Map(), 500).map((p) => p.status === 'READY' || p.status === 'SUBSTITUTE');
    expect(all.indexOf(false) === -1 || all.lastIndexOf(true) < all.indexOf(false)).toBe(true);
  });
  it('재료와 이어지지 않은 병은 아무것도 고르지 않는다', () => {
    expect(cocktailsForBottle({ ingredientIds: [] }, held, new Map())).toEqual([]);
  });
});

import { fold, hits } from '../ui/listUtils';
import { substitutions, ingredientIdOf } from '../data/adapters';
import { computeCoverage } from '../services/whiskyDiversityService';

describe('검색어 접기', () => {
  it('표기가 달라도 같은 잔을 찾는다', () => {
    for (const q of ['마가리타', 'margarita', '모히또', 'Old Fashioned', '올드패션드', '올드 패션'])
      expect(['마르가리타', '모히토', '올드 패션드'].some((n) => hits(fold(q), n))).toBe(true);
  });
});

describe('좁게 적힌 재료의 대체', () => {
  it('쿠바산 화이트 럼은 화이트 럼으로 채운다', () => {
    expect(substitutions.some((s) => s.ingredientId === ingredientIdOf('쿠바산 화이트 럼') && s.substituteId === ingredientIdOf('화이트 럼'))).toBe(true);
    expect(substitutions.some((s) => s.ingredientId === ingredientIdOf('화이트 럼') && s.substituteId === ingredientIdOf('쿠바산 화이트 럼'))).toBe(false);
  });
});

describe('분류 표의 타입 칸', () => {
  it('블렌디드와 블렌디드 몰트를 따로 센다', () => {
    const type = computeCoverage(whiskies).find((f) => f.key === 'type')!;
    const n = (v: string) => type.cells.find((c) => c.value === v)!.count;
    expect(n('블렌디드')).toBe(7);
    expect(n('블렌디드 몰트')).toBe(1);
  });
});

import { GUIDE_CHAPTERS } from '../data/beginnerGuide';
describe('입문 안내 카드', () => {
  it('모든 카드에 본문과 출처 주소가 있다', () => {
    for (const ch of GUIDE_CHAPTERS) {
      expect(ch.cards.length).toBeGreaterThan(0);
      for (const c of ch.cards) {
        expect(c.body.join('').length).toBeGreaterThan(10);
        expect(c.sources.length).toBeGreaterThan(0);
        for (const s of c.sources) expect(s.url).toMatch(/^https:\/\//);
      }
    }
  });
  it('오해 카드는 모두 20개다', () => {
    expect(GUIDE_CHAPTERS.flatMap((c) => c.cards).filter((c) => c.myth).length).toBe(20);
  });
});

import { GLOSSARY } from '../data/glossary';
import { CLASS_FILTERS } from '../data/whiskyClass';
describe('용어 풀이', () => {
  it('모두 해요체 문장이고 화살표나 줄임 표기가 없다', () => {
    for (const [k, v] of Object.entries(GLOSSARY)) {
      expect(v, k).toMatch(/요\.$/);
      expect(v, k).not.toMatch(/→|\+|니다/);
    }
  });
  it('위스키 목록의 분류 칩에는 모두 풀이가 있다', () => {
    for (const c of CLASS_FILTERS) expect(GLOSSARY[c], c).toBeTruthy();
  });
  it('지역 풀이는 맛을 정하지 않는다', () => {
    expect(GLOSSARY['아일라']).toContain('피트를 쓰지 않는 증류소도');
    expect(GLOSSARY['블렌디드']).toContain('품질 등급을 뜻하지 않아요');
  });
});

import { methodSteps } from '../data/beginnerGuide';
describe('만드는 방법 순서', () => {
  it('레시피에 쓰이는 방법마다 순서가 있다', () => {
    for (const k of ['build', 'stir', 'shake', 'float', 'layer', 'swizzle']) expect(methodSteps(k).length, k).toBeGreaterThanOrEqual(3);
    expect(methodSteps('nope')).toEqual([]);
  });
});

import { diversePool } from '../services/recommendationService';
import { cocktailWords, whiskyWords } from '../services/tasteWords';
import { cocktails as allCocktails } from '../data/adapters';
describe('뽑기 후보와 맛 설명', () => {
  it('같은 베이스가 셋을 넘지 않게 고르고, 모자라면 채운다', () => {
    const mk = (id: string, base: string) => ({ kind: 'cocktail', id, name: id, base, score: 1, flavorWords: [] }) as never;
    const all = [...Array(8).keys()].map((i) => mk('w' + i, '위스키')).concat([mk('g1', '진'), mk('r1', '럼')]);
    const pool = diversePool(all, 6, 3) as unknown as { id: string }[];
    expect(pool.map((r) => r.id)).toEqual(['w0', 'w1', 'w2', 'g1', 'r1', 'w3']);
  });
  it('위스키 사워는 시트러스가 먼저 나온다', () => {
    const ws = allCocktails.find((c) => c.name === '위스키 사워')!;
    expect(cocktailWords(ws)[0]).toBe('시트러스');
  });
  it('공식 노트가 있는 위스키는 노트의 맛을 쓴다', () => {
    const t = whiskies.find((w) => w.id === 'talisker10')!;
    expect(whiskyWords(t)).toEqual(['피트', '바다']);
  });
});

describe('레시피 메모', () => {
  it('모두 해요체 문장이고 기주·합니다체가 없다', () => {
    for (const c of allCocktails) {
      if (!c.note) continue;
      expect(c.note, c.name).toMatch(/요\.$/);
      expect(c.note, c.name).not.toMatch(/니다|기주/);
    }
  });
});

import { STARTER_INVENTORY } from '../config';
import { ingredients as allIngredients, substitutions as allSubs } from '../data/adapters';
import { evaluateCocktail } from '../services/availabilityService';
describe('예시 홈바 세트', () => {
  it('모든 품목이 재료 목록에 있고, 작게 두되 만들 수 있는 잔이 있다', () => {
    const ids = STARTER_INVENTORY.map((n) => allIngredients.find((i) => i.name === n)?.id);
    expect(ids.every(Boolean)).toBe(true);
    expect(STARTER_INVENTORY.length).toBeLessThanOrEqual(15);
    const held = new Set(ids as string[]);
    const subMap = new Map<string, string[]>();
    for (const s of allSubs) subMap.set(s.ingredientId, [...(subMap.get(s.ingredientId) ?? []), s.substituteId]);
    const ready = allCocktails.filter((c) => evaluateCocktail(c, held, subMap).status === 'READY').length;
    expect(ready).toBeGreaterThanOrEqual(10);
  });
});

describe('취향 계산 근거', () => {
  it('맛 평가 없는 기록은 분석 잔 수에 넣지 않는다', () => {
    const bare = (n: string) => ({ ...log(n, 4), flavorRatings: {} });
    expect(summarizeLogs([bare('a'), bare('b'), bare('c')]).enough).toBe(false);
  });
  it('2점 이하 기록은 취향을 끌어당기지 않는다', () => {
    expect(deriveTasteFromLogs([{ ...log('탈리스커', 0, 'whisky'), flavorRatings: { smoke: 10 } }])).toBeNull();
  });
});

describe('숙성 연수 읽기', () => {
  it('41년은 41, 100년·12.5년은 읽지 않는다', async () => {
    const { parseAge } = await import('../services/whiskyDiversityService');
    expect(parseAge('글렌피딕 41년')).toBe(41);
    expect(parseAge('100년 기념')).toBeNull();
    expect(parseAge('12.5년')).toBeNull();
    expect(parseAge('맥캘란 12년')).toBe(12);
  });
});

describe('좋아한 병과 닮은 다음 병', () => {
  it('겹치는 캐스크·지역이 많은 후보가 먼저, 근거를 적는다', async () => {
    const { likedMatches } = await import('../services/whiskyDiversityService');
    const liked = [{ name: '맥캘란 12년', cls: { origin: '스카치', type: '싱글몰트', region: '스페이사이드', cask: ['셰리'], character: ['논피트'] } }];
    const r = likedMatches<{ id: string; cls: any }>(liked as any, [
      { id: 'a', cls: { origin: '스카치', type: '싱글몰트', region: '아일라', cask: ['버번'], character: ['피티드'] } },
      { id: 'b', cls: { origin: '스카치', type: '싱글몰트', region: '하이랜드', cask: ['셰리'], character: ['논피트'] } },
    ] as any);
    expect(r.map((x) => x.c.id)).toEqual(['b']);
    expect(r[0]!.reasons[0]).toBe('맥캘란 12년과 같은 셰리 캐스크·논피트');
  });
});
