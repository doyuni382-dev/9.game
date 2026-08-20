---
description: 선생님 모드(여러 학생 성적 비교) 기능을 계획→구현→검증까지 한 번에 실행하는 통합 명령어입니다.
---

이 명령은 선생님 모드 기능을 구축하는 아래 5개 명령어를 정해진 순서대로 실행하는 통합 명령이다. 각 명령어는 `.claude/commands/`에 별도 파일로 정의되어 있다:

1. `.claude/commands/teacher-plan.md` — 요구사항/설계 분석 (코드 미수정)
2. `.claude/commands/teacher-student-id.md` — 학생 이름 입력 및 저장 구현
3. `.claude/commands/teacher-export-import.md` — 기록 내보내기/가져오기 구현
4. `.claude/commands/teacher-dashboard.md` — 선생님 모드 화면(학생별 비교 표) 구현
5. `.claude/commands/teacher-verify.md` — 전체 동작 검증 (코드 미수정)

시작 단계: $ARGUMENTS

- $ARGUMENTS가 비어 있으면 1단계부터 시작한다.
- $ARGUMENTS가 1~5 사이의 정수면 해당 단계부터 시작한다(그 이전 단계는 이미 완료된 것으로 간주하고 건너뛴다). 예: 이미 이름 입력 기능이 있다면 `/teacher-mode 2`로 2단계부터 실행.
- $ARGUMENTS가 그 외의 값이면 사용법(`/teacher-mode [시작 단계 번호(1~5), 생략 시 1]`)을 안내하고 즉시 종료한다.

## 실행 규칙

각 단계마다:
1. 해당 명령 파일(`.claude/commands/teacher-*.md`) 전체를 읽는다.
2. 그 안에 정의된 지시사항을 이번 실행 컨텍스트에서 그대로, 그 문서에 명시된 단계·검증 순서까지 포함해 수행한다.
3. 그 명령 자체의 검증(각 파일 안의 "검증"/"체크리스트" 항목)을 통과해야 다음 명령으로 넘어간다.
4. 어느 명령에서든 검증에 실패하면, 그 즉시 전체 실행을 중단한다. 지금까지 완료된 명령, 실패한 명령, 실패 원인, (파일을 이미 수정했다면) 되돌린 내용을 보고하고 종료한다. 이후 명령은 실행하지 않는다.

주의: `teacher-export-import`와 `teacher-dashboard`는 서로 의존한다(2번이 만드는 `importRecords()`/`getImportedRecords()`/`import-records-input` 등을 3번이 사용). 순서를 건너뛰어 시작하는 경우, 건너뛴 단계의 산출물(필드명, 메서드명, storage 키)이 실제로 존재하는지 먼저 확인하고, 없으면 그 사실을 알리고 중단한다.

## 최종 보고

5개 명령을 모두 마쳤다면(또는 지정한 시작 단계부터 5단계까지), 다음을 종합해 보고해라:

1. **단계별 요약**: 각 명령이 무엇을 변경/확인했는지 한두 문장씩.
2. **변경된 파일 전체 목록**: `index.html`/`app.js`/`style.css`에서 실제로 수정된 부분을 모아서 나열.
3. **데이터 스키마 요약**: `gameHistory`의 `studentName` 필드, 내보내기 JSON 형식, `teacherImportedRecords` 저장 형식.
4. **`teacher-verify` 최종 체크리스트 결과**: 완료/미완료 항목을 표로 그대로 인용.
5. **사용 방법 안내**: 학생이 이름을 입력하고 게임 후 "내 기록 내보내기"를 누르는 방법, 교사가 "선생님 모드"에 들어가 "학생 기록 가져오기"로 여러 학생의 JSON을 불러와 비교하는 방법을 실제 UI 라벨(버튼 텍스트) 기준으로 간단히 안내.
