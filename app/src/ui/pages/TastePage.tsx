/**
 * TastePage — '취향'. 마신 기록으로 "내 술 취향은 이래요"를 적어 두는 곳이다.
 * 새 계산은 없다. 기록에서 취향을 뽑는 기존 계산(tasteService.recomputeMe)과 기록 합계만 쓴다.
 * 기록이 3잔이 안 되면 취향을 말하지 않고, 어떻게 쌓는지만 알려 준다.
 * 직접 고르는 취향과 함께 마시는 사람은 그 아래에, 설정은 맨 아래 버튼으로 둔다.
 */
import { useMemo } from 'react';
import { FLAVOR_LABELS_KO } from '../../models/types';
import { useUI } from '../UIContext';
import { useLogs, useMe } from '../../hooks/useData';
import { lastBackupAt } from '../../services/backupService';
import { tasteService } from '../../services/tasteService';
import { deriveTasteFromLogs, logsUsedForTaste, tasteGaps, flavorWords, isNeutralTaste, summarizeLogs, TASTE_MIN_LOGS } from '../../services/flavorService';
import { FlavorBars } from '../components/common';
import { TasteSetup, PeopleManager } from './SettingsPage';
import { useLikedWhiskies } from '../../hooks/useLikedWhiskies';

export function TastePage() {
  const logs = useLogs();
  const me = useMe();
  const { toast, goTab, goLogs, goWhiskyTable } = useUI();
  const sum = useMemo(() => summarizeLogs(logs), [logs]);
  const set = !!me && !isNeutralTaste(me.vector);
  const words = set ? flavorWords(me.vector, 3) : [];
  const actual = useMemo(() => (sum.enough ? deriveTasteFromLogs(logs) : null), [logs, sum.enough]);
  // 마지막 백업 뒤에 새로 적은 기록 수. 3잔 넘게 쌓이면 백업을 권한다.
  const unsaved = useMemo(() => { const t = lastBackupAt(); return logs.filter((l) => Date.parse(l.date) > t).length; }, [logs]);
  const liked = useLikedWhiskies();
  const gaps = me?.testVector && actual ? tasteGaps(me.testVector, actual) : null;

  return (
    <>
      <h2 className="pagetitle" data-k="Tasting Profile">취향{sum.count > 0 && <span className="sub">기록 {sum.count}잔</span>}</h2>

      {unsaved >= 3 && (
        <div className="tastecard">
          <div className="sechead">백업</div>
          <p className="hint">백업하지 않은 기록이 {unsaved}잔 있어요. 기록은 이 브라우저에만 있어서, iPhone Safari 는 한동안 열지 않으면 지울 수 있어요.</p>
          <div className="btnrow"><button className="btn" onClick={() => goTab('settings')}>백업하러 가기</button></div>
        </div>
      )}

      <div className="tastecard">
        <div className="sechead">내 취향</div>
        {set && <b>{words.join(' · ')}</b>}
        {/* 무엇이 취향에 들어갔는지 — 맛 평가 없는 기록은 세지 않는다는 걸 먼저 말한다 */}
        {logs.length > 0 && (() => {
          const used = logsUsedForTaste(logs);
          return (
            <p className="hint">
              {used.length
                ? <>취향에 반영된 기록 {used.length}잔: {used.slice(0, 4).map((l) => `${l.drinkName}(${l.rating}점)`).join(', ')}{used.length > 4 ? ` 외 ${used.length - 4}` : ''}</>
                : <>기록 {logs.length}잔 중 취향에 반영된 잔이 아직 없어요.</>}
              {used.length < logs.length && <> · 기록할 때 <b>맛 평가</b>를 남기고 3점 이상 준 잔만 반영돼요.</>}
            </p>
          );
        })()}
        {!sum.enough && (
          <div className="tprog">
            <div className="tprog-row"><span>취향 분석까지</span><span>{Math.min(sum.tasteCount, TASTE_MIN_LOGS)} / {TASTE_MIN_LOGS}잔</span></div>
            <progress max={TASTE_MIN_LOGS} value={Math.min(sum.tasteCount, TASTE_MIN_LOGS)} />
          </div>
        )}
        <div className="btnrow">
          {sum.enough && (
            <button className="btn primary" onClick={async () => { await tasteService.recomputeMe(); toast('기록으로 다시 계산했어요'); }}>
              기록으로 다시 계산
            </button>
          )}
          <button className={sum.enough ? 'btn' : 'btn primary'} onClick={() => goTab('starter')}>취향 찾기</button>
        </div>
      </div>

      {/* 좋아한 위스키들의 공통점 — 위스키 분류 표의 '닮은 다음 병'과 같은 기준(useLikedWhiskies) */}
      {liked.likes.length >= 2 && (
        <div className="tastecard">
          <div className="sechead">좋아한 위스키의 공통점</div>
          {liked.common.length
            ? <p>{liked.common.slice(0, 3).map((t) => `${t.trait}(${t.count}병)`).join(' · ')}</p>
            : <p className="hint">좋아한 {liked.likes.length}병에 겹치는 지역·캐스크·캐릭터가 아직 없어요.</p>}
          <p className="hint">4점 이상이거나 '또 마실래'로 남긴 위스키 {liked.likes.length}병 기준이에요.{liked.similar.length > 0 && ` 닮은 다음 병은 '${liked.similar[0]!.c.name}'부터 보면 좋아요.`}</p>
          <div className="btnrow"><button className="btn" onClick={goWhiskyTable}>위스키 분류 표 보기</button></div>
        </div>
      )}

      {set && (
        <>
          <div className="sechead">맛 축별 취향</div>
          <FlavorBars vector={me.vector} compact />
        </>
      )}

      {gaps && (
        <>
          <div className="sechead">테스트와 실제 취향</div>
          {gaps.length === 0
            ? <div className="empty">마신 기록이 테스트 결과와 비슷해요.</div>
            : (
              <div className="rowlist">
                {gaps.map((g) => (
                  <div className="kvrow" key={g.axis}>
                    <div><span className="nm">{FLAVOR_LABELS_KO[g.axis]}</span> <small>{g.actual > g.test ? '생각보다 더 좋아해요' : '생각보다 덜 좋아해요'}</small></div>
                    <div className="num">테스트 {Math.round(g.test)} → 기록 {Math.round(g.actual)}</div>
                  </div>
                ))}
              </div>
            )}
        </>
      )}

      {sum.enough && (
        <>
          <div className="sechead">기록으로 본 나</div>
          <div className="statline">
            <div className="cell"><b>{sum.count}</b><small>마신 잔</small></div>
            <div className="cell"><b>{sum.avg.toFixed(1)}</b><small>평균 점수</small></div>
            <div className="cell"><b>{sum.retry}</b><small>재음용</small></div>
            <div className="cell"><b>{sum.kinds.cocktail}</b><small>칵테일</small></div>
            <div className="cell"><b>{sum.kinds.whisky}</b><small>위스키</small></div>
          </div>
          {sum.loved.length > 0 && (
            <>
              <div className="sechead sm">높게 평가한 잔</div>
              <div className="rowlist">
                {sum.loved.map((x) => <div className="kvrow" key={x.name}><div><span className="nm">{x.name}</span></div><div className="num">{x.rating}점</div></div>)}
              </div>
            </>
          )}
          {sum.often.length > 0 && (
            <>
              <div className="sechead sm">자주 마신 잔</div>
              <div className="rowlist">
                {sum.often.map((x) => <div className="kvrow" key={x.name}><div><span className="nm">{x.name}</span></div><div className="num">{x.n}번</div></div>)}
              </div>
            </>
          )}
          <div className="btnrow"><button className="btn ghost" onClick={goLogs}>마신 기록 전체 보기</button></div>
        </>
      )}

      <TasteSetup />
      <PeopleManager />

      <div className="sechead">설정</div>
      <div className="btnrow"><button className="btn" onClick={() => goTab('settings')}>설정 열기</button></div>
    </>
  );
}
