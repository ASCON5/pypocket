(function () {
  const DATA = window.PYPOCKET_DATA;
  const STORAGE_KEY = "pypocket_learned_v1";

  const state = {
    tab: "terms",
    category: "Все",
    search: "",
    practiceMode: "cards", // "cards" | "quiz"
    learned: new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]")),
    flashDeck: [],
    flashIndex: 0,
    flashFlipped: false,
    quizDeck: [],
    quizIndex: 0,
    quizScore: 0,
    quizAnswered: null
  };

  const mainEl = document.getElementById("mainContent");
  const chipsEl = document.getElementById("categoryChips");
  const searchWrap = document.getElementById("searchWrap");
  const searchInput = document.getElementById("searchInput");
  const learnedCountEl = document.getElementById("learnedCount");

  function esc(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function saveLearned() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...state.learned]));
    learnedCountEl.textContent = state.learned.size;
  }

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function buildFlashDeck() {
    const all = [
      ...DATA.terms.map((t) => ({
        id: t.id,
        tag: "Термин • " + t.cat,
        front: t.title,
        back: t.simple,
        extra: t.interview,
        code: t.code
      })),
      ...DATA.methods.map((m) => ({
        id: m.id,
        tag: "Метод • " + m.cat,
        front: m.title,
        back: m.why,
        extra: "",
        code: m.code
      })),
      ...DATA.facts.map((f) => ({
        id: f.id,
        tag: "Факт • " + f.cat,
        front: f.title,
        back: f.body,
        extra: f.howToCheck,
        code: ""
      }))
    ];
    state.flashDeck = shuffle(all);
    state.flashIndex = 0;
    state.flashFlipped = false;
  }

  function buildQuizDeck() {
    state.quizDeck = shuffle(DATA.quiz);
    state.quizIndex = 0;
    state.quizScore = 0;
    state.quizAnswered = null;
  }

  function getCategoriesForTab(tab) {
    if (tab === "practice") return [];
    const list = DATA[tab] || [];
    return ["Все", ...new Set(list.map((item) => item.cat))];
  }

  function renderChips() {
    const cats = getCategoriesForTab(state.tab);
    if (!cats.length) {
      chipsEl.innerHTML = "";
      chipsEl.style.display = "none";
      searchWrap.style.display = "none";
      return;
    }
    chipsEl.style.display = "flex";
    searchWrap.style.display = "block";
    if (!cats.includes(state.category)) state.category = "Все";

    chipsEl.innerHTML = cats
      .map(
        (cat) =>
          `<button class="chip ${cat === state.category ? "active" : ""}" data-cat="${esc(cat)}">${esc(cat)}</button>`
      )
      .join("");
  }

  function filterItems(list) {
    const q = state.search.trim().toLowerCase();
    return list.filter((item) => {
      if (state.category !== "Все" && item.cat !== state.category) return false;
      if (!q) return true;
      return Object.values(item).some((v) => String(v).toLowerCase().includes(q));
    });
  }

  function renderTerms() {
    const items = filterItems(DATA.terms);
    if (!items.length) return `<div class="empty-state">Ничего не найдено</div>`;
    return items
      .map(
        (t) => `
      <article class="card">
        <div class="card-head">
          <div class="card-title">${esc(t.title)}</div>
          <span class="badge">${esc(t.cat)}</span>
        </div>
        <p class="card-text">${esc(t.simple)}</p>
        <div class="interview-box">
          <div class="interview-label">Как сказать на собесе</div>
          <div>${esc(t.interview)}</div>
        </div>
        ${t.code ? `<pre class="code">${esc(t.code)}</pre>` : ""}
      </article>`
      )
      .join("");
  }

  function renderMethods() {
    const items = filterItems(DATA.methods);
    if (!items.length) return `<div class="empty-state">Ничего не найдено</div>`;
    return items
      .map(
        (m) => `
      <article class="card">
        <div class="card-head">
          <div class="card-title">${esc(m.title)}</div>
          <span class="badge method">${esc(m.cat)}</span>
        </div>
        <p class="card-text">${esc(m.why)}</p>
        ${m.code ? `<pre class="code">${esc(m.code)}</pre>` : ""}
      </article>`
      )
      .join("");
  }

  function renderFacts() {
    const items = filterItems(DATA.facts);
    if (!items.length) return `<div class="empty-state">Ничего не найдено</div>`;
    return items
      .map(
        (f) => `
      <article class="card">
        <div class="card-head">
          <div class="card-title">${esc(f.title)}</div>
          <span class="badge fact">${esc(f.cat)}</span>
        </div>
        <p class="card-text">${esc(f.body)}</p>
        <details class="check-details">
          <summary>🔍 Как проверить самому</summary>
          <div class="check-body">${esc(f.howToCheck).replace(/\n/g, "<br>")}</div>
        </details>
      </article>`
      )
      .join("");
  }

  function renderTraps() {
    const items = filterItems(DATA.traps);
    if (!items.length) return `<div class="empty-state">Ничего не найдено</div>`;
    return items
      .map(
        (tr) => `
      <article class="card">
        <div class="card-head">
          <div class="card-title">${esc(tr.title)}</div>
          <span class="badge trap">${esc(tr.cat)}</span>
        </div>
        <div class="trap-block trap-bad">
          <div class="trap-lbl">❌ Ошибка</div>
          <pre class="code">${esc(tr.bad)}</pre>
        </div>
        <div class="trap-block trap-good">
          <div class="trap-lbl">✅ Как надо</div>
          <pre class="code">${esc(tr.good)}</pre>
        </div>
        <p class="card-text" style="margin-top:10px;margin-bottom:0">${esc(tr.why)}</p>
      </article>`
      )
      .join("");
  }

  function renderFlashcards() {
    if (!state.flashDeck.length) buildFlashDeck();
    const total = state.flashDeck.length;
    if (state.flashIndex >= total) {
      return `
        <div class="card" style="text-align:center;padding:24px 16px">
          <div class="card-title" style="margin-bottom:8px">Колода пройдена! 🎉</div>
          <p class="card-text">Всего изучено карточек: <b>${state.learned.size}</b></p>
          <button class="btn btn-primary" id="restartFlashBtn">Перемешать и начать заново</button>
        </div>`;
    }

    const card = state.flashDeck[state.flashIndex];
    const isKnown = state.learned.has(card.id);

    if (!state.flashFlipped) {
      return `
        <div class="flash-meta">
          <span>Карточка ${state.flashIndex + 1} из ${total}</span>
          <span>${isKnown ? "✓ Уже знаешь" : esc(card.tag)}</span>
        </div>
        <div class="flashcard" id="flashCardEl">
          <span class="badge" style="margin-bottom:12px">${esc(card.tag)}</span>
          <div class="flash-q">${esc(card.front)}</div>
          <div class="flash-hint">Нажми на карточку, чтобы увидеть ответ</div>
        </div>`;
    }

    return `
      <div class="flash-meta">
        <span>Карточка ${state.flashIndex + 1} из ${total}</span>
        <span>${esc(card.tag)}</span>
      </div>
      <div class="flashcard flipped" id="flashCardEl">
        <div class="card-title" style="margin-bottom:8px">${esc(card.front)}</div>
        <p class="card-text">${esc(card.back)}</p>
        ${card.extra ? `<div class="interview-box">${esc(card.extra).replace(/\n/g, "<br>")}</div>` : ""}
        ${card.code ? `<pre class="code">${esc(card.code)}</pre>` : ""}
      </div>
      <div class="flash-actions">
        <button class="btn btn-again" id="flashAgainBtn">↻ Повторить</button>
        <button class="btn btn-know" id="flashKnowBtn">✓ Знаю</button>
      </div>`;
  }

  function renderQuiz() {
    if (!state.quizDeck.length) buildQuizDeck();
    const total = state.quizDeck.length;
    if (state.quizIndex >= total) {
      return `
        <div class="card" style="text-align:center;padding:24px 16px">
          <div class="card-title" style="margin-bottom:8px">Тест завершён! 🏆</div>
          <p class="card-text">Результат: <b>${state.quizScore}</b> из <b>${total}</b></p>
          <button class="btn btn-primary" id="restartQuizBtn">Пройти ещё раз</button>
        </div>`;
    }

    const q = state.quizDeck[state.quizIndex];
    const answered = state.quizAnswered !== null;

    return `
      <div class="flash-meta">
        <span>Вопрос ${state.quizIndex + 1} из ${total}</span>
        <span>Счёт: ${state.quizScore}</span>
      </div>
      <div class="card">
        <div class="card-head">
          <span class="badge">${esc(q.cat)}</span>
        </div>
        <div class="card-title" style="white-space:pre-line">${esc(q.q)}</div>
        <div class="quiz-options">
          ${q.opts
            .map((opt, idx) => {
              let cls = "quiz-opt";
              if (answered) {
                if (idx === q.ans) cls += " correct";
                else if (idx === state.quizAnswered) cls += " wrong";
              }
              return `<button class="${cls}" data-opt="${idx}" ${answered ? "disabled" : ""}>${esc(opt)}</button>`;
            })
            .join("")}
        </div>
        ${
          answered
            ? `<div class="quiz-explain">${esc(q.explain)}</div>
               <button class="btn btn-primary" id="nextQuizBtn" style="margin-top:12px">Дальше →</button>`
            : ""
        }
      </div>`;
  }

  function renderPractice() {
    const switcher = `
      <div class="mode-switch">
        <button class="mode-btn ${state.practiceMode === "cards" ? "active" : ""}" data-mode="cards">🃏 Карточки</button>
        <button class="mode-btn ${state.practiceMode === "quiz" ? "active" : ""}" data-mode="quiz">📝 Тест</button>
      </div>`;
    return switcher + (state.practiceMode === "cards" ? renderFlashcards() : renderQuiz());
  }

  function render() {
    renderChips();
    if (state.tab === "terms") mainEl.innerHTML = renderTerms();
    else if (state.tab === "methods") mainEl.innerHTML = renderMethods();
    else if (state.tab === "facts") mainEl.innerHTML = renderFacts();
    else if (state.tab === "traps") mainEl.innerHTML = renderTraps();
    else if (state.tab === "practice") mainEl.innerHTML = renderPractice();
  }

  // Event Listeners
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.tab = btn.dataset.tab;
      state.category = "Все";
      render();
      window.scrollTo({ top: 0, behavior: "instant" });
    });
  });

  chipsEl.addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    state.category = btn.dataset.cat;
    render();
  });

  searchInput.addEventListener("input", (e) => {
    state.search = e.target.value;
    render();
  });

  mainEl.addEventListener("click", (e) => {
    const modeBtn = e.target.closest(".mode-btn");
    if (modeBtn) {
      state.practiceMode = modeBtn.dataset.mode;
      render();
      return;
    }

    if (e.target.closest("#flashCardEl")) {
      state.flashFlipped = !state.flashFlipped;
      render();
      return;
    }

    if (e.target.id === "flashKnowBtn") {
      const card = state.flashDeck[state.flashIndex];
      state.learned.add(card.id);
      saveLearned();
      state.flashIndex++;
      state.flashFlipped = false;
      render();
      return;
    }

    if (e.target.id === "flashAgainBtn") {
      const card = state.flashDeck[state.flashIndex];
      state.flashDeck.push(card);
      state.flashIndex++;
      state.flashFlipped = false;
      render();
      return;
    }

    if (e.target.id === "restartFlashBtn") {
      buildFlashDeck();
      render();
      return;
    }

    const optBtn = e.target.closest(".quiz-opt");
    if (optBtn && state.quizAnswered === null) {
      const idx = Number(optBtn.dataset.opt);
      state.quizAnswered = idx;
      if (idx === state.quizDeck[state.quizIndex].ans) state.quizScore++;
      render();
      return;
    }

    if (e.target.id === "nextQuizBtn") {
      state.quizIndex++;
      state.quizAnswered = null;
      render();
      return;
    }

    if (e.target.id === "restartQuizBtn") {
      buildQuizDeck();
      render();
    }
  });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  saveLearned();
  render();
})();
