// 점수 계산 로직
class ScoreManager {
  constructor() {
    this.reset();
  }

  reset() {
    this.totalScore = 0;
    this.consecutiveCorrect = 0;
    this.longestStreak = 0;
  }

  getConsecutiveBonus(streak) {
    if (streak >= 5) return 5;
    if (streak >= 3) return 3;
    return 0;
  }

  calculateScore(isCorrect, timeSpent, hintUsed) {
    let score = 0;
    if (isCorrect) {
      this.consecutiveCorrect++;
      this.longestStreak = Math.max(this.longestStreak, this.consecutiveCorrect);
      score += 10; // 기본 점수
      if (timeSpent < 10) score += 3; // 시간 보너스
      if (!hintUsed) score += 2; // 노힌트 보너스
      score += this.getConsecutiveBonus(this.consecutiveCorrect);
    } else {
      this.consecutiveCorrect = 0;
    }
    this.totalScore += score;
    return score;
  }
}

// 로컬 데이터 관리 (게임 기록, 리더보드, 통계)
class LocalDataManager {
  constructor() {
    this.storageKey = "gameHistory";
    this.importStorageKey = "teacherImportedRecords";
  }

  getGameHistory() {
    try {
      return JSON.parse(localStorage.getItem(this.storageKey)) || [];
    } catch {
      return [];
    }
  }

  saveGameResult(result) {
    const history = this.getGameHistory();
    history.push({ ...result, timestamp: new Date().toISOString() });
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(history));
    } catch {
      // 저장소를 사용할 수 없는 환경(프라이빗 모드 등)에서는 저장을 건너뜀
    }
  }

  getBestScore() {
    const history = this.getGameHistory();
    if (history.length === 0) return 0;
    return Math.max(...history.map((h) => h.totalScore));
  }

  // scope: "allTime" | "daily" | "weekly" | "byCategory"
  getLeaderboard(scope, category) {
    let history = this.getGameHistory();

    if (scope === "daily" || scope === "weekly") {
      const now = Date.now();
      const rangeMs = scope === "daily" ? 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
      history = history.filter((h) => now - new Date(h.timestamp).getTime() <= rangeMs);
    } else if (scope === "byCategory") {
      history = history.filter((h) => h.mode === "category" && h.category === category);
    }

    return history
      .slice()
      .sort((a, b) => b.totalScore - a.totalScore)
      .slice(0, 10);
  }

  getStats() {
    const history = this.getGameHistory();
    const playCount = history.length;
    const bestScore = this.getBestScore();
    const avgAccuracy = playCount
      ? Math.round(history.reduce((sum, h) => sum + (h.accuracy || 0), 0) / playCount)
      : 0;

    const categoryTotals = {};
    history.forEach((h) => {
      Object.entries(h.categoryStats || {}).forEach(([category, stat]) => {
        if (!categoryTotals[category]) categoryTotals[category] = { correct: 0, total: 0 };
        categoryTotals[category].correct += stat.correct;
        categoryTotals[category].total += stat.total;
      });
    });

    const scoreTrend = history.slice(-10).map((h) => ({
      score: h.totalScore,
      date: h.timestamp,
    }));

    return { playCount, bestScore, avgAccuracy, categoryTotals, scoreTrend };
  }

  // ===== 선생님 모드: 학생 기록 가져오기 (다른 기기에서 내보낸 파일) =====
  getImportedRecords() {
    try {
      return JSON.parse(localStorage.getItem(this.importStorageKey)) || [];
    } catch {
      return [];
    }
  }

  clearImportedRecords() {
    try {
      localStorage.removeItem(this.importStorageKey);
    } catch {
      // 저장소를 사용할 수 없는 환경에서는 조용히 무시
    }
  }

  // jsonText: 내보내기 파일의 내용({ exportedAt, records }). 예외를 던지지 않고 결과 객체를 반환한다.
  importRecords(jsonText) {
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      return { success: false, reason: "JSON 형식이 올바르지 않습니다." };
    }

    if (!parsed || !Array.isArray(parsed.records)) {
      return { success: false, reason: "records 배열이 없습니다." };
    }

    const existing = this.getImportedRecords();
    const existingKeys = new Set(existing.map((r) => `${r.studentName || "이름 미상"}__${r.timestamp}`));

    const importedAt = new Date().toISOString();
    let addedCount = 0;
    parsed.records.forEach((record) => {
      const key = `${record.studentName || "이름 미상"}__${record.timestamp}`;
      if (existingKeys.has(key)) return;
      existingKeys.add(key);
      existing.push({ ...record, sourceImportedAt: importedAt });
      addedCount++;
    });

    try {
      localStorage.setItem(this.importStorageKey, JSON.stringify(existing));
    } catch {
      return { success: false, reason: "저장소에 저장할 수 없습니다." };
    }

    return { success: true, addedCount };
  }

  // 선생님 모드 대시보드용: 가져온 기록 + 본인 기록을 학생별로 합산한다.
  // category: "all"이면 무필터, 아니면 mode === "category" && record.category === category 인 기록만 집계.
  getTeacherRoster(category) {
    const allRecords = [...this.getImportedRecords(), ...this.getGameHistory()];
    const filtered =
      !category || category === "all"
        ? allRecords
        : allRecords.filter((r) => r.mode === "category" && r.category === category);

    const byStudent = new Map();
    filtered.forEach((record) => {
      const name = record.studentName || "이름 미상";
      if (!byStudent.has(name)) {
        byStudent.set(name, { studentName: name, records: [] });
      }
      byStudent.get(name).records.push(record);
    });

    const roster = Array.from(byStudent.values()).map(({ studentName, records }) => {
      const playCount = records.length;
      const bestScore = Math.max(...records.map((r) => r.totalScore || 0));
      const avgAccuracy = Math.round(records.reduce((sum, r) => sum + (r.accuracy || 0), 0) / playCount);
      const lastPlayed = records.reduce(
        (latest, r) => (!latest || new Date(r.timestamp) > new Date(latest) ? r.timestamp : latest),
        null
      );
      return { studentName, playCount, bestScore, avgAccuracy, lastPlayed };
    });

    // bestScore 상대평가로 등급(A/B/C/D) 부여: 상위 20%/40%/70%, 하위 30% 경계.
    const n = roster.length;
    const aCount = Math.ceil(n * 0.2);
    const bCount = Math.ceil(n * 0.4);
    const cCount = Math.ceil(n * 0.7);

    roster
      .map((student, index) => ({ student, index }))
      .sort((a, b) => b.student.bestScore - a.student.bestScore || a.index - b.index)
      .forEach(({ student }, i) => {
        const rank = i + 1;
        student.grade = rank <= aCount ? "A" : rank <= bCount ? "B" : rank <= cCount ? "C" : "D";
      });

    return roster;
  }
}

const localDataManager = new LocalDataManager();

// 게임 모드 설정
const GAME_MODES = {
  full: { label: "전체 도전", questionCount: 40, timeLimit: null },
  category: { label: "카테고리별 도전", questionCount: 10, timeLimit: null },
  speed: { label: "스피드 퀴즈", questionCount: 20, timeLimit: 15 },
};
const MODE_LABELS = { full: "전체 도전", category: "카테고리별 도전", speed: "스피드 퀴즈" };

const CATEGORIES = ["한국사", "과학", "지리", "상식"];
const HINT_LIMIT = 3;

// 게임 상태
const state = {
  mode: null,
  category: null,
  difficulty: "all",
  questions: [],
  currentIndex: 0,
  correctCount: 0,
  answered: false,
  paused: false,
  timeLimit: null,
  remainingTime: 0,
  timerId: null,
  questionStartTime: 0,
  hintsRemaining: HINT_LIMIT,
  hintUsedThisQuestion: false,
  categoryStats: {},
  responseTimes: [],
  currentOptions: [],
  correctOptionPosition: 0,
  studentName: "",
};

const scoreManager = new ScoreManager();

// 시작 화면에서 선택 중인 모드/카테고리/난이도 (게임 시작 전 임시 상태)
let selectedMode = null;
let selectedCategory = null;
let selectedDifficulty = "all";

// ===== 사운드 효과 =====
let soundEnabled = localStorage.getItem("soundEnabled") !== "false";
let audioCtx = null;

function getAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) audioCtx = new AudioContextClass();
  return audioCtx;
}

function playTone(frequency, duration = 0.18, type = "sine") {
  if (!soundEnabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.value = 0.15;
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start();
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
  oscillator.stop(ctx.currentTime + duration);
}

// ===== 화면 요소 =====
const screens = {
  start: document.getElementById("start-screen"),
  quiz: document.getElementById("quiz-screen"),
  result: document.getElementById("result-screen"),
  leaderboard: document.getElementById("leaderboard-screen"),
  stats: document.getElementById("stats-screen"),
  teacher: document.getElementById("teacher-screen"),
};

const soundToggleBtn = document.getElementById("sound-toggle");
const themeToggleBtn = document.getElementById("theme-toggle");

const modeButtons = document.querySelectorAll(".mode-btn");
const categorySelect = document.getElementById("category-select");
const categoryButtons = document.querySelectorAll("#category-list .category-btn");
const difficultyButtons = document.querySelectorAll(".difficulty-btn");
const studentNameInput = document.getElementById("student-name-input");
const startBtn = document.getElementById("start-btn");
const openLeaderboardBtn = document.getElementById("open-leaderboard-btn");
const openStatsBtn = document.getElementById("open-stats-btn");
const exportRecordBtn = document.getElementById("export-record-btn");
const importRecordsInput = document.getElementById("import-records-input");

const categoryBadge = document.getElementById("category-badge");
const progressText = document.getElementById("progress-text");
const progressFill = document.getElementById("progress-fill");
const scoreDisplay = document.getElementById("score-display");
const streakDisplay = document.getElementById("streak-display");
const timerDisplay = document.getElementById("timer-display");
const hintBtn = document.getElementById("hint-btn");
const pauseBtn = document.getElementById("pause-btn");
const pauseOverlay = document.getElementById("pause-overlay");
const resumeBtn = document.getElementById("resume-btn");
const questionText = document.getElementById("question-text");
const optionsList = document.getElementById("options-list");
const feedback = document.getElementById("feedback");
const feedbackText = document.getElementById("feedback-text");
const pointsText = document.getElementById("points-text");
const explanationText = document.getElementById("explanation-text");
const nextBtn = document.getElementById("next-btn");

const resultScore = document.getElementById("result-score");
const resultTotal = document.getElementById("result-total");
const resultAccuracy = document.getElementById("result-accuracy");
const resultTotalScore = document.getElementById("result-total-score");
const resultStreak = document.getElementById("result-streak");
const resultAvgTime = document.getElementById("result-avg-time");
const resultBestScore = document.getElementById("result-best-score");
const categoryStatsEl = document.getElementById("category-stats");
const shareBtn = document.getElementById("share-btn");
const shareFeedback = document.getElementById("share-feedback");

const leaderboardScopeTabs = document.querySelectorAll("#leaderboard-scope-tabs .tab-btn");
const leaderboardCategoryList = document.getElementById("leaderboard-category-list");
const leaderboardCategoryButtons = document.querySelectorAll("#leaderboard-category-list .category-btn");
const leaderboardListEl = document.getElementById("leaderboard-list");
const leaderboardEmpty = document.getElementById("leaderboard-empty");
const leaderboardBackBtn = document.getElementById("leaderboard-back-btn");

const statsPlayCount = document.getElementById("stats-play-count");
const statsBestScore = document.getElementById("stats-best-score");
const statsAvgAccuracy = document.getElementById("stats-avg-accuracy");
const categoryAccuracyList = document.getElementById("category-accuracy-list");
const categoryAccuracyEmpty = document.getElementById("category-accuracy-empty");
const scoreTrendEl = document.getElementById("score-trend");
const scoreTrendEmpty = document.getElementById("score-trend-empty");
const statsBackBtn = document.getElementById("stats-back-btn");

const openTeacherBtn = document.getElementById("open-teacher-btn");
const teacherBackBtn = document.getElementById("teacher-back-btn");
const importRecordsBtn = document.getElementById("import-records-btn");
const clearImportedBtn = document.getElementById("clear-imported-btn");
const teacherCategoryFilter = document.getElementById("teacher-category-filter");
const teacherTable = document.getElementById("teacher-table");
const teacherTableBody = document.getElementById("teacher-table-body");
const teacherTableEmpty = document.getElementById("teacher-table-empty");
const teacherSortHeaders = document.querySelectorAll("#teacher-table th[data-sort]");

function showScreen(name) {
  Object.values(screens).forEach((screen) => screen.classList.remove("active"));
  screens[name].classList.add("active");
}

function shuffle(array) {
  const result = array.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// 모드/카테고리/난이도에 맞는 문제 목록 구성
function selectQuestions(mode, category, difficulty) {
  const config = GAME_MODES[mode];
  let pool = mode === "category" ? QUESTIONS.filter((q) => q.category === category) : QUESTIONS;
  if (difficulty && difficulty !== "all") {
    pool = pool.filter((q) => q.difficulty === difficulty);
  }
  return shuffle(pool).slice(0, Math.min(config.questionCount, pool.length));
}

// ===== 시작 화면: 모드/카테고리/난이도 선택 =====
function updateStartButton() {
  const ready = Boolean(selectedMode) && (selectedMode !== "category" || Boolean(selectedCategory));
  startBtn.disabled = !ready;
}

function setToggleSelection(buttons, activeBtn) {
  buttons.forEach((b) => {
    const isActive = b === activeBtn;
    b.classList.toggle("selected", isActive);
    b.setAttribute("aria-pressed", String(isActive));
  });
}

modeButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    selectedMode = btn.dataset.mode;
    setToggleSelection(modeButtons, btn);

    categorySelect.classList.toggle("hidden", selectedMode !== "category");
    if (selectedMode !== "category") {
      selectedCategory = null;
      setToggleSelection(categoryButtons, null);
    }
    updateStartButton();
  });
});

categoryButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    selectedCategory = btn.dataset.category;
    setToggleSelection(categoryButtons, btn);
    updateStartButton();
  });
});

difficultyButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    selectedDifficulty = btn.dataset.difficulty;
    setToggleSelection(difficultyButtons, btn);
  });
});
setToggleSelection(
  difficultyButtons,
  Array.from(difficultyButtons).find((b) => b.dataset.difficulty === selectedDifficulty)
);

// ===== 학생 이름 입력 (선생님 모드용) =====
try {
  const lastStudentName = localStorage.getItem("lastStudentName");
  if (lastStudentName) studentNameInput.value = lastStudentName;
} catch {
  // 저장소 사용 불가 시 이전 이름을 불러오지 못해도 무시
}

function saveLastStudentName() {
  try {
    localStorage.setItem("lastStudentName", studentNameInput.value.trim());
  } catch {
    // 저장소 사용 불가 시 이번 세션에만 적용
  }
}

studentNameInput.addEventListener("change", saveLastStudentName);
studentNameInput.addEventListener("blur", saveLastStudentName);

// 게임 초기화
function initGame() {
  if (!selectedMode) return;

  const questions = selectQuestions(selectedMode, selectedCategory, selectedDifficulty);
  if (questions.length === 0) {
    alert("선택한 조건에 해당하는 문제가 없습니다. 다른 난이도를 선택해 주세요.");
    return;
  }

  state.studentName = studentNameInput.value.trim() || "이름 미상";
  state.mode = selectedMode;
  state.category = selectedCategory;
  state.difficulty = selectedDifficulty;
  state.questions = questions;
  state.currentIndex = 0;
  state.correctCount = 0;
  state.answered = false;
  state.paused = false;
  state.timeLimit = GAME_MODES[selectedMode].timeLimit;
  state.hintsRemaining = HINT_LIMIT;
  state.categoryStats = {};
  state.responseTimes = [];
  scoreManager.reset();

  state.questions.forEach((q) => {
    if (!state.categoryStats[q.category]) {
      state.categoryStats[q.category] = { correct: 0, total: 0 };
    }
  });

  updateScoreDisplay();
  updateStreakDisplay();
  showScreen("quiz");
  loadQuestion();
}

// 뒤로가기(다시 시작): 모드 선택 화면으로
function goToStart() {
  clearInterval(state.timerId);
  selectedMode = null;
  selectedCategory = null;
  selectedDifficulty = "all";
  setToggleSelection(modeButtons, null);
  setToggleSelection(categoryButtons, null);
  setToggleSelection(
    difficultyButtons,
    Array.from(difficultyButtons).find((b) => b.dataset.difficulty === "all")
  );
  categorySelect.classList.add("hidden");
  startBtn.disabled = true;
  showScreen("start");
}

// 문제 로드 및 표시
function loadQuestion() {
  state.answered = false;
  state.paused = false;
  state.hintUsedThisQuestion = false;
  feedback.classList.add("hidden");
  pauseOverlay.classList.add("hidden");
  pauseBtn.disabled = false;
  pauseBtn.textContent = "⏸ 일시정지";

  const question = state.questions[state.currentIndex];
  state.categoryStats[question.category].total++;

  categoryBadge.textContent = question.category;
  progressText.textContent = `${state.currentIndex + 1} / ${state.questions.length}`;
  progressFill.style.width = `${(state.currentIndex / state.questions.length) * 100}%`;
  questionText.textContent = question.question;

  const shuffledOptions = shuffle(question.options.map((text, index) => ({ text, index })));
  state.currentOptions = shuffledOptions;
  state.correctOptionPosition = shuffledOptions.findIndex((option) => option.index === question.correctAnswer);

  optionsList.innerHTML = "";
  shuffledOptions.forEach((option, position) => {
    const btn = document.createElement("button");
    btn.className = "option-btn";
    btn.textContent = option.text;
    btn.addEventListener("click", () => handleAnswer(position));
    optionsList.appendChild(btn);
  });

  updateHintButton();
  state.questionStartTime = Date.now();
  startTimer();
}

// ===== 타이머 =====
function startTimer() {
  clearInterval(state.timerId);
  if (state.timeLimit == null) {
    timerDisplay.classList.add("hidden");
    return;
  }
  state.remainingTime = state.timeLimit;
  timerDisplay.classList.remove("hidden");
  updateTimerDisplay();
  state.timerId = setInterval(tickTimer, 1000);
}

function tickTimer() {
  state.remainingTime--;
  updateTimerDisplay();
  if (state.remainingTime <= 0) {
    clearInterval(state.timerId);
    handleAnswer(-1, true);
  }
}

function updateTimerDisplay() {
  timerDisplay.textContent = `⏱ ${state.remainingTime}초`;
  timerDisplay.classList.toggle("timer-warning", state.remainingTime <= 5);
}

// ===== 일시정지 =====
function togglePause() {
  if (state.answered) return;
  state.paused = !state.paused;
  pauseOverlay.classList.toggle("hidden", !state.paused);
  pauseBtn.textContent = state.paused ? "▶ 계속" : "⏸ 일시정지";

  optionsList.querySelectorAll(".option-btn").forEach((btn) => {
    if (!btn.classList.contains("eliminated")) btn.disabled = state.paused;
  });
  updateHintButton();

  if (state.timeLimit != null) {
    if (state.paused) {
      clearInterval(state.timerId);
    } else {
      state.timerId = setInterval(tickTimer, 1000);
    }
  }
}

// ===== 힌트 =====
function useHint() {
  if (state.answered || state.paused || state.hintsRemaining <= 0 || state.hintUsedThisQuestion) return;

  const optionButtons = Array.from(optionsList.querySelectorAll(".option-btn"));
  const removablePositions = optionButtons
    .map((_, position) => position)
    .filter((position) => position !== state.correctOptionPosition && !optionButtons[position].disabled);

  shuffle(removablePositions)
    .slice(0, 2)
    .forEach((position) => {
      optionButtons[position].disabled = true;
      optionButtons[position].classList.add("eliminated");
    });

  state.hintsRemaining--;
  state.hintUsedThisQuestion = true;
  updateHintButton();
}

function updateHintButton() {
  hintBtn.textContent = `💡 힌트 (${state.hintsRemaining})`;
  hintBtn.disabled = state.answered || state.paused || state.hintsRemaining <= 0 || state.hintUsedThisQuestion;
}

// 답변 처리
function handleAnswer(selectedPosition, isTimeout = false) {
  if (state.answered) return;
  state.answered = true;
  clearInterval(state.timerId);
  pauseBtn.disabled = true;
  hintBtn.disabled = true;

  const question = state.questions[state.currentIndex];
  const isCorrect = !isTimeout && selectedPosition === state.correctOptionPosition;
  if (isCorrect) {
    state.correctCount++;
    state.categoryStats[question.category].correct++;
    playTone(880, 0.18, "sine");
  } else {
    playTone(220, 0.25, "sawtooth");
  }

  const timeSpent =
    state.timeLimit != null ? state.timeLimit - state.remainingTime : (Date.now() - state.questionStartTime) / 1000;
  state.responseTimes.push(timeSpent);

  const points = scoreManager.calculateScore(isCorrect, timeSpent, state.hintUsedThisQuestion);
  updateScoreDisplay();
  updateStreakDisplay();

  const optionButtons = optionsList.querySelectorAll(".option-btn");
  optionButtons.forEach((btn, position) => {
    btn.disabled = true;
    if (position === state.correctOptionPosition) {
      btn.classList.add("correct");
    } else if (position === selectedPosition) {
      btn.classList.add("wrong");
    }
  });

  showFeedback(isCorrect, question.explanation, points, isTimeout);
}

// 정답/오답 피드백 표시
function showFeedback(isCorrect, explanation, points, isTimeout) {
  feedback.classList.remove("hidden");
  feedbackText.textContent = isTimeout ? "시간 초과!" : isCorrect ? "정답입니다!" : "오답입니다!";
  feedbackText.className = isCorrect ? "correct" : "wrong";
  pointsText.textContent = isCorrect ? `+${points}점` : "+0점";
  explanationText.textContent = explanation;
}

function updateScoreDisplay() {
  scoreDisplay.textContent = `점수: ${scoreManager.totalScore}`;
}

function updateStreakDisplay() {
  streakDisplay.textContent = `연속: ${scoreManager.consecutiveCorrect}`;
}

// 다음 문제로 이동
function nextQuestion() {
  state.currentIndex++;
  if (state.currentIndex < state.questions.length) {
    loadQuestion();
  } else {
    endGame();
  }
}

// 결과 공유용 텍스트 구성
function buildShareText() {
  const total = state.questions.length;
  const accuracy = Math.round((state.correctCount / total) * 100);
  return [
    "🎮 퀴즈 챌린지 결과",
    `정답 ${state.correctCount} / ${total} (정답률 ${accuracy}%)`,
    `총점 ${scoreManager.totalScore}점 · 최고 연속 ${scoreManager.longestStreak}회`,
  ].join("\n");
}

// 게임 종료 처리
function endGame() {
  clearInterval(state.timerId);
  progressFill.style.width = "100%";
  const total = state.questions.length;
  const accuracy = Math.round((state.correctCount / total) * 100);
  const avgTime = state.responseTimes.length
    ? (state.responseTimes.reduce((a, b) => a + b, 0) / state.responseTimes.length).toFixed(1)
    : "0.0";

  resultScore.textContent = state.correctCount;
  resultTotal.textContent = total;
  resultAccuracy.textContent = `정답률 ${accuracy}%`;
  resultTotalScore.textContent = `총점 ${scoreManager.totalScore}점`;
  resultStreak.textContent = `${scoreManager.longestStreak}회`;
  resultAvgTime.textContent = `${avgTime}초`;

  localDataManager.saveGameResult({
    studentName: state.studentName,
    mode: state.mode,
    category: state.category,
    difficulty: state.difficulty,
    totalScore: scoreManager.totalScore,
    correctCount: state.correctCount,
    totalQuestions: total,
    accuracy,
    longestStreak: scoreManager.longestStreak,
    avgResponseTime: Number(avgTime),
    categoryStats: state.categoryStats,
  });
  resultBestScore.textContent = `${localDataManager.getBestScore()}점`;
  shareFeedback.classList.add("hidden");

  categoryStatsEl.innerHTML = "";
  Object.entries(state.categoryStats).forEach(([category, stat]) => {
    const rate = stat.total ? Math.round((stat.correct / stat.total) * 100) : 0;
    const row = document.createElement("div");
    row.className = "category-stat-row";
    row.innerHTML = `
      <span class="category-stat-name">${category}</span>
      <span class="category-stat-value">${stat.correct} / ${stat.total} (${rate}%)</span>
    `;
    categoryStatsEl.appendChild(row);
  });

  showScreen("result");
}

// ===== 리더보드 =====
let leaderboardScope = "allTime";
let leaderboardCategory = "한국사";

function formatDate(isoString) {
  const d = new Date(isoString);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function renderLeaderboard() {
  const entries = localDataManager.getLeaderboard(leaderboardScope, leaderboardCategory);
  leaderboardListEl.innerHTML = "";
  leaderboardEmpty.classList.toggle("hidden", entries.length > 0);

  entries.forEach((entry, index) => {
    const li = document.createElement("li");
    li.className = "leaderboard-item";
    const label =
      entry.mode === "category" ? `${entry.category} · ${MODE_LABELS[entry.mode]}` : MODE_LABELS[entry.mode] || entry.mode;
    li.innerHTML = `
      <span class="leaderboard-rank">${index + 1}</span>
      <span class="leaderboard-info">
        <span class="leaderboard-score">${entry.totalScore}점</span>
        <span class="leaderboard-meta">${label} · ${formatDate(entry.timestamp)}</span>
      </span>
    `;
    leaderboardListEl.appendChild(li);
  });
}

leaderboardScopeTabs.forEach((btn) => {
  btn.addEventListener("click", () => {
    leaderboardScope = btn.dataset.scope;
    setToggleSelection(leaderboardScopeTabs, btn);
    leaderboardCategoryList.classList.toggle("hidden", leaderboardScope !== "byCategory");
    renderLeaderboard();
  });
});

leaderboardCategoryButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    leaderboardCategory = btn.dataset.category;
    setToggleSelection(leaderboardCategoryButtons, btn);
    renderLeaderboard();
  });
});

setToggleSelection(
  leaderboardScopeTabs,
  Array.from(leaderboardScopeTabs).find((b) => b.dataset.scope === leaderboardScope)
);
setToggleSelection(
  leaderboardCategoryButtons,
  Array.from(leaderboardCategoryButtons).find((b) => b.dataset.category === leaderboardCategory)
);

openLeaderboardBtn.addEventListener("click", () => {
  renderLeaderboard();
  showScreen("leaderboard");
});

leaderboardBackBtn.addEventListener("click", () => showScreen("start"));

// ===== 통계 대시보드 =====
function renderStats() {
  const stats = localDataManager.getStats();
  statsPlayCount.textContent = stats.playCount;
  statsBestScore.textContent = stats.bestScore;
  statsAvgAccuracy.textContent = `${stats.avgAccuracy}%`;

  categoryAccuracyList.innerHTML = "";
  const categoryEntries = Object.entries(stats.categoryTotals);
  categoryAccuracyEmpty.classList.toggle("hidden", categoryEntries.length > 0);
  categoryEntries.forEach(([category, stat]) => {
    const rate = stat.total ? Math.round((stat.correct / stat.total) * 100) : 0;
    const row = document.createElement("div");
    row.className = "accuracy-row";
    row.innerHTML = `
      <div class="accuracy-row-header">
        <span>${category}</span>
        <span>${stat.correct} / ${stat.total} (${rate}%)</span>
      </div>
      <div class="accuracy-bar"><div class="accuracy-bar-fill" style="width: ${rate}%"></div></div>
    `;
    categoryAccuracyList.appendChild(row);
  });

  scoreTrendEl.innerHTML = "";
  scoreTrendEmpty.classList.toggle("hidden", stats.scoreTrend.length > 0);
  const maxScore = Math.max(1, ...stats.scoreTrend.map((t) => t.score));
  stats.scoreTrend.forEach((t) => {
    const bar = document.createElement("div");
    bar.className = "trend-bar";
    const height = Math.max(4, Math.round((t.score / maxScore) * 100));
    bar.innerHTML = `<span class="trend-bar-score">${t.score}</span><div class="trend-bar-fill" style="height: ${height}%"></div>`;
    scoreTrendEl.appendChild(bar);
  });
}

openStatsBtn.addEventListener("click", () => {
  renderStats();
  showScreen("stats");
});

statsBackBtn.addEventListener("click", () => showScreen("start"));

// ===== 기록 내보내기(학생용) / 가져오기(선생님용) =====
function sanitizeFileNamePart(text) {
  return text.replace(/[\\/\s:*?"<>|]+/g, "_");
}

function formatDateForFileName(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

exportRecordBtn.addEventListener("click", () => {
  const history = localDataManager.getGameHistory();
  if (history.length === 0) {
    alert("내보낼 기록이 없습니다. 게임을 플레이한 뒤 다시 시도해 주세요.");
    return;
  }

  const lastRecord = history[history.length - 1];
  const rawName = lastRecord.studentName || studentNameInput.value.trim() || "이름미상";
  const studentNamePart = sanitizeFileNamePart(rawName);
  const fileName = `quiz-record-${studentNamePart}-${formatDateForFileName(new Date())}.json`;

  const payload = { exportedAt: new Date().toISOString(), records: history };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});

importRecordsInput.addEventListener("change", async () => {
  const files = Array.from(importRecordsInput.files || []);
  for (const file of files) {
    const text = await file.text();
    localDataManager.importRecords(text);
  }
  importRecordsInput.value = "";
  if (screens.teacher.classList.contains("active")) {
    renderTeacherDashboard();
  }
});

// ===== 결과 공유 =====
shareBtn.addEventListener("click", async () => {
  const text = buildShareText();
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    return;
  }
  shareFeedback.classList.remove("hidden");
  setTimeout(() => shareFeedback.classList.add("hidden"), 1500);
});

// ===== 다크모드 / 사운드 토글 =====
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeToggleBtn.textContent = theme === "dark" ? "☀️" : "🌙";
  themeToggleBtn.setAttribute("aria-pressed", String(theme === "dark"));
}

let currentTheme =
  localStorage.getItem("theme") ||
  (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
applyTheme(currentTheme);

themeToggleBtn.addEventListener("click", () => {
  currentTheme = currentTheme === "dark" ? "light" : "dark";
  try {
    localStorage.setItem("theme", currentTheme);
  } catch {
    // 저장소 사용 불가 시 이번 세션에만 적용
  }
  applyTheme(currentTheme);
});

function applySoundButton() {
  soundToggleBtn.textContent = soundEnabled ? "🔊" : "🔇";
  soundToggleBtn.setAttribute("aria-pressed", String(soundEnabled));
}
applySoundButton();

soundToggleBtn.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  try {
    localStorage.setItem("soundEnabled", String(soundEnabled));
  } catch {
    // 저장소 사용 불가 시 이번 세션에만 적용
  }
  applySoundButton();
});

// ===== 선생님 모드 대시보드 =====
let teacherSortKey = "bestScore";
let teacherSortDir = "desc";
let teacherCategoryFilterValue = "all";

function renderTeacherDashboard() {
  const roster = localDataManager.getTeacherRoster(teacherCategoryFilterValue);

  roster.sort((a, b) => {
    if (teacherSortKey === "grade") {
      const gradeCmp = a.grade.localeCompare(b.grade);
      const primary = teacherSortDir === "asc" ? gradeCmp : -gradeCmp;
      return primary !== 0 ? primary : b.bestScore - a.bestScore;
    }
    const va = a[teacherSortKey];
    const vb = b[teacherSortKey];
    let cmp;
    if (teacherSortKey === "studentName") {
      cmp = String(va).localeCompare(String(vb), "ko");
    } else if (teacherSortKey === "lastPlayed") {
      cmp = new Date(va || 0) - new Date(vb || 0);
    } else {
      cmp = (va || 0) - (vb || 0);
    }
    return teacherSortDir === "asc" ? cmp : -cmp;
  });

  teacherTable.classList.toggle("hidden", roster.length === 0);
  teacherTableEmpty.classList.toggle("hidden", roster.length > 0);

  teacherTableBody.innerHTML = "";
  roster.forEach((row) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${row.studentName}</td>
      <td>${row.playCount}</td>
      <td>${row.bestScore}</td>
      <td><span class="teacher-grade teacher-grade-${row.grade.toLowerCase()}">${row.grade}</span></td>
      <td>${row.avgAccuracy}%</td>
      <td>${row.lastPlayed ? formatDate(row.lastPlayed) : "-"}</td>
    `;
    teacherTableBody.appendChild(tr);
  });

  teacherSortHeaders.forEach((th) => {
    th.classList.toggle("sorted-asc", th.dataset.sort === teacherSortKey && teacherSortDir === "asc");
    th.classList.toggle("sorted-desc", th.dataset.sort === teacherSortKey && teacherSortDir === "desc");
  });
}

teacherSortHeaders.forEach((th) => {
  th.addEventListener("click", () => {
    const key = th.dataset.sort;
    if (teacherSortKey === key) {
      teacherSortDir = teacherSortDir === "asc" ? "desc" : "asc";
    } else {
      teacherSortKey = key;
      teacherSortDir = "desc";
    }
    renderTeacherDashboard();
  });
});

teacherCategoryFilter.addEventListener("change", () => {
  teacherCategoryFilterValue = teacherCategoryFilter.value;
  renderTeacherDashboard();
});

importRecordsBtn.addEventListener("click", () => importRecordsInput.click());

clearImportedBtn.addEventListener("click", () => {
  if (!confirm("가져온 학생 기록을 모두 초기화할까요? 이 작업은 되돌릴 수 없습니다.")) return;
  localDataManager.clearImportedRecords();
  renderTeacherDashboard();
});

openTeacherBtn.addEventListener("click", () => {
  renderTeacherDashboard();
  showScreen("teacher");
});

teacherBackBtn.addEventListener("click", () => showScreen("start"));

// 이벤트 바인딩
startBtn.addEventListener("click", initGame);
nextBtn.addEventListener("click", nextQuestion);
document.getElementById("restart-btn").addEventListener("click", goToStart);
hintBtn.addEventListener("click", useHint);
pauseBtn.addEventListener("click", togglePause);
resumeBtn.addEventListener("click", togglePause);
