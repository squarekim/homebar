import { describe, it, expect } from 'vitest';
import { evaluateAll } from '../services/availabilityService';
import { referenceRepo } from '../repositories/referenceRepo';
import { ingredientIdOf } from '../data/adapters';
import { liquorMasterById } from '../data/liquorMaster';

describe('소주·맥주 기본 잔 (TODO W1)', () => {
  it('소주·맥주·레몬·사이다만 가진 초보도 만들 수 있는 잔이 있다', () => {
    const held = new Set([ingredientIdOf('소주'), ingredientIdOf('맥주'), ingredientIdOf('레몬라임 소다(스프라이트/세븐업)'), 'gn_lemon']);
    const res = evaluateAll(held);
    const ready = referenceRepo.cocktails().filter((c) => res.get(c.id)?.status === 'READY').map((c) => c.name).sort();
    expect(ready).toEqual(['레몬 소주 하이볼', '섄디', '소맥']);
  });
  it('희석식 소주·라거 병을 넣으면 재료도 켜진다', () => {
    expect(liquorMasterById.get('m_chamisul')?.ingredientName).toBe('소주');
    expect(liquorMasterById.get('m_cass')?.ingredientName).toBe('맥주');
  });
});

describe('재료가 생기기 전에 넣은 소주·맥주 병을 잇는다 (시드 버전 8)', () => {
  it('재료 없이 저장된 참이슬·카스는 소주·맥주로, 이미 이은 병과 칵테일에 안 쓰는 병은 그대로', async () => {
    const { relinkTarget } = await import('../db/migrate');
    expect(relinkTarget({ masterId: 'm_chamisul' })).toBe('소주');
    expect(relinkTarget({ masterId: 'm_cass' })).toBe('맥주');
    expect(relinkTarget({ masterId: 'm_cass', ingredientName: '맥주' })).toBeUndefined();
    expect(relinkTarget({})).toBeUndefined();
  });
});
