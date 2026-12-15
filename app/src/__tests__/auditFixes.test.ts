import { describe, it, expect } from 'vitest';
import { evaluateAll } from '../services/availabilityService';
import { referenceRepo } from '../repositories/referenceRepo';
import { ingredientIdOf, ingredients } from '../data/adapters';
import { liquorMasterById } from '../data/liquorMaster';
import { ingredientNamesForNode } from '../data/bottleIngredients';
import { methodSteps, methodStepsFor } from '../data/beginnerGuide';
import { summarizeLogs } from '../services/flavorService';
import { type DrinkLog } from '../models/types';

/** 2026-12-02 GPT·Gemini 점검에서 확인된 오류가 다시 생기지 않게 */
const ck = (name: string) => {
  const c = referenceRepo.cocktails().find((x) => x.name === name);
  if (!c) throw new Error(name);
  return c;
};

describe('빌드 순서는 잔과 재료를 따른다 (GPT T-02)', () => {
  it('얼음 없는 잔에 "잔에 얼음 가득"을 쓰지 않는다', () => {
    for (const n of ['미모사', '벨리니', '키르', '샴페인 칵테일', '아이리시 커피', '프렌치 75', '피스코 펀치']) {
      const steps = methodStepsFor(ck(n), 'build');
      expect(steps.length, n).toBeGreaterThan(0);
      expect(steps.join(' '), n).not.toContain('얼음');
    }
  });
  it('뜨거운 잔은 데우고 생크림을 띄운다, 셰이크 뒤 빌드는 채우기만 한다', () => {
    expect(methodStepsFor(ck('아이리시 커피'), 'build')).toContain('생크림은 숟가락 등에 대고 위에 띄우기');
    expect(methodStepsFor(ck('프렌치 75'), 'build')[0]).toContain('스파클링');
  });
  it('얼음 잔은 공통 순서 그대로', () => {
    expect(methodStepsFor(ck('쿠바 리브레'), 'build')).toEqual(methodSteps('build'));
    expect(methodStepsFor(ck('미모사'), 'shake')).toEqual(methodSteps('shake'));
  });
});

describe('미모사·와인 기주·미도리 스플래시 (GPT T-03·T-04, Gemini T-06)', () => {
  it('미모사는 IBA 원문대로 프로세코', () => {
    expect(ck('미모사').ingredients.map((i) => i.ingredientName)).toEqual(['오렌지 주스', '프로세코']);
  });
  it('리큐르가 없는 스파클링 와인 잔은 기주가 와인', () => {
    for (const n of ['미모사', '벨리니', '샴페인 칵테일']) expect(ck(n).base, n).toBe('와인');
  });
  it('리큐르가 없는 잔은 주된 술이 기주', () => {
    expect(ck('아이리시 커피').base).toBe('위스키');
    expect(ck('칸찬차라').base).toBe('럼');
    expect(ck('스파이시 피프티').base).toBe('보드카');
  });
  it('탄산이 없는 미도리 스플래시는 탄산을 말하지 않는다', () => {
    expect(ck('미도리 스플래시').tasteLine).not.toMatch(/탄산|기포/);
  });
});

describe("'기타 리큐르'를 레시피가 쓰는 술로 나눈다 (Gemini T-13)", () => {
  it('재료 마스터에 이름 없는 리큐르 칸이 없다', () => {
    expect(ingredients.some((i) => i.name === '기타 리큐르')).toBe(false);
    for (const c of referenceRepo.cocktails()) for (const i of c.ingredients) expect(i.ingredientName, c.name).not.toBe('기타 리큐르');
  });
  it('엘더플라워 리큐르만으로는 포른 스타 마티니가 되지 않는다', () => {
    const base = ['플레인 보드카', '런던 드라이 진', '라임즙', '레몬즙', '탄산수', '토닉워터', '패션프루트 퓨레', '정제 설탕'];
    const held = new Set([...base, '엘더플라워 리큐르(생제르맹)'].map(ingredientIdOf));
    const res = evaluateAll(held);
    expect(res.get(ck('생제르맹 하이볼').id)?.status).toBe('READY');
    expect(res.get(ck('프렌치 김렛').id)?.status).toBe('READY');
    expect(res.get(ck('포른 스타 마티니').id)?.status).not.toBe('READY');
  });
  it('엘더플라워 소다는 생제르맹으로 만든다(무알코올 코디얼이 아니다)', () => {
    expect(ck('엘더플라워 소다').ingredients[0]?.ingredientName).toBe('엘더플라워 리큐르(생제르맹)');
    expect(ck('스파이시 피프티').ingredients.some((i) => i.ingredientName === '엘더플라워 코디얼')).toBe(true);
  });
  it('생제르맹 병은 엘더플라워 리큐르를, 칵테일에 안 쓰는 리큐르 병은 아무 재료도 켜지 않는다', () => {
    expect(liquorMasterById.get('m_stgermain')?.ingredientName).toBe('엘더플라워 리큐르(생제르맹)');
    expect(liquorMasterById.get('m_frangelico')?.ingredientName).toBe('헤이즐넛 리큐르(프란젤리코)');
    expect(liquorMasterById.get('m_jagermeister')?.ingredientName).toBeUndefined();
    expect(ingredientNamesForNode('lq.elderflower')).toEqual(['엘더플라워 리큐르(생제르맹)']);
    expect(ingredientNamesForNode('lq.etc')).toEqual([]);
  });
});

describe('취향 진행 막대와 분석 기준이 같은 수를 본다 (GPT T-01)', () => {
  const log = (rating: number, flavor = true): DrinkLog => ({
    id: `l${rating}${flavor}${Math.random()}`, drinkId: 'x', drinkType: 'cocktail', drinkName: 'x', date: '2026-12-01',
    servingStyle: 'cocktail', rating, retryIntent: false, flavorRatings: flavor ? { sweet: 5 } : {},
  });
  it('맛 평가가 없거나 2점 이하인 잔은 세지 않는다', () => {
    const s = summarizeLogs([log(4, false), log(2), log(5)]);
    expect(s.count).toBe(3);
    expect(s.tasteCount).toBe(1);
    expect(s.enough).toBe(false);
  });
});

import { likedMatches } from '../services/whiskyDiversityService';
import { kindHit } from '../ui/listUtils';
import type { WhiskyClass } from '../models/types';
describe('2026-12-15 Antigravity 검토', () => {
  it('셰리 캐스크 하나만 겹친 피트 위스키가 지역·캐스크가 다 겹친 병보다 앞서지 않는다 (#1)', () => {
    const cls = (region: string, cask: string[], character: string[]) => ({ region, cask, character } as unknown as WhiskyClass);
    const liked = [
      { name: '발베니 12', cls: cls('스페이사이드', ['셰리', '버번'], []) },
      { name: '맥캘란 12', cls: cls('스페이사이드', ['셰리', '버번'], []) },
    ];
    const r = likedMatches(liked, [
      { id: 'laga', cls: cls('아일라', ['셰리'], ['피티드']) },
      { id: 'glen', cls: cls('스페이사이드', ['셰리', '버번'], []) },
    ]);
    expect(r[0]!.c.id).toBe('glen');
  });
  it('소맥·섄디는 얼음 없이, 레몬 소주 하이볼은 얼음 잔 그대로 (#6)', () => {
    for (const n of ['소맥', '섄디']) expect(methodStepsFor(ck(n), 'build').join(' ')).not.toContain('얼음');
    expect(methodStepsFor(ck('레몬 소주 하이볼'), 'build')).toEqual(methodSteps('build'));
  });
  it("'레몬' 검색에 레몬라임 소다만 쓰는 섄디가 걸리지 않는다 (#8)", () => {
    expect(kindHit('레몬', ck('섄디'))).toBe(false);
    expect(kindHit('레몬', ck('레몬 소주 하이볼'))).toBe(true);
  });
});

import { cocktailAbv } from '../services/cocktailStrength';
describe('2026-12-15 Antigravity 검토 (데이터)', () => {
  it('코디얼은 무알코올 시럽이라 리큐르 칸에 없고, 스파이시 피프티 도수가 나온다 (#5)', () => {
    for (const n of ['엘더플라워 코디얼', '카모마일 코디얼']) expect(ingredients.find((i) => i.name === n)?.category).toBe('시럽·감미');
    expect(cocktailAbv(ck('스파이시 피프티'))).not.toBeNull();
  });
  it('블랙 러시안 재료 원문이 재료 이름으로 시작한다 (#9)', () => {
    expect(ck('블랙 러시안').ingredients.every((i) => i.raw.startsWith(i.ingredientName))).toBe(true);
  });
});
