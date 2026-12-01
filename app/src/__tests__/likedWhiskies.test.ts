import { describe, it, expect } from 'vitest';
import { likedCommon, likedMatches } from '../services/whiskyDiversityService';
import type { WhiskyClass } from '../models/types';

const cls = (region: string, cask: string[], character: string[]) => ({ region, cask, character } as unknown as WhiskyClass);

describe('좋아한 위스키 (TODO W2·W3)', () => {
  const liked = [
    { name: '발베니 12', cls: cls('스페이사이드', ['셰리', '버번'], ['과일']) },
    { name: '맥캘란 12', cls: cls('스페이사이드', ['셰리'], ['건과일']) },
    { name: '라프로익 10', cls: cls('아일라', ['버번'], ['피티드']) },
  ];
  it('두 병 이상이 같이 가진 것만, 병 수 많은 순', () => {
    expect(likedCommon(liked)).toEqual([
      { trait: '스페이사이드', count: 2 },
      { trait: '셰리 캐스크', count: 2 },
      { trait: '버번 캐스크', count: 2 },
    ]);
  });
  it('한 병뿐이면 공통점이 없다', () => {
    expect(likedCommon(liked.slice(0, 1))).toEqual([]);
  });
  it('공통점과 닮은 병은 같은 분류 칸을 쓴다', () => {
    const [top] = likedMatches(liked, [{ cls: cls('스페이사이드', ['셰리'], []) }]);
    expect(top!.reasons).toEqual(['발베니 12와 같은 스페이사이드·셰리 캐스크', '맥캘란 12와 같은 스페이사이드·셰리 캐스크']);
  });
});

import { countAmount, scaledAmount } from '../services/scaleAmount';
describe('개수 단위 표기 (TODO W4 곁가지)', () => {
  it('대시·티스푼은 ml 로 바꾸지 않고 잔 수만큼 곱한다', () => {
    expect(countAmount(1, 'dash', 1)).toBe('1dash');
    expect(countAmount(2, 'dash', 4)).toBe('8dash');
    expect(countAmount(0.5, '바스푼', 2)).toBe('1바스푼');
    expect(countAmount(45, 'ml', 2)).toBeNull();
    expect(scaledAmount(45, 2, 'ml')).toBe('90ml');
  });
});
