# 프로젝트 공통 규칙 (Antigravity · Claude Code 공용)

메인 작업자는 **Antigravity(agy)** 다. 공통 규칙과 잔·병 그림 규칙의 원본은 이 파일 하나다.
Antigravity는 이 파일과 `GEMINI.md`를 직접 읽고, Claude Code는 `CLAUDE.md`가 이 파일을 불러와서 읽는다.

## 역할 나누기
- **Antigravity (메인)**: 기획·코드 작성·수정·테스트·커밋, 사용자가 승인한 푸시·배포. 작업 방식은 `GEMINI.md`.
- **Claude Code (보조)**: 기본은 검증 전용. 사용자가 명시적으로 수정·커밋을 지시했고 Antigravity가 동시 작업 중이지 않을 때만 직접 고친다. 자세한 규칙은 `CLAUDE.md`.
- 검증 요청은 `_review/YYYY-MM-DD-request.md`, 결과는 `_review/YYYY-MM-DD-주제.md`에 남긴다. Antigravity는 문제점을 사용자에게 보여 주고, **무엇을 고칠지는 사용자가 정한다.**
- 검사가 진행 중인 파일은 수정하지 않는다.

## 공통
- 답변·보고는 한국어로.
- `.env*` 파일은 읽지도, 출력하지도, 커밋하지도 않는다.
- 개발 서버는 `localhost`에서만 띄운다. 배포는 사용자가 요청할 때만.
- 사실·수치(도수·레시피)는 출처가 있는 것만 쓴다. 레시피 기준은 IBA 원문.
- 잔·병 그림 규칙은 이 파일 아래쪽(Cocktail visuals · Bottle visuals)에 있다. 검증할 때도 그 기준으로 본다.
- 할 일·지난 기록: `docs/TODO.md`.

## 폴더
- `app/` 웹앱 (Vite + React + TS). `app/src/data/seed.ts`는 손으로 고치지 않고 `app/scripts/*.mjs`로 고친다.
- `error/`는 커밋하지 않는 버그 캡처.
- 공개 사이트: https://homebar.squareone.workers.dev/ (main 합치면 Cloudflare가 `npm run build:public`으로 배포)

## Cocktail visuals

- Treat `app/src/data/drinkVisual.ts` and `app/src/ui/components/GlassArt.tsx` as one cocktail visual feature. Review both when changing visual rules or rendering.
- Keep GlassArt's public props limited to `cocktail: Cocktail` and optional `size: number`.
- Derive visuals deterministically from recipe data; never use photos, external image URLs, randomness, or time-dependent decoration. Illustrations bundled with the app (imported from `app/src/assets/glass/`, never fetched from a URL) are allowed.
- Glasses, ice and garnishes may be drawn from those bundled illustrations. Each glass kind has two layers made from one source image: the glass with its ice, and a liquid mask. The source images are generated with the liquid painted in pure magenta `#FF00FF`; keep the step that splits them into layers as a script in the repo so the assets can be rebuilt.
- `drinkColor` mixes ingredient colours the way dyes mix in a liquid: per-channel absorbance (−ln of the colour) adds by volume share × tinting strength (Beer–Lambert), so blue curaçao with pineapple turns aqua instead of a grey RGB average. Cream, milk, coconut cream and egg white do not tint; they whiten the result at the end. Layer bands use the ingredient's own table colour.
- The liquid colour always comes from `drinkColor`; never bake a drink colour into an illustration. GlassArt tints the liquid mask with it, so two cocktails in the same glass differ only by their data.
- Layered drinks take their colours from `liquidLayers` (same colour table, per ingredient): `Layer` stacks ingredients bottom-up in recipe order with hard edges, grenadine sinks into a bottom gradient, crème de mûre or cassis bleeds down from the top, and the ingredient a recipe floats tints the top and fades down into the drink, except cream, which sits as a crisp layer. Draw every crisp edge as the front arc of an ellipse that follows the glass width at that height (the `profile` in glassAssets.ts) and the surface's perspective, so layers never cut across the glass as a flat line. Look for a floated ingredient only when the method says Float; without that mark only cream on an unshaken drink floats. Keep every band at least 15% of the liquid depth (20% for a float) so it reads at 44px. Fix a missing Float mark in the seed through a script with the IBA wording as the source.
- Stack the layers in this order: ground shadow, liquid, in-drink slices (highball only), bubbles, foam and dust, picks and sprigs (so they read as standing inside the glass), glass and ice, rim-edge fruit, then the salt or sugar rim. Foam, bubbles, rims, dust and the shadow stay drawn in code.
- `scripts/glass_assets.py` writes the images to `app/src/assets/glass/` and their positions to `app/src/ui/components/glassAssets.ts`; regenerate both together and never edit the generated file by hand. The GPT originals live in the Drive folder named in the script header, not in the repo.
- `glassOf` uses the glass written in the recipe data (`gl`, taken from the IBA page by `scripts/alignIbaGlassGarnish.mjs`) before its own rules; the rules only decide recipes without one.
- Garnished glasses are drawn as one illustration when the recipe's rim fruit and pick combination is on the combo list: the glass, its ice and the garnish come from a single GPT or Gemini edit of that glass's original (liquid still pure magenta), so the garnish's overlap with the glass (fruit seen through the wall, the rim cutting into a wedge, a pick dipping into the drink) is drawn, not composited. `scripts/combo_assets.py` splits each combo image into a glass layer and a liquid mask with the same split as the glasses (keeping the glass at its exact base position and scale) and writes `comboAssets.ts`; `comboKey` in drinkVisual.ts picks the image, so the drink colour still comes only from `drinkColor`. Combo keys are the glass kind plus the sorted rim fruit and pick parts; a single lemon, lime or orange piece is drawn as lemon and recoloured by the script, while combos with two different fruits are drawn in their real colours. The combo list, prompts and originals live in the Drive doc '가니시 통그림 — GPT·제미나이 프롬프트'.
- Recipes whose combination is not on the list fall back to sprite placement: peel, wedge and wheel sit on the rim edge (a wheel sits slit onto the rim, partly inside it, not floating outside the glass); cherry, olive, onion, berry and candied ginger go on a pick, stood up about 22° from vertical with the fruit just above the rim and the stick continued in code down into the drink (drawn under the glass so it shows through it), leaning away from a rim fruit when there is one; mint and celery stand up above the glass; only lemon, lime or orange slices in a highball go inside the drink; salt and sugar are a rim crust; nutmeg is surface dust.
- Keep recipe interpretation in drinkVisual.ts and rendering in GlassArt.tsx. Exclude optional ingredients from texture calculations. Render the bubbles and foam returned by visualEffectOf.
- Preserve all ten glass kinds (coupe, martini, highball, rocks, flute, hurricane, shot, mug, and the wine glass as `wine` without ice and `wineice` with ice, since ice is part of the image) and thirteen garnish kinds (lemon, lime, orange, cherry, olive, mint, pineapple, berry, celery, onion, ginger, dust, rim).
- Use an 80×80 viewBox. Every glass kind must provide its glass and liquid images plus a box, surface ellipse, rim ellipse, liquid bottom and liquid width profile (the anchors for foam, bubbles, garnish and layer edges). Ice is part of the glass image. Keep the liquid, glass, ground shadow and ice readable at 44px on both the dark and light themes.
- Namespace every SVG clipPath, gradient, and filter ID with React useId() so multiple instances can coexist.
- Do not change ingredient ownership or cocktail availability logic as part of visual work.
- Today's 랜덤 추천 (`app/src/ui/pages/TodayEditorial.tsx` + `app/src/services/pickService.ts`) draws a random winner among the cocktails you can make right now. That randomness chooses which drink is offered; it is outside the visual rules, and the glasses themselves are still drawn deterministically from recipe data.
- After changes, run `npm test` and `npm run build` from `app`.

## Bottle visuals

- Treat `app/src/data/bottleVisual.ts` and `app/src/ui/components/BottleArt.tsx` as the same feature for bottles, and follow every rule above: 80×80 viewBox, useId-namespaced IDs, no photos or randomness, representation only — never judgment.
- Derive the bottle shape from `whiskyClass` origin and type, falling back to `bottleKind`. Derive the liquid color from the spirit kind, then pull it toward the cask (sherry/PX redder, virgin oak deeper).
- The public build replaces `whiskyClassSeed` with an empty record because owning a bottle is personal data, so every bottle rule must still produce a sane result with `whiskyClass` undefined.
- Bottles are drawn in lists and in the whisky detail sheet; a whisky recommended in Today's lead spot is served as a glass instead (`NeatPour`), because that spot invites you to drink it; on the wide PC home its cask (`CaskArt`) stands beside the glass so different whiskies stay distinguishable. Keep glass geometry in GlassArt.tsx only.
- Whiskies are drawn as oak casks instead (`app/src/data/caskVisual.ts` + `app/src/ui/components/CaskArt.tsx`, same rules); other spirits keep the bottle. The cask lies on its side with the head facing front-right; the body takes the first cask's wood colour and the head boards are split into one band per cask (up to four), smoke appears only when the spec says 피티드, and the head shows the label age or `CS` only from 56px up.
- The cask is a bundled illustration (Gemini original, split by `scripts/cask_assets.py` into `app/src/assets/cask/` and `caskAssets.ts`): the body mask takes the first cask's wood colour, the head mask is cut into one vertical band per cask, and a shade layer keeps the hoops, bung and wood shading. Smoke and the age/CS text stay drawn in code. Flavour objects beside the cask come only from the words in a sourced tasting note (the maker's official note, or failing that a named drinks publication's note) and appear only at detail size (96px and up); never from estimated flavour values. A note from a publication is titled 테이스팅 노트 and marked 매체 정리 (`makerNoteSource.ts`).
