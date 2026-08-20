---
description: 여러 학생의 성적을 표로 비교하는 "선생님 모드" 화면(teacher-screen)을 구현합니다.
---

`/teacher-student-id`(학생 이름 저장)와 `/teacher-export-import`(가져오기/내보내기, `teacherImportedRecords` 저장, `getImportedRecords()`/`clearImportedRecords()`/`importRecords()` 메서드)가 먼저 구현되어 있다고 가정한다. 이 명령은 그 위에서 실제로 "여러 학생 성적을 한눈에 보고 비교"하는 화면을 만든다.

아래 단계를 순서대로 진행하고, 각 단계의 검증을 통과해야 다음으로 넘어간다. 검증 실패 시 즉시 중단하고 무엇이 실패했는지 보고해라.

## 1단계 — 사전 확인

`app.js`에서 `getImportedRecords()`, `clearImportedRecords()`, `importRecords()`, `import-records-input`이 실제로 존재하는지 확인한다.

**검증**: 하나라도 없으면, 먼저 `/teacher-export-import`를 실행해야 한다고 안내하고 중단한다.

## 2단계 — 화면 추가 (`index.html`)

기존 5개 화면(`start-screen`/`quiz-screen`/`result-screen`/`leaderboard-screen`/`stats-screen`)과 같은 패턴으로 `teacher-screen`을 추가한다(`stats-screen` 뒤, `</div>` 앞):

```html
<!-- 선생님 모드 화면 -->
<section id="teacher-screen" class="screen">
  <h1>🧑‍🏫 선생님 모드</h1>

  <div class="teacher-toolbar">
    <button type="button" class="btn-secondary" id="import-records-btn">📥 학생 기록 가져오기</button>
    <button type="button" class="btn-secondary" id="clear-imported-btn">🗑 가져온 기록 초기화</button>
  </div>

  <div class="teacher-filters">
    <label for="teacher-category-filter">카테고리 필터</label>
    <select id="teacher-category-filter">
      <option value="all">전체</option>
      <option value="한국사">한국사</option>
      <option value="과학">과학</option>
      <option value="지리">지리</option>
      <option value="상식">상식</option>
    </select>
  </div>

  <table class="teacher-table" id="teacher-table">
    <thead>
      <tr>
        <th data-sort="studentName">이름</th>
        <th data-sort="playCount">플레이 횟수</th>
        <th data-sort="bestScore">최고 점수</th>
        <th data-sort="grade">등급</th>
        <th data-sort="avgAccuracy">평균 정답률</th>
        <th data-sort="lastPlayed">마지막 플레이</th>
      </tr>
    </thead>
    <tbody id="teacher-table-body"></tbody>
  </table>
  <p class="empty-message hidden" id="teacher-table-empty">아직 가져온 학생 기록이 없습니다. "학생 기록 가져오기"로 JSON 파일을 불러오세요.</p>

  <button type="button" class="btn-primary" id="teacher-back-btn">시작 화면으로</button>
</section>
```

`start-screen`의 `nav-links`에 진입 버튼을 추가한다:

```html
<button id="open-teacher-btn" type="button" class="btn-secondary">🧑‍🏫 선생님 모드</button>
```

`/teacher-export-import`에서 만든 `<input type="file" id="import-records-input" ... class="hidden" />`는 이 화면 안(`teacher-toolbar` 근처)으로 옮기거나 그대로 두고, `import-records-btn` 클릭 시 `import-records-input.click()`을 트리거하도록 연결한다.

`style.css`에 `.teacher-toolbar`, `.teacher-filters`, `.teacher-table`(헤더 정렬 표시용 커서/hover 포함), `.teacher-table th[data-sort]` 등을 기존 카드/리스트 스타일 및 CSS 커스텀 프로퍼티 기반으로 추가한다. 다크모드에서도 표 테두리/텍스트 대비가 유지되도록 `:root[data-theme="dark"]` 변수만 사용한다(하드코딩된 색상 금지).

등급 배지용으로 `.teacher-grade`(공통, 작은 배지 형태: padding/border-radius/font-weight)와 `.teacher-grade-a`/`.teacher-grade-b`/`.teacher-grade-c`/`.teacher-grade-d`를 추가한다. 색상은 새 변수를 만들지 말고 기존 `--success-bg`/`--success-text`(A), `--accent-soft-bg`/`--accent-dark`(B), `--surface-soft`/`--text-secondary`(C), `--danger-bg`/`--danger-text`(D) 조합을 재사용해 다크모드에서도 대비가 자동으로 유지되게 한다.

## 3단계 — 로직 구현 (`app.js`)

- `screens` 객체에 `teacher: document.getElementById("teacher-screen")`을 추가한다.
- `openTeacherBtn`, `teacherBackBtn` 등 DOM 참조를 추가하고, `open-teacher-btn` 클릭 시 `renderTeacherDashboard()` 호출 후 `showScreen("teacher")`, `teacher-back-btn` 클릭 시 `showScreen("start")`로 연결한다(기존 `openLeaderboardBtn`/`leaderboardBackBtn` 패턴을 그대로 따른다).
- `LocalDataManager`에 `getTeacherRoster()` 메서드를 추가한다. 이 메서드는:
  - `getImportedRecords()`(다른 학생, `/teacher-export-import`에서 가져온 기록)와 현재 기기의 `getGameHistory()`(본인 기록, `studentName`으로 태깅됨)를 합친다.
  - `studentName`(없으면 `"이름 미상"`) 기준으로 그룹핑해, 학생별로 `{ studentName, playCount, bestScore, avgAccuracy, lastPlayed }`를 계산한다. `avgAccuracy`는 해당 학생 기록들의 `accuracy` 평균(반올림), `lastPlayed`는 가장 최근 `timestamp`.
  - 카테고리 필터(`category` 인자, `"all"`이면 무필터)가 주어지면 `mode === "category" && record.category === category`인 기록만 집계 대상으로 한다.
  - **등급(`grade`) 계산**: 위에서 집계한 학생별 결과(필터링된 현재 roster 전체)를 `bestScore` 내림차순으로 정렬해 1부터 시작하는 순위(`rank`)를 매긴다. 전체 학생 수를 `n`이라 할 때 다음 누적 인원수 경계를 `Math.ceil`로 계산한다:
    - `aCount = Math.ceil(n * 0.2)`
    - `bCount = Math.ceil(n * 0.4)`
    - `cCount = Math.ceil(n * 0.7)`
    - `rank <= aCount` → `"A"` (상위 20%)
    - `aCount < rank <= bCount` → `"B"` (상위 40%)
    - `bCount < rank <= cCount` → `"C"` (상위 70%)
    - `rank > cCount` → `"D"` (하위 30%)
    - `bestScore`가 같은 학생은 `getTeacherRoster()` 내부 순서(안정 정렬)를 그대로 유지해 순위를 매긴다(동점자도 각자 고유한 순위를 가지므로 두 학생이 경계에 걸치면 서로 다른 등급을 받을 수 있다 — 이는 의도된 동작이다).
    - 학생이 1명뿐이면 `n=1`이므로 `aCount = 1`이 되어 그 학생은 `"A"`를 받는다.
    - 등급은 각 학생 객체에 `grade` 필드로 포함해 반환한다: `{ studentName, playCount, bestScore, grade, avgAccuracy, lastPlayed }`.
    - 등급은 항상 `bestScore` 기준으로만 계산한다 — 현재 테이블 정렬 기준(`teacherSortKey`)이 다른 컬럼이어도 등급 값 자체는 바뀌지 않는다.
- `renderTeacherDashboard()` 함수를 구현한다: `getTeacherRoster(teacherCategoryFilter)` 결과를 현재 정렬 상태(`teacherSortKey`, 기본 `"bestScore"` 내림차순)에 따라 정렬해 `#teacher-table-body`에 행으로 렌더링한다. `등급` 셀은 `<span class="teacher-grade teacher-grade-{a|b|c|d}">{grade}</span>` 형태로 렌더링한다(소문자 클래스, 표시 텍스트는 대문자). 결과가 없으면 `#teacher-table`을 숨기고 `#teacher-table-empty`를 보여준다.
- 표 헤더(`th[data-sort]`) 클릭 시 해당 키로 정렬하고, 같은 헤더를 다시 클릭하면 오름차순/내림차순을 토글한다. `grade` 컬럼으로 정렬할 때는 등급 문자열(`A`<`B`<`C`<`D`) 순으로 비교하고, 같은 등급 내에서는 `bestScore` 내림차순을 2차 기준으로 사용해 순서가 안정적으로 보이게 한다.
- `#teacher-category-filter` 변경 시 다시 `renderTeacherDashboard()`를 호출한다.
- `clear-imported-btn` 클릭 시 `confirm()`으로 한 번 확인한 뒤 `clearImportedRecords()`를 호출하고 다시 렌더링한다(파괴적 동작이므로 확인 없이 즉시 삭제하지 않는다).
- `import-records-input`의 `change` 이벤트(이미 `/teacher-export-import`에서 구현됨)가 끝난 뒤 현재 화면이 `teacher`이면 `renderTeacherDashboard()`를 다시 호출해 즉시 반영되게 한다.

## 4단계 — 검증

코드 리딩과 정적 추적으로 다음을 확인한다:
- 가져온 기록이 0건일 때 표 대신 빈 상태 메시지가 표시되는가.
- 같은 이름의 기록이 여러 건(여러 번 플레이) 있을 때 한 행으로 올바르게 합산되는가(플레이 횟수, 최고 점수, 평균 정답률 계산이 수식과 일치).
- `studentName`이 없는(마이그레이션 이전) 기록이 섞여 있어도 `"이름 미상"`으로 죽지 않고 표시되는가.
- 정렬 헤더 클릭 시 오름차순/내림차순이 올바르게 토글되는가.
- 카테고리 필터가 `"all"`일 때 전체 모드(`full`/`speed`) 기록도 누락 없이 포함되는가.
- `screens` 객체와 `showScreen()` 흐름에 `teacher`가 정상적으로 편입되어, 다른 화면과의 전환에 부작용이 없는가.
- `index.html`이 유효한 마크업을 유지하는가.
- 등급 경계가 `Math.ceil(n * 비율)` 규칙과 정확히 일치하는가(예: `n=10`이면 `A`는 상위 2명, `B`는 3~4위, `C`는 5~7위, `D`는 8~10위).
- 학생이 1명뿐일 때도 예외 없이 `"A"`를 받는가.
- `bestScore`가 동일한 학생들이 등급 경계에 걸쳐 있어도(예: 경계 바로 위/아래 순위) 에러 없이 각자 순위에 따라 등급이 매겨지는가.
- 카테고리 필터를 바꿔 population(`n`)이 달라지면 등급도 그 필터링된 집단 기준으로 다시 계산되는가(예: 전체 모드에서 A였던 학생이 카테고리 필터 적용 후에는 B가 될 수 있음).
- `grade` 컬럼 헤더 클릭 시 등급 순(`A`→`B`→`C`→`D` 또는 역순)으로 정렬되는가.

**검증 실패 시**: 방금 추가/수정한 내용을 되돌리고 무엇이 왜 실패했는지 구체적으로 보고한 뒤 중단한다.

## 5단계 — 보고

다음을 보고해라:
1. 수정한 파일과 변경 위치(추가한 함수/메서드/DOM 요소 목록).
2. `getTeacherRoster()`의 집계 규칙 요약(등급 산정 기준 포함: `bestScore` 상대평가, 상위 20%/40%/70%/하위 30% 경계).
3. 4단계 검증 결과.
4. 남은 개선 여지(예: CSV 내보내기, 학생별 상세 보기 등, 이번 범위에는 포함하지 않음)를 짚어준다. CSV/PDF로 성적을 내보내려면 `/export-report`를 이어서 실행하도록 안내한다.
