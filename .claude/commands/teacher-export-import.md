---
description: 학생 기록을 JSON 파일로 내보내고, 교사 화면에서 여러 학생의 파일을 가져와 누적 저장하는 기능을 구현합니다.
---

이 앱은 백엔드가 없는 정적 페이지이므로, 여러 학생(=여러 브라우저/기기)의 기록을 한 화면에 모으려면 "내보내기(export) → 가져오기(import)" 방식이 필요하다. `/teacher-student-id`가 먼저 실행되어 `gameHistory`의 각 항목에 `studentName` 필드가 저장된다고 가정한다(없다면 `"이름 미상"`으로 취급).

아래 단계를 순서대로 진행하고, 각 단계의 검증을 통과해야 다음으로 넘어간다. 검증 실패 시 즉시 중단하고 무엇이 실패했는지 보고해라.

## 1단계 — 사전 확인

`app.js`의 `LocalDataManager` 클래스와 `gameHistory` 관련 코드를 읽어, `studentName` 필드 저장이 이미 되어 있는지 확인한다.

**검증**: `studentName` 필드가 없으면(즉 `/teacher-student-id`가 아직 적용되지 않았으면) 그 사실을 알리고, 먼저 `/teacher-student-id`를 실행해야 한다고 안내한 뒤 중단한다.

## 2단계 — 내보내기(export) 기능 (학생용)

`index.html`의 `start-screen` > `nav-links` 안에 버튼을 추가한다:

```html
<button id="export-record-btn" type="button" class="btn-secondary">📤 내 기록 내보내기</button>
```

`app.js`에 다음 동작을 구현한다:
- 클릭 시 `localDataManager.getGameHistory()`로 전체 기록을 가져온다. 기록이 비어 있으면 알림 후 아무 파일도 만들지 않는다.
- 내보낼 JSON 형태를 명확히 정의한다: `{ exportedAt: ISO문자열, records: gameHistory 배열 그대로 }`.
- `Blob`(`type: "application/json"`)과 임시 `<a download>`를 사용해 파일로 저장한다. 파일명은 `quiz-record-{studentName 또는 "이름미상"}-{YYYYMMDD}.json` 형식으로, 파일명에 쓸 수 없는 문자(`/`, `\`, 공백 등)는 안전한 문자로 치환한다.
- 학생 이름은 가장 최근 기록의 `studentName`(없으면 `student-name-input`의 현재 값, 그것도 없으면 `"이름미상"`)을 사용한다.

## 3단계 — 가져오기(import) 기능 (교사용)

`app.js`에 `LocalDataManager`를 확장하는 메서드를 추가한다(같은 클래스 내부에):
- `importStorageKey = "teacherImportedRecords"` 같은 별도 키를 사용한다(학생 자신의 `gameHistory`와 절대 섞지 않는다).
- `importRecords(jsonText)` 메서드: `JSON.parse`로 파싱을 시도하고, 실패하거나 `records` 배열이 없으면 `{ success: false, reason: "..." }`를 반환한다(예외를 던지지 않는다). 성공하면 각 record에 `sourceImportedAt`(가져온 시각)을 붙여 `teacherImportedRecords`에 누적 저장한다.
- 중복 방지: 같은 `studentName` + `timestamp` 조합이 이미 저장돼 있으면 건너뛴다.
- `getImportedRecords()`, `clearImportedRecords()` 메서드도 추가한다(후자는 교사가 누적 데이터를 초기화할 때 사용, `/teacher-dashboard`에서 사용 예정).

UI는 이 단계에서는 최소한으로만 마련한다: `index.html`의 `start-screen` > `nav-links`에 임시로 아래를 추가해 3~4단계 검증에 사용하되, 실제 "선생님 모드" 화면 배치는 `/teacher-dashboard`가 담당하므로 여기서는 숨겨진 파일 입력만 있으면 된다:

```html
<input type="file" id="import-records-input" accept="application/json" multiple class="hidden" />
```

(이 input을 트리거할 버튼은 `/teacher-dashboard`가 교사 화면 안에 배치한다. 이 단계에서는 `import-records-input`의 `change` 이벤트에 `FileReader`로 각 파일을 텍스트로 읽어 `importRecords()`에 넘기는 로직까지만 `app.js`에 구현해 두면 된다.)

## 4단계 — 검증

- 내보내기: `getGameHistory()`가 반환하는 배열을 그대로 JSON으로 직렬화했을 때, 그 문자열을 다시 `JSON.parse`하면 원본과 동일한 배열이 나오는가(직렬화 손실 없음).
- 가져오기: 정상적인 내보내기 파일 형식을 넣었을 때 `teacherImportedRecords`에 레코드가 누적되는가. 같은 파일을 두 번 가져와도 중복 저장되지 않는가.
- 잘못된 파일(JSON 파싱 불가, 또는 `records` 필드 없음)을 넣었을 때 예외로 앱이 멈추지 않고 `{ success: false }`를 반환하는가.
- `gameHistory`(학생 본인 기록)와 `teacherImportedRecords`(가져온 다른 학생 기록)가 서로 다른 storage 키로 완전히 분리되어 있는가.

**검증 실패 시**: 방금 추가/수정한 내용을 되돌리고 무엇이 왜 실패했는지 구체적으로 보고한 뒤 중단한다.

## 5단계 — 보고

다음을 보고해라:
1. 수정한 파일과 변경 위치.
2. 내보내기 JSON 스키마와 예시.
3. `importRecords()`의 중복 방지 규칙과 실패 처리 방식.
4. 후속 단계(`/teacher-dashboard`)가 사용할 수 있는 메서드 목록(`getImportedRecords()`, `clearImportedRecords()` 등)과 `import-records-input`을 어떻게 화면에 노출해야 하는지 안내.
