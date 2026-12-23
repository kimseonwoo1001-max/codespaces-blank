const STORAGE_KEY = "wrong-note-data-v1";

const seedNotes = [
  { id: "1", category: "정보처리기사", subject: "데이터베이스", question: "트랜잭션의 ACID 속성 중 원자성에 대한 설명으로 옳은 것은?", wrongAnswer: "모든 데이터는 동시에 수행", correctAnswer: "모든 연산이 완전히 수행되거나 전혀 수행되지 않아야 함", memo: "원자성은 All or Nothing 원칙이다.", status: "복습필요", createdAt: dateOffset(0), reviews: 0 },
  { id: "2", category: "정보처리기사", subject: "소프트웨어 설계", question: "UML에서 시스템과 외부 액터의 상호작용을 나타내는 다이어그램은?", wrongAnswer: "클래스 다이어그램", correctAnswer: "유스케이스 다이어그램", memo: "시스템의 기능과 액터를 표현한다.", status: "복습중", createdAt: dateOffset(-1), reviews: 2 },
  { id: "3", category: "컴퓨터활용능력", subject: "엑셀", question: "조건에 맞는 값을 합산하는 함수로 올바른 것은?", wrongAnswer: "COUNTIF", correctAnswer: "SUMIF", memo: "SUMIF는 조건 합계, COUNTIF는 조건 개수다.", status: "완료", createdAt: dateOffset(-2), reviews: 4 },
  { id: "4", category: "정보처리기사", subject: "정보보안", question: "비밀키 암호화 방식의 특징으로 옳지 않은 것은?", wrongAnswer: "암호화와 복호화에 동일한 키 사용", correctAnswer: "키 전달을 위한 별도의 안전한 채널이 필요 없음", memo: "대칭키 방식은 키 전달 문제가 존재한다.", status: "복습필요", createdAt: dateOffset(-3), reviews: 1 }
];

let notes = loadNotes();
let activeCategory = "전체";
let activeStatus = "전체";
let reviewQueue = [];
let reviewIndex = 0;
let storageWarning = false;

function loadNotes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return seedNotes;
    const saved = JSON.parse(raw);
    if (!Array.isArray(saved)) throw new Error("저장된 오답 데이터 형식이 올바르지 않습니다.");
    return saved.map(note => ({ ...note, reviews: Number(note.reviews) || 0, reviewHistory: Array.isArray(note.reviewHistory) ? note.reviewHistory : [] }));
  } catch {
    storageWarning = true;
    return seedNotes;
  }
}
function saveNotes() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    return true;
  } catch {
    showToast("브라우저 저장 공간에 기록하지 못했어요");
    return false;
  }
}
function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#039;" })[char]);
}
function formatDate(date) {
  return new Intl.DateTimeFormat("ko-KR", { month: "short", day: "numeric" }).format(new Date(date + "T12:00:00"));
}
function todayString() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}
function dateOffset(offset) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
}

function renderAll() {
  renderStats();
  renderRecent();
  renderNotes();
  renderReview();
  renderChart();
  document.getElementById("navCount").textContent = notes.length;
}

function renderStats() {
  document.getElementById("totalStat").innerHTML = `${notes.length}<span>개</span>`;
  const needReview = notes.filter(n => n.status !== "완료").length;
  document.getElementById("reviewStat").innerHTML = `${needReview}<span>개</span>`;
  const history = notes.flatMap(n => n.reviewHistory || []);
  const reviewed = history.length;
  const accuracy = reviewed ? Math.round(history.filter(review => review.correct).length / reviewed * 100) : 0;
  document.getElementById("accuracyStat").innerHTML = `${accuracy}<span>%</span>`;
  const weekStart = dateOffset(-6);
  const thisWeek = notes.filter(n => n.createdAt >= weekStart && n.createdAt <= todayString()).length;
  document.getElementById("totalTrend").textContent = `최근 7일 +${thisWeek}`;
  document.getElementById("accuracyTrend").textContent = reviewed ? `복습 ${reviewed}회 기준` : "복습 기록 없음";
}

function renderRecent() {
  const list = document.getElementById("recentList");
  const items = [...notes].sort((a,b) => b.createdAt.localeCompare(a.createdAt)).slice(0,4);
  list.innerHTML = items.length ? items.map(n => `
    <div class="recent-item" data-id="${n.id}">
      <div class="subject-icon">${escapeHtml(n.subject.slice(0,2))}</div>
      <div class="recent-info"><strong>${escapeHtml(n.question)}</strong><span>${escapeHtml(n.category)} · ${escapeHtml(n.subject)} · ${formatDate(n.createdAt)}</span></div>
      <span class="status-pill ${n.status}">${n.status}</span>
    </div>`).join("") : `<div class="empty-state"><div><strong>아직 오답이 없어요</strong>새 오답을 추가해 학습을 시작하세요</div></div>`;
}

function renderNotes() {
  const search = document.getElementById("searchInput").value.trim().toLowerCase();
  const grid = document.getElementById("notesGrid");
  const filtered = notes.filter(n =>
    (activeCategory === "전체" || n.category === activeCategory) &&
    (activeStatus === "전체" || n.status === activeStatus) &&
    (!search || `${n.question} ${n.subject} ${n.category} ${n.memo} ${n.wrongAnswer} ${n.correctAnswer}`.toLowerCase().includes(search))
  );
  grid.innerHTML = filtered.length ? filtered.map(n => `
    <article class="note-card">
      <div class="note-card-top">
        <span class="status-pill ${n.status}">${n.status}</span>
        <div class="card-actions">
          <button type="button" title="수정" data-edit="${n.id}" aria-label="수정">✎</button>
          <button type="button" title="삭제" data-delete="${n.id}" aria-label="삭제">⌫</button>
        </div>
      </div>
      <h3>${escapeHtml(n.question)}</h3>
      <div class="answer-row">
        <span class="wrong" title="내 오답">내 답: ${escapeHtml(n.wrongAnswer)}</span>
        <span class="correct" title="정답">정답: ${escapeHtml(n.correctAnswer)}</span>
      </div>
      <div class="note-card-footer">
        <span class="note-category">${escapeHtml(n.category)} · ${escapeHtml(n.subject)}</span>
        <time>${formatDate(n.createdAt)}</time>
      </div>
    </article>`).join("") : `<div class="empty-state"><div><strong>검색 결과가 없어요</strong>필터를 변경하거나 새 오답을 추가하세요</div></div>`;
}

function renderChart() {
  const chart = document.getElementById("weekChart");
  const labels = [];
  const values = [];
  for (let offset = -6; offset <= 0; offset++) {
    const day = dateOffset(offset);
    labels.push(new Intl.DateTimeFormat("ko-KR", { weekday: "short" }).format(new Date(`${day}T12:00:00`)));
    values.push(notes.reduce((sum, note) => sum + (note.reviewHistory || []).filter(review => review.date === day).length, 0));
  }
  const max = Math.max(...values, 1);
  chart.innerHTML = labels.map((label,i) => {
    const height = values[i] ? Math.max(4, Math.round(values[i] / max * 150)) : 4;
    return `<div class="chart-col ${i===6?"today":""}"><div class="chart-bar-wrap"><div class="chart-bar" style="height:${height}px" title="${values[i]}회"></div></div><span>${label}</span></div>`;
  }).join("");
}

function renderReview() {
  const wrap = document.getElementById("reviewWrap");
  if (reviewIndex >= reviewQueue.length) {
    const completedSession = reviewQueue.length > 0;
    wrap.innerHTML = `<div class="empty-state" style="min-height:320px"><div><strong>${completedSession ? "이번 복습을 마쳤어요!" : "복습할 문제가 없어요"}</strong>${completedSession ? "오늘도 꾸준히 공부했어요. 다음 복습도 이어가 보세요." : "새 오답을 추가하거나 오답노트를 확인하세요"}<div class="review-empty-actions"><button type="button" class="secondary-btn" data-review-action="notes">오답노트 보기</button><button type="button" class="primary-btn" data-review-action="dashboard">대시보드</button></div></div></div>`;
    return;
  }
  const note = reviewQueue[reviewIndex];
  wrap.innerHTML = `
    <div class="review-card">
      <div class="review-meta"><span>${reviewIndex+1} / ${reviewQueue.length}</span><span>${escapeHtml(note.category)} · ${escapeHtml(note.subject)}</span></div>
      <h2>${escapeHtml(note.question)}</h2>
      <div class="review-answer" id="reviewAnswer">
        <p><strong style="color:#d92d20">내 오답</strong> ${escapeHtml(note.wrongAnswer)}</p>
        <p><strong style="color:#079455">정답</strong> ${escapeHtml(note.correctAnswer)}</p>
        <p><strong>해설 메모</strong> ${escapeHtml(note.memo || "메모 없음")}</p>
      </div>
      <div class="review-actions">
        <button type="button" class="secondary-btn" id="revealAnswer">정답 확인</button>
        <button type="button" class="primary-btn hidden" id="wrongAgain">다시 틀림</button>
        <button type="button" class="primary-btn hidden" id="reviewDone">맞혔어요</button>
      </div>
    </div>`;
  document.getElementById("revealAnswer").addEventListener("click", () => {
    document.getElementById("reviewAnswer").classList.add("visible");
    document.getElementById("revealAnswer").classList.add("hidden");
    document.getElementById("wrongAgain").classList.remove("hidden");
    document.getElementById("reviewDone").classList.remove("hidden");
  });
  document.getElementById("wrongAgain").addEventListener("click", () => reviewResult(false));
  document.getElementById("reviewDone").addEventListener("click", () => reviewResult(true));
}

function reviewResult(correct) {
  const note = reviewQueue[reviewIndex];
  note.reviews = (note.reviews || 0) + 1;
  note.reviewHistory = [...(note.reviewHistory || []), { date: todayString(), correct }];
  note.status = correct ? (note.reviews >= 3 ? "완료" : "복습중") : "복습필요";
  if (saveNotes()) showToast(correct ? "정답을 기록했어요!" : "복습 필요로 유지했어요");
  reviewIndex++;
  renderAll();
}

function openModal(note) {
  document.getElementById("modalTitle").textContent = note ? "오답 수정" : "새 오답 추가";
  document.getElementById("noteId").value = note?.id || "";
  document.getElementById("category").value = note?.category || "정보처리기사";
  document.getElementById("subject").value = note?.subject || "";
  document.getElementById("question").value = note?.question || "";
  document.getElementById("wrongAnswer").value = note?.wrongAnswer || "";
  document.getElementById("correctAnswer").value = note?.correctAnswer || "";
  document.getElementById("memo").value = note?.memo || "";
  document.getElementById("modalBackdrop").classList.add("open");
  setTimeout(() => document.getElementById("subject").focus(), 50);
}
function closeModal() {
  document.getElementById("modalBackdrop").classList.remove("open");
  document.getElementById("noteForm").reset();
}
function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 1800);
}

document.querySelectorAll(".nav-item[data-view]").forEach(btn => btn.addEventListener("click", () => switchView(btn.dataset.view)));
document.querySelectorAll("[data-view-link]").forEach(btn => btn.addEventListener("click", () => switchView(btn.dataset.viewLink)));
function switchView(view) {
  ["dashboard","notes","review"].forEach(name => document.getElementById(`${name}View`).classList.toggle("hidden", name !== view));
  document.querySelectorAll(".nav-item[data-view]").forEach(btn => btn.classList.toggle("active", btn.dataset.view === view));
  if (view === "review") {
    reviewQueue = notes.filter(n => n.status !== "완료");
    reviewIndex = 0;
    renderReview();
  }
  document.getElementById("sidebar").classList.remove("open");
}

document.getElementById("addBtn").addEventListener("click", () => openModal());
document.getElementById("closeModal").addEventListener("click", closeModal);
document.getElementById("cancelModal").addEventListener("click", closeModal);
document.getElementById("modalBackdrop").addEventListener("click", e => { if (e.target === e.currentTarget) closeModal(); });
document.getElementById("menuBtn").addEventListener("click", () => document.getElementById("sidebar").classList.toggle("open"));
document.getElementById("searchInput").addEventListener("input", renderNotes);
document.getElementById("searchInput").addEventListener("focus", () => {
  if (document.getElementById("dashboardView").classList.contains("hidden") === false) switchView("notes");
});

document.getElementById("noteForm").addEventListener("submit", e => {
  e.preventDefault();
  const id = document.getElementById("noteId").value;
  const data = {
    category: document.getElementById("category").value,
    subject: document.getElementById("subject").value.trim(),
    question: document.getElementById("question").value.trim(),
    wrongAnswer: document.getElementById("wrongAnswer").value.trim(),
    correctAnswer: document.getElementById("correctAnswer").value.trim(),
    memo: document.getElementById("memo").value.trim()
  };
  if (!data.subject || !data.question || !data.wrongAnswer || !data.correctAnswer) {
    showToast("필수 항목을 모두 입력해 주세요");
    return;
  }
  if (id) {
    const note = notes.find(item => item.id === id);
    if (!note) return;
    Object.assign(note, data);
    showToast("오답이 수정됐어요");
  } else {
    notes.unshift({
      id: crypto.randomUUID(),
      ...data,
      status: "복습필요",
      createdAt: todayString(),
      reviews: 0,
      reviewHistory: []
    });
    showToast("새 오답이 추가됐어요");
  }
  saveNotes();
  closeModal();
  renderAll();
});

document.getElementById("categoryChips").addEventListener("click", e => {
  const chip = e.target.closest("[data-category]");
  if (!chip) return;
  activeCategory = chip.dataset.category;
  document.querySelectorAll(".chip").forEach(item => item.classList.toggle("active", item === chip));
  renderNotes();
});
document.getElementById("statusFilter").addEventListener("change", e => {
  activeStatus = e.target.value;
  renderNotes();
});
document.getElementById("notesGrid").addEventListener("click", e => {
  const editButton = e.target.closest("[data-edit]");
  const deleteButton = e.target.closest("[data-delete]");
  if (editButton) openModal(notes.find(note => note.id === editButton.dataset.edit));
  if (deleteButton) {
    const note = notes.find(item => item.id === deleteButton.dataset.delete);
    if (note && confirm(`"${note.question}" 오답을 삭제할까요?`)) {
      notes = notes.filter(item => item.id !== note.id);
      saveNotes();
      showToast("오답이 삭제됐어요");
      renderAll();
    }
  }
});
document.getElementById("reviewWrap").addEventListener("click", e => {
  const button = e.target.closest("[data-review-action]");
  if (button) switchView(button.dataset.reviewAction);
});
document.getElementById("settingsBtn").addEventListener("click", () => showToast("설정은 준비 중이에요"));
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && document.getElementById("modalBackdrop").classList.contains("open")) closeModal();
});

const today = new Date();
document.getElementById("todayDate").textContent = new Intl.DateTimeFormat("ko-KR", {
  year: "numeric", month: "long", day: "numeric", weekday: "short"
}).format(today);

renderAll();
if (storageWarning) showToast("저장된 오답을 불러오지 못해 예시 데이터를 표시하고 있어요");
