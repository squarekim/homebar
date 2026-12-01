/**
 * 화면에 보이는 재료 이름 — 저장 이름(재고·기록의 키)은 그대로 두고 보이는 글자만 바꾼다.
 * '레몬라임 소다(스프라이트/세븐업)'는 한국에서 '사이다'로 부르므로 그 말을 앞에 둔다.
 */
const SHOWN_AS: Record<string, string> = { '레몬라임 소다(스프라이트/세븐업)': '사이다(레몬라임 소다)' };
export const shownAs = (name: string): string => SHOWN_AS[name] ?? name;
