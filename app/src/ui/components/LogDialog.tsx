import { useEffect, useRef, useState } from 'react';
import { useUI } from '../UIContext';
import { drinkLogRepo } from '../../repositories/drinkLogRepo';
import { tasteService } from '../../services/tasteService';
import {
  type ServingStyle, SERVING_STYLES, SERVING_LABELS_KO,
  FLAVOR_AXES, FLAVOR_LABELS_KO, type FlavorAxis,
} from '../../models/types';
import { ChipRow, Modal, type ChipOption } from './common';

const SERVING_CHIPS: ChipOption<ServingStyle>[] = SERVING_STYLES.map((s) => ({ v: s, label: SERVING_LABELS_KO[s] }));
const RETRY_CHIPS: ChipOption<'y' | 'n'>[] = [{ v: 'y', label: '또 마실래' }, { v: 'n', label: '다음엔 안 마실래' }];

export function LogDialog() {
  const { logPrefill, closeLog, toast } = useUI();
  const on = !!logPrefill;

  const [style, setStyle] = useState<ServingStyle>('cocktail');
  const savingRef = useRef(false);
  const [rating, setRating] = useState(4);
  const [retry, setRetry] = useState(true);
  const [memo, setMemo] = useState('');
  const [flavors, setFlavors] = useState<Partial<Record<FlavorAxis, number>>>({});
  const [showFlavors, setShowFlavors] = useState(false);

  useEffect(() => {
    if (logPrefill) {
      setStyle(logPrefill.servingStyle ?? 'cocktail');
      setRating(4); setRetry(true); setMemo(''); setFlavors({}); setShowFlavors(false);
    }
  }, [logPrefill]);

  if (!on || !logPrefill) return null;

  const save = async () => {
    if (savingRef.current) return; // 두 번 눌러도 한 번만 저장
    savingRef.current = true;
    try {
    await drinkLogRepo.add({
      drinkId: logPrefill.drinkId,
      drinkType: logPrefill.drinkType,
      drinkName: logPrefill.drinkName,
      date: new Date().toISOString(),
      servingStyle: style,
      rating,
      retryIntent: retry,
      flavorRatings: flavors,
      memo: memo.trim() || undefined,
    });
    await tasteService.recomputeMe();
    toast('기록을 저장했어요');
    closeLog();
    } finally { savingRef.current = false; }
  };

  return (
    <Modal open onClose={closeLog}>
      <h2>기록: {logPrefill.drinkName}</h2>

      <div className="sechead">서빙 방식</div>
      <ChipRow value={style} options={SERVING_CHIPS} onChange={setStyle} />

      <div className="slider">
        <label>평점 <b>{rating} / 5</b></label>
        <input type="range" min={0} max={5} step={1} value={rating} onChange={(e) => setRating(+e.target.value)} />
      </div>

      <ChipRow value={retry ? 'y' : 'n'} options={RETRY_CHIPS} onChange={(v) => setRetry(v === 'y')} wrap />

      <button className="btn ghost" style={{ margin: '6px 0' }} onClick={() => setShowFlavors((v) => !v)}>
        {showFlavors ? '맛 평가 접기' : '맛 평가 — 남기면 취향에 반영돼요'}
      </button>
      {showFlavors && (
        <div>
          {FLAVOR_AXES.map((a) => (
            <div className="slider" key={a}>
              <label>{FLAVOR_LABELS_KO[a]} <b>{flavors[a] ?? '-'}</b></label>
              <input type="range" min={0} max={10} step={1} value={flavors[a] ?? 0}
                onChange={(e) => setFlavors((f) => ({ ...f, [a]: +e.target.value }))} />
            </div>
          ))}
        </div>
      )}

      <div className="sechead">메모</div>
      <textarea rows={2} value={memo} placeholder="향, 여운, 어울렸던 안주 등" onChange={(e) => setMemo(e.target.value)} />

      <div className="btnrow">
        <button className="btn primary" onClick={save}>저장</button>
        <button className="btn" onClick={closeLog}>취소</button>
      </div>
    </Modal>
  );
}
