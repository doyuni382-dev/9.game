# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

A Korean-language (한국어) multiple-choice quiz game ("퀴즈 챌린지") built as a static, dependency-free vanilla JS/HTML/CSS app — no build step, no package manager, no test framework. Open `index.html` directly in a browser (or serve statically) to run it.

## Architecture

Three plain files loaded directly by `index.html`, in this order:

- `questions.js` — defines the global `QUESTIONS` array (currently 80 hardcoded question objects, 20 each across 4 categories: 한국사/과학/지리/상식). Each question has `{ id, category, difficulty ("easy"/"medium"/"hard"), question, options[4], correctAnswer (index), explanation }`.
- `app.js` — game logic and DOM wiring. Two small classes hold cross-cutting concerns — `ScoreManager` (per-run score/streak/bonus calculation) and `LocalDataManager` (all `localStorage` access: `gameHistory`, best score, leaderboard queries, aggregate stats) — instantiated once (`scoreManager`, `localDataManager`). Everything else is flat top-level functions operating on a single `state` object (`mode`, `category`, `difficulty`, `questions`, `currentIndex`, `correctCount`, `answered`, `paused`, `timeLimit`, `hintsRemaining`, `categoryStats`, etc.), e.g. `initGame`, `loadQuestion`, `handleAnswer`, `showFeedback`, `nextQuestion`, `endGame`, `renderLeaderboard`, `renderStats`, called via DOM event listeners bound at the bottom of the file.
- `style.css` — all styling, no preprocessor. Includes CSS custom-property theming (`:root[data-theme="dark"]`), `@keyframes` animations (`fadeInUp`, `pop`, `shake`, `pulse`), and a `prefers-reduced-motion` override.

The UI is five `<section class="screen">` panels in `index.html` (`start-screen`, `quiz-screen`, `result-screen`, `leaderboard-screen`, `stats-screen`) toggled via the `.active` class through `showScreen()` — there is no router or framework. The core loop is still linear (start → sequential questions → result), with the leaderboard/stats screens reachable as side branches from the start screen and looping back to it.

## Development workflow

There is no build/lint/test tooling in this repo. To verify a change, open `index.html` in a browser and play through the flow manually (start → answer each question type including correct/incorrect → confirm progress bar/score/result screen update correctly).

## Adding or editing questions

Follow `pros/4.pro.md` (문제 교차 검증 가이드라인) when writing or editing quiz questions:
- Ensure exactly one unambiguous correct answer; if multiple interpretations are possible, state the qualifying condition (e.g., "면적 기준", "2024년 기준") in the question text.
- For superlatives ("가장 큰", "최초의" etc.), specify the measurement basis.
- Make time-sensitive or scope-sensitive facts explicit (date, geographic/classification scope).
- Cross-check questionable facts against 2+ sources; for disputed topics, use the mainstream/majority view.

## Roadmap context

`pros/*.pro.md` describes the 3-phase plan this project was built toward. All three phases are now implemented in `app.js`/`index.html`/`style.css`:

1. **1.pro.md** (implemented): core MVP — question loading, answer handling, immediate feedback, result screen.
2. **2.pro.md** (implemented): scoring system (`ScoreManager` — base/time/streak/no-hint bonuses), multiple game modes (`full`/`category`/`speed` with per-question timers via `GAME_MODES`), hints (`useHint`, `HINT_LIMIT`), pause (`togglePause`), combo streaks (`updateStreakDisplay`), per-category result stats.
3. **3.pro.md** (implemented): `LocalDataManager` persists game history/best score to `localStorage` (`gameHistory` key); local leaderboards (`getLeaderboard(scope, category)` — `daily`/`weekly`/`allTime`/`byCategory`, top 10 via `.slice(0, 10)`) with a dedicated `leaderboard-screen`; a `stats-screen` dashboard (play count, best score, avg accuracy, per-category accuracy, recent score trend); CSS animations and dark-mode theming (`theme-toggle`, `prefers-color-scheme`, `prefers-reduced-motion`); expanded question pool (20 per category, 80 total); difficulty selection (`difficulty-btn`, `easy`/`medium`/`hard`/`all`); sound effects (Web Audio `playTone`, toggleable); share-to-clipboard results (`buildShareText`, `share-btn`).

When extending any of these systems further, keep the existing pattern: small classes for cross-cutting state/persistence concerns (`ScoreManager`, `LocalDataManager`), everything else as flat global functions/state in `app.js`, unless the user asks for a restructure.

퀴즈 문제 교차 검증 가이드라인
모든 문제 작성 시 확인 사항
1. 정답이 하나뿐인가?
- 다른 해석 가능 시 조건 명시 (예: 면적 기준, 2024년 기준)
2. 최상급 표현에 기준이 있는가?
- ‘가장 큰’, ‘최초의’ 등 표현에 측정 기준 명시
3. 시간과 범위가 명확한가?
- 변할 수 있는 정보는 시점 명시
- 지리적, 분류적 범위 한정
4. 교차 검증했는가?
- 의심스러운 정보는 2개 이상 출처 확인
- 논란 있는 내용은 주류 학설 기준
