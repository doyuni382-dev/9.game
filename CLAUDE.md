# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

A Korean-language (한국어) multiple-choice quiz game ("퀴즈 챌린지") built as a static, dependency-free vanilla JS/HTML/CSS app — no build step, no package manager, no test framework. Open `index.html` directly in a browser (or serve statically) to run it.

## Architecture

Three plain files loaded directly by `index.html`, in this order:

- `questions.js` — defines the global `QUESTIONS` array (currently 40 hardcoded question objects, 10 each across 4 categories: 한국사/과학/지리/상식). Each question has `{ id, category, difficulty, question, options[4], correctAnswer (index), explanation }`.
- `app.js` — all game logic and DOM wiring, driven by a single `state` object (`questions`, `currentIndex`, `correctCount`, `answered`). No modules/classes — flat top-level functions (`initGame`, `loadQuestion`, `handleAnswer`, `showFeedback`, `nextQuestion`, `endGame`) called via DOM event listeners bound at the bottom of the file.
- `style.css` — all styling, no preprocessor.

The UI is three `<section class="screen">` panels in `index.html` (`start-screen`, `quiz-screen`, `result-screen`) toggled via the `.active` class through `showScreen()` — there is no router or framework, just a linear state machine: start → sequential questions → result.

## Development workflow

There is no build/lint/test tooling in this repo. To verify a change, open `index.html` in a browser and play through the flow manually (start → answer each question type including correct/incorrect → confirm progress bar/score/result screen update correctly).

## Adding or editing questions

Follow `pros/4.pro.md` (문제 교차 검증 가이드라인) when writing or editing quiz questions:
- Ensure exactly one unambiguous correct answer; if multiple interpretations are possible, state the qualifying condition (e.g., "면적 기준", "2024년 기준") in the question text.
- For superlatives ("가장 큰", "최초의" etc.), specify the measurement basis.
- Make time-sensitive or scope-sensitive facts explicit (date, geographic/classification scope).
- Cross-check questionable facts against 2+ sources; for disputed topics, use the mainstream/majority view.

## Roadmap context

`pros/*.pro.md` describes a 3-phase plan this project is being built toward (current code implements only Phase 1):

1. **1.pro.md** (implemented): core MVP — question loading, answer handling, immediate feedback, result screen.
2. **2.pro.md** (not yet implemented): scoring system (`ScoreManager`, time/streak/no-hint bonuses), multiple game modes (full/category/speed with timers), hints, pause, combo streaks, per-category result stats.
3. **3.pro.md** (not yet implemented): `localStorage`-backed game history and best score, local leaderboards (daily/weekly/all-time/by-category), stats/progress dashboard, CSS animations, responsive/dark-mode/accessibility polish, expanded question pool (20+ per category), difficulty selection, sound effects, share-to-clipboard results.

When implementing features from phase 2 or 3, keep the existing pattern of plain global functions/state in `app.js` unless the user asks for a restructure (e.g., introducing real classes/modules as sketched in the `.pro.md` files).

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
