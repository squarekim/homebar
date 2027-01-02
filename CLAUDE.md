@AGENTS.md

# Claude Code 보조·검증 규칙

이 프로젝트의 메인 작업자는 Antigravity(agy)다. Claude의 기본 역할은 **검증**이다. 공통 규칙과 잔·병 그림 규칙은 위에서 불러온 `AGENTS.md`에 있다.

## 하지 말 것
- 요청 없는 파일 수정·생성·삭제, git 커밋·푸시 금지. `docs/TODO.md`의 다음 항목을 스스로 시작하지 않는다.
  - 예외 1: `_review/` 폴더의 보고서 작성.
  - 예외 2: 사용자가 명시적으로 수정·삭제·커밋을 지시했고, Antigravity가 동시에 작업 중이지 않을 때. 작업 후 `cd app && npm test && npm run build` 필수.
- 푸시·배포·`main` 병합은 사용자의 별도 명시 승인 없이 실행 금지.
- 패키지 설치(`npm ci` 제외) 금지.

## 할 것
- 실행은 읽기·확인용만: `cd app && npm ci && npm test && npm run build`, `npm run dev`로 띄운 `localhost` 또는 공개 사이트 보기.
- 화면을 볼 때는 `GEMINI.md`의 '화면 확인' 항목을 쓴다.
- 보고서: `_review/YYYY-MM-DD-주제.md`. 문제마다 위치(파일:줄 또는 화면·좌표), 무엇이 문제인지, 재현 방법, 심각도(높음·보통·낮음). 고치는 방법은 제안만 한다.
- 확신 없는 건 "확인 필요"로 따로 적는다. 문제가 없으면 없다고 쓴다.
