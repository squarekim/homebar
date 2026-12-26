# 프로젝트 공통 규칙 (Claude Code · Antigravity 공용)

Claude Code는 CLAUDE.md에서, Antigravity는 이 파일을 직접 읽는다.

## 역할 나누기
- **Claude (Claude Code)**: 기획·코드 작성·수정·배포.
- **Gemini (Antigravity)**: 기본은 검증 전용. 단, 사용자가 명시적으로 수정·삭제·커밋을 지시했고 Claude가 동시 작업 중이지 않을 때만 예외적으로 허용(자세한 규칙은 GEMINI.md).
- 검증 결과는 `_review/YYYY-MM-DD-주제.md`에 남긴다. Claude는 문제점을 사용자에게 보여 주고, **무엇을 고칠지는 사용자가 정한다.**
- 검사가 진행 중인 파일은 수정하지 않는다.

## 공통
- 답변·보고는 한국어로.
- `.env*` 파일은 읽지도, 출력하지도, 커밋하지도 않는다.
- 개발 서버는 `localhost`에서만 띄운다. 배포는 사용자가 요청할 때만.
- 사실·수치(도수·레시피)는 출처가 있는 것만 쓴다. 레시피 기준은 IBA 원문.
- 잔·병 그림 규칙은 `CLAUDE.md`에 있다. 검증할 때도 그 기준으로 본다.
- 할 일·지난 기록: `docs/TODO.md`.

## 폴더
- `app/` 웹앱 (Vite + React + TS). `app/src/data/seed.ts`는 손으로 고치지 않고 `app/scripts/*.mjs`로 고친다.
- `legacy/`, `error/`는 커밋하지 않는 옛 자료·버그 캡처.
- 공개 사이트: https://homebar.squareone.workers.dev/ (main 합치면 Cloudflare가 `npm run build:public`으로 배포)
