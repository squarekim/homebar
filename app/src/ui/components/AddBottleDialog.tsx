/**
 * AddBottleDialog — 술 추가.
 * 기본 흐름: [제품명 검색] → [제품 선택] → 시스템이 분류·도수·용량·원산지·표준 재료를 자동 입력 → [내 홈바에 추가].
 * 사용자가 싱글몰트/셰리/스카치 같은 분류를 직접 판단할 필요가 없다.
 * 기준 DB에 없으면 [직접 추가]로 넘어가고, 이 경우에도 이름에서 카테고리를 추정해 입력을 최소화한다.
 */
import { shownAs } from '../../data/ingredientLabel';
import { useEffect, useMemo, useState } from 'react';
import { useUI } from '../UIContext';
import { bottleService, resolveIngredient } from '../../services/bottleService';
import { searchLiquor, guessCategory, guessWhiskySubcategory } from '../../services/liquorSearchService';
import { draftFromMaster, draftManual } from '../../data/userBottles';
import { CATEGORY_LABELS, CATEGORY_ORDER, CATEGORY_DEFAULT_INGREDIENT, SUBCATEGORY_INGREDIENT } from '../../data/liquorCategory';
import { referenceRepo } from '../../repositories/referenceRepo';
import { type LiquorCategory, type LiquorMasterItem, type UserBottle, type WhiskyClass } from '../../models/types';
import { ChipRow, ChipMulti, Modal, MakerNoteView, noteHeading, noteTag, chips, type ChipOption } from './common';
import { MASTER_MAKER_NOTES } from '../../data/makerNotesMaster';
import { toggleValue } from '../listUtils';
import { specOf, specTitle, displayRegionLabel } from '../../data/whiskySpec';
import { distilleryOfProduct } from '../../data/distilleries';

/** 분류 · 지역 · 캐스크 · 증류소 한 줄 */
function autoClass(item: LiquorMasterItem): string {
  const s = specOf(item.whiskyClass!, item.nameKo);
  const d = distilleryOfProduct(item.id);
  return [specTitle(s), displayRegionLabel(s.legalRegion, s.subRegion), ...s.casks, s.peat === '피티드' && '피티드', s.strength,
    d && `증류소 ${d.nameKo}`].filter(Boolean).join(' · ');
}

const ORIGINS = chips(['스카치', '버번', '테네시', '아이리시', '재패니즈', '코리안', '기타']);
const TYPES = chips(['싱글몰트', '블렌디드', '블렌디드 몰트', '스트레이트 버번', '휘티드 버번', '테네시 위스키', '싱글 팟 스틸']);
const REGIONS: ChipOption<string>[] = [{ v: '', label: '없음' }, ...chips(['스페이사이드', '하이랜드', '아일라', '아일랜드', '캠벨타운', '로우랜드', '켄터키'])];
const CASKS = chips(['셰리', '버번', 'PX', '올로로소', '와인', '프렌치오크', '버진오크', '뉴 차드 오크', '미즈나라']);
const CHARACTERS = chips(['피티드', '논피트', '스모키', '왁시', '캐스크 스트렝스', '휘티드', '해양성']);
const CATEGORY_CHIPS: ChipOption<LiquorCategory>[] = CATEGORY_ORDER.map((c) => ({ v: c, label: CATEGORY_LABELS[c] }));

/** 제품 → 표준 재료 연결 선택 (칵테일 레시피와 이어지는 canonical 키) */
function IngredientLink({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const cats = referenceRepo.categories();
  const all = referenceRepo.ingredients();
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} style={{ width: '100%' }}>
      <option value="">칵테일 재료 아님 (술장에만 보관)</option>
      {cats.map((c) => (
        <optgroup key={c} label={c}>
          {all.filter((i) => i.category === c).map((i) => <option key={i.id} value={i.name}>{shownAs(i.name)}</option>)}
        </optgroup>
      ))}
    </select>
  );
}

type Step = 'search' | 'confirm' | 'manual';

/** 직접 추가 시 이름·카테고리에서 표준 재료를 추정 (위스키는 세부분류까지 보고 고른다) */
function guessIngredientName(category: LiquorCategory, name: string): string | undefined {
  if (category === 'whisky') {
    const sub = guessWhiskySubcategory(name);
    return sub ? SUBCATEGORY_INGREDIENT[sub] : undefined;
  }
  return CATEGORY_DEFAULT_INGREDIENT[category];
}

export function AddBottleDialog({ open, onClose, initialQuery = '' }: { open: boolean; onClose: () => void; initialQuery?: string }) {
  const { toast } = useUI();
  const [step, setStep] = useState<Step>('search');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<LiquorMasterItem | null>(null);

  // 공통 입력값 (마스터 선택 시 자동 채워짐)
  const [name, setName] = useState('');
  const [category, setCategory] = useState<LiquorCategory>('whisky');
  const [abv, setAbv] = useState('');
  const [volume, setVolume] = useState('');
  const [qty, setQty] = useState(1);
  const [use] = useState('겸용');   // 표시하지 않는 내부 값(레거시 호환)
  const [note, setNote] = useState('');
  const [ingName, setIngName] = useState('');
  const [link, setLink] = useState(true);
  const [detail, setDetail] = useState(false);
  const [saving, setSaving] = useState(false);

  // 직접 추가 시 위스키 분류(선택 입력)
  const [origin, setOrigin] = useState('스카치');
  const [type, setType] = useState('싱글몰트');
  const [region, setRegion] = useState('');
  const [casks, setCasks] = useState<string[]>([]);
  const [chars, setChars] = useState<string[]>([]);
  const [added, setAdded] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!open) return;
    setStep('search'); setQ(initialQuery); setPicked(null);
    setName(''); setCategory('whisky'); setAbv(''); setVolume(''); setQty(1);
    setNote(''); setIngName(''); setLink(true); setDetail(false); setSaving(false);
    setOrigin('스카치'); setType('싱글몰트'); setRegion(''); setCasks([]); setChars([]); setAdded(new Set());
  }, [open, initialQuery]);

  const hits = useMemo(() => (open ? searchLiquor(q, { limit: 8 }) : []), [q, open]);

  if (!open) return null;

  const choose = (item: LiquorMasterItem) => {
    const d = draftFromMaster(item);
    setPicked(item);
    setName(d.name);
    setCategory(item.category);
    setAbv(item.abv ? String(item.abv) : '');
    setVolume(item.volumeMl ? String(item.volumeMl) : '');
    setQty(1); setNote(''); setDetail(false);
    setIngName(d.ingredientName ?? '');
    setLink(!!d.ingredientName);
    setStep('confirm');
  };

  const goManual = () => {
    const nm = q || name;
    const guessed = guessCategory(nm);
    const ing = guessIngredientName(guessed, nm);
    setName(q);
    setCategory(guessed);
    setIngName(ing ?? '');
    setLink(!!ing);
    if (guessed === 'whisky') {
      const sub = guessWhiskySubcategory(nm);
      if (sub?.includes('버번')) { setOrigin('버번'); setType('스트레이트 버번'); setRegion('켄터키'); setCasks(['뉴 차드 오크']); }
      else if (sub?.includes('아이리시')) { setOrigin('아이리시'); setType('블렌디드'); setRegion('아일랜드'); }
      else if (sub?.includes('블렌디드')) { setOrigin('스카치'); setType('블렌디드'); }
    }
    setPicked(null);
    setStep('manual');
  };

  /** 선물 받은 병처럼 이름을 모를 때 — 블렌디드 스카치로 두고 이름만 임시로 */
  const unknownWhisky = () => {
    setPicked(null); setName('이름 모르는 위스키'); setCategory('whisky');
    setOrigin('스카치'); setType('블렌디드'); setRegion(''); setCasks([]); setChars([]);
    const ing = guessIngredientName('whisky', '블렌디드 스카치');
    setIngName(ing ?? ''); setLink(!!ing);
    setStep('manual');
  };

  const quickAdd = async (item: LiquorMasterItem) => {
    const d = draftFromMaster(item, {});
    try {
      await bottleService.add(d, { linkIngredient: !!d.ingredientName });
      setAdded((s) => new Set(s).add(item.id));
      toast(`${d.name} 넣었어요`);
    } catch (e) { toast('저장하지 못했어요: ' + (e as Error).message); }
  };

  const pickCategory = (c: LiquorCategory) => {
    const ing = guessIngredientName(c, name);
    setCategory(c);
    setIngName(ing ?? '');
    setLink(!!ing);
  };

  /** more: 넣고 나서 검색 화면으로 돌아가 다음 병을 이어 넣는다(검색어는 그대로 — 같은 증류소 15·18년을 바로 고르게) */
  const save = async (more = false) => {
    const n = name.trim();
    if (!n) { toast('이름을 넣어 주세요'); return; }
    const abvN = abv.trim() ? Number(abv.trim().replace(/%$/, '')) : null;
    if (abvN != null && !(abvN > 0 && abvN <= 100)) { toast('도수는 0보다 크고 100 이하로 넣어 주세요'); return; }
    const volN = volume.trim() ? Number(volume.trim()) : null;
    if (volN != null && !(Number.isInteger(volN) && volN > 0 && volN <= 10000)) { toast('용량은 ml 단위 양의 정수로 넣어 주세요'); return; }
    setSaving(true);
    const over: Partial<UserBottle> = {
      qty, use,
      note: note.trim() || undefined,
      abv: abvN != null ? `${abvN}%` : undefined,
      volumeMl: volN ?? undefined,
      ingredientName: ingName || undefined,
    };
    let draft: Omit<UserBottle, 'id' | 'createdAt'>;
    if (picked) {
      draft = draftFromMaster(picked, over);
    } else {
      const whiskyClass: WhiskyClass | undefined = category === 'whisky'
        ? { origin, type, region: region || undefined, cask: casks, character: chars }
        : undefined;
      draft = draftManual(n, category, { ...over, whiskyClass });
    }
    try {
      await bottleService.add(draft, { linkIngredient: link });
    } catch (e) {
      setSaving(false);
      toast('저장하지 못했어요: ' + (e as Error).message);
      return;
    }
    const ing = link ? resolveIngredient(ingName) : undefined;
    toast(ing ? `${n} 추가했어요 · 재료 '${shownAs(ing.name)}'도 켰어요` : `${n} 추가했어요`);
    if (more) { setSaving(false); setPicked(null); setStep('search'); return; }
    onClose();
  };

  return (
    <Modal open onClose={onClose}>
      {step === 'search' && (
        <>
          <h2>술 추가</h2>
          <p className="hint sub">이름으로 검색 · 나머지 자동 입력</p>
          <input type="search" autoFocus value={q} placeholder="예: 발베니 12 / 조니블랙 / Absolut" onChange={(e) => setQ(e.target.value)} />
                    {q.trim() !== '' && (
            <div className="list" style={{ marginTop: 10 }}>
              {hits.map(({ item, matched }) => (
                <div className="quickadd" key={item.id}>
                <button className="card row" onClick={() => choose(item)}>
                  <h3>{item.nameKo}{matched !== 'exact' && matched !== 'partial' && <em>{matched === 'alias' ? '별칭' : '유사'}</em>}</h3>
                  <div className="hint sub">{item.nameEn}</div>
                  <div className="meta">
                    <span className="mi">{CATEGORY_LABELS[item.category]}</span>
                    <span className="mi">{item.subcategory}</span>
                    {item.abv ? <span className="mi">{item.abv}%</span> : null}
                    <span className="mi">{item.country}</span>
                    {MASTER_MAKER_NOTES[item.id] && <span className="mi note">{noteTag(MASTER_MAKER_NOTES[item.id])}</span>}
                  </div>
                </button>
                {/* 확인 화면 없이 바로 — 같은 증류소 12·15·18년을 검색 한 번으로 연달아 넣는다 */}
                <button className="btn sm" disabled={added.has(item.id)} onClick={() => quickAdd(item)}>{added.has(item.id) ? '넣음' : '넣기'}</button>
                </div>
              ))}
              {hits.length === 0 && <div className="hint">검색 결과 없음 · 아래 <b>직접 추가</b></div>}
            </div>
          )}
          <div className="btnrow">
            <button className="btn" onClick={goManual}>직접 추가</button>
            <button className="btn" onClick={unknownWhisky}>이름 모르는 위스키</button>
            <button className="btn ghost" onClick={onClose}>취소</button>
          </div>
          <p className="hint">병 앞면에 가장 크게 적힌 글자로 찾아보세요. 그래도 모르겠으면 '이름 모르는 위스키'로 넣고 나중에 고쳐도 돼요.</p>
        </>
      )}

      {step !== 'search' && (
        <>
          <h2>{step === 'confirm' ? '이 제품이 맞나요?' : '직접 추가'}</h2>

          {step === 'confirm' && picked && (
            <div className="card" style={{ marginTop: 6 }}>
              <h3>{picked.nameKo}</h3>
              <div className="hint sub">{picked.nameEn}</div>
              <div className="meta">
                <span className="mi">{CATEGORY_LABELS[picked.category]}</span>
                <span className="mi">{picked.subcategory}</span>
                {picked.abv ? <span className="mi">{picked.abv}%</span> : null}
                {picked.volumeMl ? <span className="mi">{picked.volumeMl}ml</span> : null}
                <span className="mi">{picked.country}</span>
                {picked.brand ? <span className="mi">{picked.brand}</span> : null}
              </div>
              {picked.whiskyClass && (
                <div className="hint sub">
                  자동 분류: {autoClass(picked)}
                </div>
              )}
              {/* 노트는 길어서 접어 둔다 — 제품이 맞는지 확인하고 바로 추가할 수 있게 */}
              <details className="notefold">
                <summary>{noteHeading(MASTER_MAKER_NOTES[picked.id])} 보기</summary>
                <MakerNoteView
                  note={MASTER_MAKER_NOTES[picked.id]}
                  empty="공식 노트 없음"
                />
              </details>
            </div>
          )}

          {step === 'confirm' && (
            <div className="btnrow">
              <button className="btn primary" onClick={() => save()} disabled={saving}>내 홈바에 추가</button>
              <button className="btn" onClick={() => save(true)} disabled={saving}>추가하고 하나 더</button>
              <button className="btn" onClick={() => setStep('search')}>다시 검색</button>
            </div>
          )}

          {step === 'manual' && (
            <>
              <div className="sechead in">이름</div>
              <input type="text" value={name} placeholder="예: 라가불린 16년" onChange={(e) => setName(e.target.value)} />
              <div className="sechead in">종류 <small className="sub">자동 분류</small></div>
              <ChipRow value={category} options={CATEGORY_CHIPS} onChange={pickCategory} wrap tight />
            </>
          )}

          <div className="sechead in">칵테일 재료 연결</div>
          <label className="it" style={{ marginBottom: 6 }}>
            <input type="checkbox" checked={link} onChange={(e) => setLink(e.target.checked)} />
            <span>칵테일 재료로도 사용</span>
          </label>
          <IngredientLink value={ingName} onChange={(v) => { setIngName(v); setLink(!!v); }} />
          {!ingName && <p className="hint">이 술을 쓰는 칵테일 레시피가 없어서 추천에는 안 쓰여요. 술장과 마신 기록에는 그대로 남아요.</p>}

          <div className="sechead in">수량</div>
          <input type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(1, Math.floor(+e.target.value) || 1))} style={{ maxWidth: 110 }} />

          <div className="btnrow" style={{ marginTop: 6 }}>
            <button className="btn ghost" onClick={() => setDetail((v) => !v)}>{detail ? '세부 항목 접기' : '도수·용량·메모 수정'}</button>
          </div>

          {detail && (
            <>
              <div className="sechead in">도수 · 용량(ml)</div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input type="number" value={abv} placeholder="도수 (예: 46)" onChange={(e) => setAbv(e.target.value)} />
                <input type="number" value={volume} placeholder="용량 (예: 700)" onChange={(e) => setVolume(e.target.value)} />
              </div>
              <div className="sechead in">메모</div>
              <textarea rows={2} value={note} placeholder="구매처·가격·시음 소감 등" onChange={(e) => setNote(e.target.value)} />
            </>
          )}

          {step === 'manual' && category === 'whisky' && (
            <>
              <div className="sechead in">위스키 세부 분류 <small className="sub">선택</small></div>
              <div className="hint lbl">원산지</div>
              <ChipRow value={origin} options={ORIGINS} onChange={setOrigin} wrap tight />
              <div className="hint lbl">타입</div>
              <ChipRow value={type} options={TYPES} onChange={setType} wrap tight />
              <div className="hint lbl">지역</div>
              <ChipRow value={region} options={REGIONS} onChange={setRegion} wrap tight />
              <div className="hint lbl">캐스크</div>
              <ChipMulti options={CASKS} values={casks} onToggle={(v) => setCasks(toggleValue(casks, v))} wrap tight />
              <div className="hint lbl">캐릭터</div>
              <ChipMulti options={CHARACTERS} values={chars} onToggle={(v) => setChars(toggleValue(chars, v))} wrap tight />
            </>
          )}

          {step === 'manual' && (
            <div className="btnrow">
              <button className="btn primary" onClick={() => save()} disabled={saving}>내 홈바에 추가</button>
              <button className="btn" onClick={() => save(true)} disabled={saving}>추가하고 하나 더</button>
              <button className="btn" onClick={() => setStep('search')}>다시 검색</button>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
