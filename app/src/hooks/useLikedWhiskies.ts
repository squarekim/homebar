import { useMemo } from 'react';
import { useLogs, useWhiskies } from './useData';
import { likedCommon, likedMatches } from '../services/whiskyDiversityService';
import { CANDIDATE_WHISKIES } from '../data/candidateWhiskies';

/**
 * 좋아한 위스키(4점 이상이거나 '또 마실래' 기록) — 위스키 분류 표, 취향 탭, '뭘 사면 좋을까'가 같은 결과를 쓴다.
 *   likes    좋아한 병(분류가 있는 것만, 한 병은 한 번)
 *   common   두 병 이상이 같이 가진 지역·캐스크·캐릭터
 *   similar  아직 없는 후보 중 좋아한 병과 겹치는 것 많은 순
 */
export function useLikedWhiskies(limit = 3) {
  const logs = useLogs();
  const whiskies = useWhiskies();
  return useMemo(() => {
    const byId = new Map(whiskies.map((w) => [w.id, w]));
    const seen = new Set<string>();
    const likes = logs.filter((l) => l.drinkType === 'whisky' && (l.rating >= 4 || l.retryIntent))
      .map((l) => byId.get(l.drinkId)).filter((w): w is NonNullable<typeof w> => !!w?.whiskyClass && !seen.has(w.id) && !!seen.add(w.id))
      .map((w) => ({ name: w.name, cls: w.whiskyClass! }));
    const owned = new Set(whiskies.map((w) => w.name));
    const similar = likedMatches(likes, CANDIDATE_WHISKIES.filter((c) => !owned.has(c.name))).slice(0, limit);
    return { likes, common: likedCommon(likes), similar };
  }, [logs, whiskies, limit]);
}
