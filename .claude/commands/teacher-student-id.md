---
description: 게임 시작 전 학생 이름을 입력받아 gameHistory 기록에 studentName으로 저장합니다.
---

선생님 모드(여러 학생 성적 비교)의 첫 단계로, 각 플레이 기록이 "누구의 기록인지" 알 수 있도록 학생 이름 입력 기능을 추가한다. 아래 단계를 순서대로 진행하고, 각 단계의 검증을 통과해야 다음으로 넘어간다. 검증 실패 시 즉시 중단하고 무엇이 실패했는지 보고해라.

## 1단계 — 현재 구조 확인

`index.html`의 `start-screen` 섹션과 `app.js`의 `state` 객체, `initGame()`, `endGame()`, `localDataManager.saveGameResult()` 호출부를 읽어 다음을 파악한다:
- `start-screen`에 학생 이름 입력 UI가 이미 있는지.
- `state`에 학생 식별 관련 필드가 있는지.
- `endGame()`이 `saveGameResult()`에 넘기는 필드 목록.

**검증**: 이미 이름 입력 기능이 존재하면 그 사실을 보고하고 중복 구현 없이 중단한다.

## 2단계 — UI 추가 (`index.html`)

`start-screen` 안, `<h1>퀴즈 챌린지</h1>`와 `<p class="subtitle">` 바로 다음(모드 선택 이전)에 이름 입력 영역을 추가한다:

```html
<div class="student-name-field">
  <label for="student-name-input">이름 (선생님 모드용, 선택)</label>
  <input type="text" id="student-name-input" class="student-name-input" placeholder="이름을 입력하세요" maxlength="20" autocomplete="off" />
</div>
```

기존 컴포넌트(`mode-select`, `category-select` 등)와 시각적으로 일관되도록 `style.css`에 `.student-name-field`, `.student-name-input` 스타일을 추가한다. 다크모드(`:root[data-theme="dark"]`)에서도 기존 CSS 커스텀 프로퍼티를 그대로 사용해 색이 깨지지 않게 한다.

## 3단계 — 로직 연결 (`app.js`)

- `studentNameInput` DOM 참조를 다른 DOM 참조들과 같은 위치에 추가한다.
- `state`에 `studentName: ""` 필드를 추가한다.
- `initGame()` 시작 부분에서 `state.studentName = studentNameInput.value.trim() || "이름 미상"`으로 설정한다.
- 입력값을 다음 플레이에도 편하게 이어 쓸 수 있도록, `input`의 `change`(또는 `blur`) 시점에 `localStorage.setItem("lastStudentName", value)`로 저장하고, 페이지 로드 시 있으면 `student-name-input.value`에 채워 넣는다. 이 저장은 `try/catch`로 감싸 `localStorage` 접근 실패(프라이빗 모드 등) 시 조용히 무시한다(기존 `saveGameResult()`의 패턴을 따른다).
- `endGame()`의 `localDataManager.saveGameResult({...})` 호출에 `studentName: state.studentName` 필드를 추가한다.

## 4단계 — 검증

수정 후 다음을 코드 리딩으로 확인한다:
- 이름을 입력하지 않고 게임을 끝까지 진행해도 에러 없이 `"이름 미상"`으로 저장되는가.
- 이름을 입력한 경우 `gameHistory`에 저장되는 각 항목에 정확히 그 문자열이 `studentName`으로 들어가는가.
- 기존에 저장된(마이그레이션 이전) `gameHistory` 항목에는 `studentName` 필드가 없을 수 있다는 점을 후속 단계(`/teacher-export-import`, `/teacher-dashboard`)가 고려해야 한다는 점을 메모해 보고에 남긴다(이 항목들은 소비하는 쪽에서 "이름 미상"으로 취급해야 한다).
- `index.html`이 여전히 유효한 마크업이고, 새 입력 필드가 `게임 시작` 버튼 활성화 로직(`updateStartButton()`)에 영향을 주지 않는가(이름은 선택 입력이므로 시작 버튼 활성화 조건에 포함시키지 않는다).

**검증 실패 시**: 방금 추가/수정한 내용을 되돌리고 무엇이 왜 실패했는지 구체적으로 보고한 뒤 중단한다.

## 5단계 — 보고

다음을 보고해라:
1. 수정한 파일과 각 파일에서 변경한 위치(대략적인 줄/함수명).
2. 4단계 검증 결과.
3. 후속 단계(`/teacher-export-import`, `/teacher-dashboard`)가 알아야 할 사항: `studentName` 필드명, 기본값(`"이름 미상"`), 기존 데이터 호환성 이슈.
