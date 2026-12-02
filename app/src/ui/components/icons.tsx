/**
 * icons.tsx — 하단 네비용 2D 선형(라인아트) 아이콘.
 * 전부 24 뷰박스, fill 없음, stroke=currentColor 로 통일 → 활성 탭 색을 따라간다.
 */
import { type ReactNode } from 'react';

const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
function svg(children: ReactNode) {
  return <svg className="svgic" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" {...P}>{children}</svg>;
}

/** 술장 — 병 */
export const IconBottle = () => svg(<>
  <path d="M10 3h4v3.6l2.1 3.1c.6.9.9 1.9.9 3V19a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-6.3c0-1.1.3-2.1.9-3L10 6.6V3Z" />
  <path d="M7.2 13.6h9.6" />
</>);

/** 홈 — 집 */
export function IconHome() {
  return svg(<><path d="M4 11.5 12 5l8 6.5" /><path d="M6 10.5V19a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-8.5" /><path d="M10 20v-5h4v5" /></>);
}

/** 홈바 — 마티니 글라스 */
export function IconMartini() {
  return svg(<><path d="M4.5 5h15l-7.5 8.5z" /><path d="M12 13.5V20" /><path d="M8 20h8" /></>);
}

/** 상단 브랜드 로고 마크 — 마티니 글라스(가니시 포함), 더 크게 */
export function IconLogo() {
  return (
    <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"
      fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 5h16l-8 9z" />
      <path d="M12 14v6" />
      <path d="M7.5 20.5h9" />
      <path d="M16.5 4.2l2-1.6" />
      <circle cx="19" cy="2.2" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** 위스키 — 글렌캐런 잔. 하이볼 잔은 칵테일과 헷갈려서 위스키 시음 잔으로 바꿨다 */
export function IconWhisky() {
  return svg(<>
    {/* 글렌캐런 잔 — 좁은 입구, 아래로 불룩한 튤립 볼, 짧고 두꺼운 받침. 안은 비워 둔다 */}
    <path d="M9.2 3h5.6c-.1 2.5.7 3.9 1.8 5.5 1.4 2 1.7 4.4.5 6.1-.9 1.3-2.6 1.9-5.1 1.9s-4.2-.6-5.1-1.9c-1.2-1.7-.9-4.1.5-6.1 1.1-1.6 1.9-3 1.8-5.5z" />
    {/* 받침 — 다리 없이 통으로 두꺼운 유리 */}
    <path d="M10.4 16.3h3.2l.6 2.6h-4.4z" fill="currentColor" />
    <path d="M7.4 20.2h9.2" strokeWidth={2} />
  </>);
}

/** 추천 — 스파클(반짝임) */
export function IconSparkle() {
  return svg(<><path d="M12 3.5c.4 3.4 1.6 4.6 5 5-3.4.4-4.6 1.6-5 5-.4-3.4-1.6-4.6-5-5 3.4-.4 4.6-1.6 5-5z" /><path d="M18 14.5c.2 1.5.8 2.1 2.3 2.3-1.5.2-2.1.8-2.3 2.3-.2-1.5-.8-2.1-2.3-2.3 1.5-.2 2.1-.8 2.3-2.3z" /></>);
}

/** 프로필 — 사람 */
export function IconProfile() {
  return svg(<><circle cx="12" cy="8" r="3.3" /><path d="M5.5 20a6.5 6.5 0 0 1 13 0" /></>);
}

/* ── 조주법 2D 라인 아이콘 ── */
/* 칵테일 이름 옆에 붙어 "이건 흔들어 만드는 술"을 글자 없이 알려준다. 전부 24 뷰박스·stroke=currentColor. */

const M = { width: 21, height: 21, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };

/** 빌드 — 잔에 바로 붓기 */
export const IconBuild = () => (
  <svg {...M}><path d="M7.4 11h9.2l-1 9.2H8.4L7.4 11Z" /><path d="M12 2.2v6.4" /><path d="M9.6 6.2 12 8.8l2.4-2.6" /></svg>
);
/** 셰이크 — 셰이커 흔들기 */
export const IconShake = () => (
  <svg {...M}><path d="M9.4 8h5.2l1 12.2H8.4L9.4 8Z" /><path d="M9.8 8V5.6h4.4V8" /><path d="M9.8 5.6h4.4" /><path d="M4.6 6.6 3.2 5.2M19.4 6.6l1.4-1.4" /></svg>
);
/** 스터 — 믹싱글라스에 바스푼 저어주기 */
export const IconStir = () => (
  <svg {...M}><path d="M6.6 8.4h10.8v9.4a2.4 2.4 0 0 1-2.4 2.4H9a2.4 2.4 0 0 1-2.4-2.4V8.4Z" /><path d="M14.4 10.6 10.2 3.4" /><circle cx="9.6" cy="2.9" r="1.3" /></svg>
);
/** 머들 — 머들러로 으깨기 */
export const IconMuddle = () => (
  <svg {...M}><path d="M6.4 12h11.2v6a2.4 2.4 0 0 1-2.4 2.4H8.8A2.4 2.4 0 0 1 6.4 18v-6Z" /><path d="M13.6 2.4v6.8" /><path d="M11.4 9.2h4.4v3.4h-4.4z" /></svg>
);
/** 블렌드 — 블렌더로 갈기 */
export const IconBlend = () => (
  <svg {...M}><path d="M7.6 4h8.8l-1.2 12H8.8L7.6 4Z" /><path d="M9.6 20h4.8" /><path d="M12 16v4" /><path d="M9.8 9.4 12 11.6l2.2-2.2" /></svg>
);
/** 레이어 — 밀도 차로 층 쌓기 */
export const IconLayer = () => (
  <svg {...M}><path d="M7.2 3.6h9.6l-1.1 16.8H8.3L7.2 3.6Z" /><path d="M7.9 9.2h8.2M8.3 14.4h7.4" /></svg>
);
/** 스위즐 — 스위즐 스틱으로 크러시드 아이스 섞기 */
export const IconSwizzle = () => (
  <svg {...M}><path d="M7.4 8.6h9.2l-1 11.6H8.4L7.4 8.6Z" /><path d="M12 2.6v6" /><path d="M9.8 4.4 12 6.2l2.2-1.8" /></svg>
);
/** 플로트 — 마지막에 얇게 띄우기 */
export const IconFloat = () => (
  <svg {...M}><path d="M6.6 9h10.8l-1.3 11.2H7.9L6.6 9Z" /><path d="M7.2 12.6h9.6" /><path d="M12 2.4v4.2" /><path d="M14.4 4.6 12 2.4 9.6 4.6" /></svg>
);

/** 기록 — 시음 노트 */
export function IconNote() {
  return svg(<>
    <path d="M6 3.5h9.5L19 7v13.5H6z" /><path d="M15 3.5V7h3.6" />
    <path d="M9 11h7M9 14.5h7M9 18h4" />
  </>);
}

/** 설정 */
export function IconGear() {
  return svg(<>
    {/* 이 자리에 짧은 방사선 6개를 그렸더니 해(테마 전환)로 읽혀서, 톱니 8개를 몸통에 붙인 윤곽으로 그린다 */}
    <path d="M10.19 5.24L10.55 2.81L13.45 2.81L13.81 5.24A7 7 0 0 1 15.5 5.94L17.47 4.48L19.52 6.53L18.06 8.5A7 7 0 0 1 18.76 10.19L21.19 10.55L21.19 13.45L18.76 13.81A7 7 0 0 1 18.06 15.5L19.52 17.47L17.47 19.52L15.5 18.06A7 7 0 0 1 13.81 18.76L13.45 21.19L10.55 21.19L10.19 18.76A7 7 0 0 1 8.5 18.06L6.53 19.52L4.48 17.47L5.94 15.5A7 7 0 0 1 5.24 13.81L2.81 13.45L2.81 10.55L5.24 10.19A7 7 0 0 1 5.94 8.5L4.48 6.53L6.53 4.48L8.5 5.94A7 7 0 0 1 10.19 5.24Z" />
    <circle cx="12" cy="12" r="3" />
  </>);
}

/** 필터 — 깔때기 */
export function IconFilter() {
  return svg(<><path d="M4 5h16l-6.2 7.4V19l-3.6-1.8v-4.8z" /></>);
}
