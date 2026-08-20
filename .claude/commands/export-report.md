---
description: 선생님 모드 학생 성적을 인쇄/공유용 리포트 화면(teacher_report.html)으로 만들고, CSV 또는 PDF 파일로 저장하는 기능을 구현합니다.
---

`/teacher-dashboard`(선생님 모드 화면, `LocalDataManager.getTeacherRoster()`)가 먼저 구현되어 있다고 가정한다. 이 명령은 그 로스터 데이터를 별도의 인쇄용 정적 페이지로 내보내고, 그 페이지에서 CSV 또는 PDF로 저장할 수 있게 한다.

아래 단계를 순서대로 진행하고, 각 단계의 검증을 통과해야 다음으로 넘어간다. 검증 실패 시 즉시 중단하고 무엇이 실패했는지 보고해라.

## 1단계 — 사전 확인

`app.js`에서 `LocalDataManager.getTeacherRoster()`와 `index.html`의 `teacher-screen`이 실제로 존재하는지 확인한다.

**검증**: 없으면, 먼저 `/teacher-dashboard`를 실행해야 한다고 안내하고 중단한다.

## 2단계 — 리포트 페이지 (`teacher_report.html`) 생성

프로젝트 루트에 `teacher_report.html`을 새 파일로 만든다. 이 프로젝트는 빌드 도구가 없는 정적 사이트이므로, 이 파일도 `index.html`과 마찬가지로 외부 의존성 없이 완전히 독립적으로 동작해야 한다 — `app.js`를 `<script>`로 불러오지 않는다(그 파일 하단의 DOM 바인딩 코드가 `teacher_report.html`에는 없는 요소를 참조해 오류를 낼 수 있기 때문). 대신 이 페이지 안에 자체 `<script>`를 두고:

- `localStorage`에서 `gameHistory`와 `teacherImportedRecords` 키를 직접 읽는다(= `LocalDataManager`가 쓰는 것과 동일한 키).
- `app.js`의 `LocalDataManager.getTeacherRoster()`와 동일한 집계 규칙(학생별 그룹핑, `playCount`/`bestScore`/`avgAccuracy`/`lastPlayed` 계산, `studentName` 없으면 `"이름 미상"`)을 그대로 복제해 사용한다. 로직이 두 곳에 있게 되는 점을 파일 상단 주석 한 줄로 명시한다(예: "app.js의 getTeacherRoster()와 동일한 규칙을 이 페이지에서 독립적으로 재계산함 — index.html/app.js를 불러오지 않는 정적 리포트 페이지이기 때문").
- URL 쿼리 파라미터 `?category=`를 읽어 카테고리 필터로 사용한다(없거나 `all`이면 전체).

페이지 내용:
- 제목 "퀴즈 챌린지 — 학생 성적 리포트", 생성 시각(`new Date().toLocaleString("ko-KR")`), 적용된 카테고리 필터 표시.
- 로스터 데이터를 표로 렌더링한다: 이름 / 플레이 횟수 / 최고 점수 / 평균 정답률 / 마지막 플레이. (`getTeacherRoster()`가 `grade` 필드를 반환한다면 등급 열도 포함한다.)
- 로스터가 비어 있으면 표 대신 안내 문구를 보여준다.
- 버튼 두 개: `id="download-csv-btn"`(CSV로 저장), `id="print-pdf-btn"`(PDF로 저장).
- `index.html`로 돌아가는 링크(`<a href="index.html">`)를 둔다.

`teacher_report.html`은 `index.html`과 통일감 있는 최소한의 인라인 스타일(또는 `<style>` 블록)을 사용하고, 다크모드/애니메이션 등 게임 화면 전용 스타일(`style.css`)에 종속되지 않는, 인쇄에 적합한 담백한 레이아웃(흰 배경, 검은 텍스트, 표 테두리)으로 만든다.

## 3단계 — CSV 저장 기능

`download-csv-btn` 클릭 시:
- 현재 렌더링된 로스터 배열을 CSV 문자열로 변환한다(헤더 행 포함, 필드 내 쉼표/줄바꿈/큰따옴표는 CSV 규칙에 맞게 큰따옴표로 감싸 이스케이프).
- 한글이 엑셀에서 깨지지 않도록 UTF-8 BOM(`﻿`)을 CSV 문자열 앞에 붙인다.
- `Blob`(`type: "text/csv;charset=utf-8"`)과 임시 `<a download>`로 파일을 저장한다. 파일명은 `quiz-teacher-report-{YYYYMMDD}.csv` 형식(카테고리 필터가 있으면 `-{카테고리}` 포함, 파일명에 쓸 수 없는 문자는 안전한 문자로 치환).
- 로스터가 비어 있으면 저장하지 않고 알림으로 안내한다.

## 4단계 — PDF 저장 기능

이 프로젝트는 서버/PDF 라이브러리가 없으므로, 브라우저 내장 인쇄 기능을 이용한다:
- `print-pdf-btn` 클릭 시 `window.print()`를 호출한다(사용자가 인쇄 대화상자에서 "PDF로 저장"을 선택하도록 버튼 옆에 안내 문구를 둔다: "인쇄 대화상자에서 '대상'을 PDF로 저장으로 선택하세요").
- `@media print` 스타일을 추가해 인쇄 시 두 버튼과 "index.html로 돌아가기" 링크는 숨기고, 표만 깔끔하게 출력되게 한다.

## 5단계 — 선생님 모드 화면 연동 (`index.html`, `app.js`)

`teacher-screen`의 `teacher-toolbar`에 버튼을 추가한다:

```html
<button type="button" class="btn-secondary" id="export-report-btn">🖨 리포트로 내보내기</button>
```

`app.js`에서 `export-report-btn` 클릭 시 `teacher_report.html`을 새 탭으로 연다. 현재 선택된 카테고리 필터(`teacherCategoryFilterValue`)를 쿼리 파라미터로 넘긴다:

```js
exportReportBtn.addEventListener("click", () => {
  const url =
    teacherCategoryFilterValue === "all"
      ? "teacher_report.html"
      : `teacher_report.html?category=${encodeURIComponent(teacherCategoryFilterValue)}`;
  window.open(url, "_blank");
});
```

## 6단계 — 검증

코드 리딩과 정적 추적으로 다음을 확인한다:
- `teacher_report.html`을 `index.html`과 별개로 직접 브라우저에서 열었을 때(즉 게임을 한 번도 플레이하지 않은 상태에서도) 스크립트 오류 없이 로드되는가.
- `localStorage`에 `gameHistory`/`teacherImportedRecords`가 없을 때 빈 상태 문구가 표시되고 오류가 나지 않는가.
- `?category=` 쿼리 파라미터가 실제로 필터링 결과에 반영되는가.
- CSV 다운로드: 쉼표·줄바꿈·큰따옴표가 포함된 학생 이름이 있어도 CSV 파싱이 깨지지 않는가. 엑셀에서 열었을 때 한글이 깨지지 않는가(BOM 확인).
- 로스터가 비어 있을 때 CSV 저장 버튼을 눌러도 빈 파일이 만들어지지 않는가.
- `@media print` 규칙에 따라 인쇄 미리보기에서 버튼/링크가 사라지고 표만 남는가.
- 선생님 모드 화면에서 카테고리 필터를 바꾼 뒤 "리포트로 내보내기"를 누르면, 새 탭의 리포트에도 같은 필터가 적용되는가.
- `teacher_report.html`이 `app.js`를 불러오지 않아 `index.html`의 DOM 바인딩 코드와 충돌하지 않는가.

**검증 실패 시**: 방금 추가/수정한 내용을 되돌리고 무엇이 왜 실패했는지 구체적으로 보고한 뒤 중단한다.

## 7단계 — 보고

다음을 보고해라:
1. 새로 만든 파일(`teacher_report.html`)과 수정한 파일(`index.html`, `app.js`)의 변경 위치.
2. CSV 파일 스키마(열 순서)와 파일명 규칙.
3. PDF 저장이 브라우저 인쇄 기능에 의존한다는 점과 그 이유(별도 PDF 라이브러리를 추가하지 않기 위함).
4. 6단계 검증 결과.
5. `getTeacherRoster()` 집계 로직이 `app.js`와 `teacher_report.html` 두 곳에 존재하게 되는 트레이드오프(정적 리포트 페이지를 의존성 없이 유지하기 위한 의도된 중복임을 안내).
