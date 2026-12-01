/**
 * CellarPage — '술장'. 무엇을 얼마나 갖고 있고 무엇을 마셨는지 보는 곳이다.
 *
 * 모든 화면 위에 붙어 있던 통계('정규·근사·불가·보유재료')를 여기로 옮겼다.
 * 개별 제품(병)과 표준 재료는 서로 다른 집계라 한 줄에 섞지 않고 나눠 적는다.
 * 제품 소개는 위스키 화면이 맡고, 여기서는 보유 수량·용량·잔량·재료 연결만 다룬다.
 */
import { useMemo, useState } from 'react';
import { useUI, type CellarSub } from '../UIContext';
import { useBottles, useHeldIds, useSubMap, useInventory, inventoryRepo } from '../../hooks/useData';
import { referenceRepo } from '../../repositories/referenceRepo';
import { evaluateAll, tallyStatus } from '../../services/availabilityService';
import { bottleService } from '../../services/bottleService';
import { isExampleOn, resetInventoryToSeed } from '../../db/migrate';
import { isUserBottle } from '../../data/userBottles';
import { userBottleRepo } from '../../repositories/userBottleRepo';
import { CATEGORY_GROUP, CATEGORY_LABELS, CATEGORY_ORDER, CATEGORY_DEFAULT_INGREDIENT } from '../../data/liquorCategory';
import { ingredientIdOf } from '../../data/adapters';
import { bottleKindLabel, groupLabel } from '../../data/bottleIngredients';
import { ChipRow, ChipToggle, SearchBox, BottleBadges, type ChipOption, StarterNotice, notifyExample } from '../components/common';
import { normalize, hits, useGroupChips } from '../listUtils';
import { IS_PUBLIC } from '../../config';
import { type Bottle, type LiquorCategory } from '../../models/types';
import { LogList } from './NotesPage';
import { GarnishStockBox } from '../components/GarnishStockBox';

const SUBS: ChipOption<CellarSub>[] = [{ v: 'bottles', label: '가진 술' }, { v: 'stock', label: '재료 재고' }, { v: 'logs', label: '마신 기록' }];

export function CellarPage() {
  const { cellarSub: sub, setCellarSub: setSub } = useUI();
  const bottles = useBottles();
  const heldIds = useHeldIds();
  const subMap = useSubMap();
  const tally = useMemo(() => tallyStatus(evaluateAll(heldIds, subMap)), [heldIds, subMap]);

  return (
    <>
      <h2 className="pagetitle" data-k="My Bar Cabinet">술장</h2>
      <StarterNotice />

      <div className="statline">
        <div className="cell"><b>{bottles.length}</b><small>넣은 병</small></div>
        <div className="cell ok"><b>{tally.READY + tally.SUBSTITUTE}</b><small>가능</small></div>
      </div>

      <ChipRow value={sub} onChange={setSub} options={SUBS} />
      {sub === 'bottles' ? <BottleList bottles={bottles} /> : sub === 'stock' ? <StockManager /> : <LogList />}
    </>
  );
}

/** 화면에만 다르게 보이는 이름 — 저장 키(재료 이름)는 그대로 둔다. 한국에서 부르는 말을 앞에 */
const SHOWN_AS: Record<string, string> = { '레몬라임 소다(스프라이트/세븐업)': '레몬라임 소다(사이다·스프라이트)' };

/** 보유 술 — 비교하기 쉬운 정렬된 행. 저장된 값만 적는다(없는 항목은 비워 둔다). */
function BottleList({ bottles }: { bottles: Bottle[] }) {
  const { openAdd, openBottle, toast } = useUI();
  const heldIds = useHeldIds();
  const [q, setQ] = useState('');
  /** 직접 넣은 병의 종류 바꾸기. 재료 연결은 비어 있거나 예전 종류의 기본 재료였을 때만 새 종류의 기본 재료로 바꾼다 */
  const changeKind = async (b: Bottle, c: LiquorCategory) => {
    const oldDefault = b.userCategory && CATEGORY_DEFAULT_INGREDIENT[b.userCategory];
    const linked = b.ingredientIds[0];
    const keepLink = linked && (!oldDefault || linked !== ingredientIdOf(oldDefault));
    const def = CATEGORY_DEFAULT_INGREDIENT[c];
    await userBottleRepo.update(b.id, {
      category: c, group: CATEGORY_GROUP[c],
      ...(keepLink ? {} : { ingredientId: def ? ingredientIdOf(def) : undefined, ingredientName: def }),
      ...(c === 'whisky' ? {} : { whiskyClass: undefined }),
    });
    toast(`종류 변경: ${CATEGORY_LABELS[c]}`);
  };
  const [grp, setGrp] = useState('all');
  const rawGroups = useGroupChips(bottles, (b) => b.group);
  const groups = useMemo(() => rawGroups.map((g) => ({ ...g, label: groupLabel(g.label) })), [rawGroups]);

  const rows = useMemo(() => {
    const t = normalize(q);
    return bottles
      .filter((b) => (grp === 'all' || b.group === grp) && hits(t, b.name, b.group, b.abv))
      .sort((a, b) => a.group.localeCompare(b.group, 'ko') || a.name.localeCompare(b.name, 'ko'));
  }, [bottles, q, grp]);

  return (
    <>
      {/* 넣은 술이 없으면 검색·분류 칩은 쓸 데가 없다 — 빈 안내와 추가 버튼만 둔다 */}
      {bottles.length === 0 ? (
        <div className="empty">
          아직 넣은 술이 없어요.
          {isExampleOn() && <p className="hint">예시 재고는 '재료 재고'만 체크해요. 가진 병은 여기 따로 넣어요.</p>}
          <div className="btnrow center"><button className="btn primary" onClick={() => openAdd()}>술 추가</button></div>
        </div>
      ) : (
        <>
          <div className="btnrow">
            <button className="btn primary" onClick={() => openAdd()}>술 추가</button>
          </div>
          <SearchBox value={q} onChange={setQ} placeholder="내 술 이름 검색" />
          <ChipRow value={grp} options={groups} onChange={setGrp} wrap />
                    {rows.length === 0 && <div className="empty">검색 결과 없음</div>}
        </>
      )}
      {rows.length > 0 && <div className="rowlist">
        {rows.map((b) => {
          const linked = b.ingredientIds
            .map((id) => referenceRepo.ingredientById(id))
            .filter((x): x is NonNullable<typeof x> => !!x);
          return (
            <div className="kvrow" key={b.id}>
              <div>
                <button className="full" onClick={() => openBottle(b.id)}>
                  <span className="nm">{b.name}</span>
                  <div className="meta">
                    <span className="mi">{bottleKindLabel(b)}</span>
                    {b.abv && <span className="mi">{b.abv}</span>}
                    {b.volumeMl ? <span className="mi">{b.volumeMl}ml</span> : null}
                    {linked.map((i) => (
                      <span className={`mi ${heldIds.has(i.id) ? 'on' : ''}`} key={i.id}>재료 {i.name}</span>
                    ))}
                  </div>
                  <BottleBadges badges={b.badges} />
                </button>
              </div>
              <div className="num">
                {b.qty > 1 ? `${b.qty}병` : '1병'}
                {isUserBottle(b.id) && (
                  <div className="ubactions">
                    {/* 직접 넣은 병만 — 기준 DB에서 고른 병은 종류를 DB가 정한다 */}
                    {b.userCategory && (
                      <select aria-label={`${b.name} 종류 바꾸기`} value={b.userCategory} onChange={(e) => changeKind(b, e.target.value as LiquorCategory)}>
                        {CATEGORY_ORDER.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
                      </select>
                    )}
                    <button className="btn sm ghost" onClick={async () => { await bottleService.remove(b.id); toast('지웠어요'); }}>삭제</button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>}
    </>
  );
}

const SPIRIT_CATS = ['위스키', '진', '보드카', '럼', '데킬라·아가베', '브랜디', '리큐르', '비터·아페리티프', '베르무트·와인', '소주·맥주'];
const MIXER_CATS = ['주스·과즙', '탄산·음료', '시럽·감미', '신선·허브', '부재료'];

type View = 'all' | 'spirit' | 'mixer';
type Own = 'all' | 'owned' | 'missing';
const OWN_FILTERS: ChipOption<Own>[] = [
  { v: 'all', label: '전체' }, { v: 'owned', label: '가진 것만', cls: 'ok' }, { v: 'missing', label: '없는 것만' },
];

/** 재료 재고 — 레시피 판정에 직접 쓰이는 표준 재료의 보유·잔량 */
function StockManager() {
  const inv = useInventory();
  const { toast } = useUI();
  const [view, setView] = useState<View>('all');
  const [own, setOwn] = useState<Own>('all');
  const [showRemaining, setShowRemaining] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const remainingById = useMemo(() => new Map((inv ?? []).map((i) => [i.ingredientId, i.remaining])), [inv]);
  const ownedById = useMemo(() => new Map((inv ?? []).map((i) => [i.ingredientId, i.owned])), [inv]);
  const allIngredients = referenceRepo.ingredients();
  const bottles = useBottles();
  const bottlesByIngredient = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const b of bottles) for (const id of b.ingredientIds) m.set(id, [...(m.get(id) ?? []), b.name]);
    return m;
  }, [bottles]);
  const ownedCount = allIngredients.filter((i) => ownedById.get(i.id)).length;

  const cats = referenceRepo.categories().filter((c) =>
    view === 'all' ? true : view === 'spirit' ? SPIRIT_CATS.includes(c) : MIXER_CATS.includes(c));
  const visible = (i: { id: string }) => {
    const isOwned = ownedById.get(i.id) ?? false;
    return own === 'all' || (own === 'owned' ? isOwned : !isOwned);
  };

  return (
    <>
      <p className="hint">
        만들 수 있는 잔은 <b>체크한 재료</b>로 계산해요. 지금 {ownedCount}/{allIngredients.length}종.
      </p>
      <ChipRow value={own} onChange={setOwn} options={OWN_FILTERS} wrap />
      <div className="controls tight">
        <ChipToggle label="술·리큐르" on={view === 'spirit'} onToggle={() => setView(view === 'spirit' ? 'all' : 'spirit')} />
        <ChipToggle label="믹서·재료" on={view === 'mixer'} onToggle={() => setView(view === 'mixer' ? 'all' : 'mixer')} />
        <ChipToggle label="잔량 표시" on={showRemaining} onToggle={() => setShowRemaining((v) => !v)} />
      </div>

      {confirmReset ? (
        <div className="confirm">
          <p>재료 체크를 <b>모두 끄기</b>. 지금 켜져 있는 {ownedCount}종이 모두 꺼져요.</p>
          <p className="sub">마신 기록, 취향, 추가한 술은 그대로 둡니다.</p>
          <div className="btnrow">
            <button className="btn danger" onClick={async () => {
              await inventoryRepo.setAll(false, allIngredients.map((i) => ({ id: i.id, name: i.name })));
              setConfirmReset(false); setOwn('all'); toast('재료 체크를 모두 껐어요');
            }}>비우기</button>
            <button className="btn" onClick={() => setConfirmReset(false)}>취소</button>
          </div>
        </div>
      ) : (
        // 자주 쓰지 않는 일괄 버튼은 접어 둔다 — 재료 목록이 첫 화면에 보이게
        <details className="notefold">
        <summary>한꺼번에 바꾸기</summary>
        <div className="btnrow">
          <button className="btn sm" onClick={() => setConfirmReset(true)}>재료 체크 모두 끄기</button>
          <button className="btn sm" onClick={async () => { await resetInventoryToSeed(); notifyExample(); toast(IS_PUBLIC ? '예시 재고를 켰어요' : '기본 컬렉션으로 되돌렸어요'); }}>
            {IS_PUBLIC ? '예시 재고 켜기' : '기본 컬렉션'}
          </button>
          <button className="btn sm" onClick={async () => { await inventoryRepo.setAll(true, allIngredients.map((i) => ({ id: i.id, name: i.name }))); toast('모두 켰어요'); }}>모두 켜기</button>
        </div>
        </details>
      )}

      {cats.map((c) => {
        const items = allIngredients.filter((i) => i.category === c).filter(visible);
        if (!items.length) return null;
        return (
          <div className="grpbox" key={c}>
            <h4>{c} <small>{items.filter((i) => ownedById.get(i.id)).length}/{items.length}</small></h4>
            <div className="items">
              {items.map((i) => {
                const owned = ownedById.get(i.id) ?? false;
                const rem = remainingById.get(i.id) ?? (owned ? 100 : 0);
                const mine = bottlesByIngredient.get(i.id) ?? [];
                return (
                  <label className={`it ${owned ? '' : 'off'}`} key={i.id}
                    style={showRemaining && owned ? { flexDirection: 'column', alignItems: 'stretch' } : undefined}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%' }}>
                      <input type="checkbox" checked={owned} onChange={(e) => inventoryRepo.setOwned(i.id, i.name, e.target.checked)} />
                      <span>
                        {SHOWN_AS[i.name] ?? i.name}
                        {mine.length > 0 && <b className="bmine">{mine.slice(0, 2).join(' · ')}{mine.length > 2 ? ` 외 ${mine.length - 2}` : ''}</b>}
                      </span>
                      <small>{i.usageCount}</small>
                    </div>
                    {showRemaining && owned && (
                      <div className="rem" onClick={(e) => e.preventDefault()}>
                        <input type="range" min={0} max={100} step={10} value={rem}
                          onChange={(e) => inventoryRepo.setRemaining(i.id, +e.target.value)} />
                        <b>{rem}%</b>
                      </div>
                    )}
                  </label>
                );
              })}
            </div>
          </div>
        );
      })}
      {view !== 'spirit' && <GarnishStockBox own={own} />}
    </>
  );
}
