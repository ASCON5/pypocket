(function () {
  const DATA = window.PYPOCKET_DATA;
  const LEARNED_KEY = "pypocket_learned_v1";
  const READ_KEY = "pypocket_read_v1";
  const FAVS_KEY = "pypocket_favs_v1";
  const STREAK_KEY = "pypocket_streak_v1";

  const state = {
    tab: "terms",
    category: "Непрочитанные",
    search: "",
    practiceMode: "cards", // "cards" | "quiz" | "output"
    onlyFavCards: false,
    learned: new Set(JSON.parse(localStorage.getItem(LEARNED_KEY) || "[]")),
    read: new Set(JSON.parse(localStorage.getItem(READ_KEY) || "[]")),
    favs: new Set(JSON.parse(localStorage.getItem(FAVS_KEY) || "[]")),
    spotlight: null, // { tab, id }
    flashDeck: [],
    flashIndex: 0,
    flashFlipped: false,
    quizDeck: [],
    quizIndex: 0,
    quizScore: 0,
    quizAnswered: null,
    outDeck: [],
    outIndex: 0,
    outScore: 0,
    outAnswered: null
  };

  const mainEl = document.getElementById("mainContent");
  const chipsEl = document.getElementById("categoryChips");
  const searchWrap = document.getElementById("searchWrap");
  const searchInput = document.getElementById("searchInput");
  const learnedCountEl = document.getElementById("learnedCount");
  const streakCountEl = document.getElementById("streakCount");
  const rankLabelEl = document.getElementById("rankLabel");
  const progressFillEl = document.getElementById("progressFill");

  function esc(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function highlightPython(code) {
    const escaped = esc(code);
    const tokenRe = /(#[^\n]*)|(&quot;[^&\n]*?&quot;|'[^'\n]*?')|\b(def|class|return|if|elif|else|for|in|not|and|or|try|except|with|as|import|from|True|False|None|self|super)\b|\b(\d+(?:\.\d+)?)\b/g;
    return escaped.replace(tokenRe, (m, com, str, kw, num) => {
      if (com) return `<span class="tok-com">${com}</span>`;
      if (str) return `<span class="tok-str">${str}</span>`;
      if (kw) return `<span class="tok-kw">${kw}</span>`;
      if (num) return `<span class="tok-num">${num}</span>`;
      return m;
    });
  }

  function renderCodeBlock(code) {
    if (!code) return "";
    return `
      <div class="code-wrap">
        <button class="copy-btn" data-copy="${esc(code)}">Копировать</button>
        <pre class="code">${highlightPython(code)}</pre>
      </div>`;
  }

  function updateStreak() {
    const today = new Date().toISOString().slice(0, 10);
    const saved = JSON.parse(localStorage.getItem(STREAK_KEY) || "null");
    let count = 1;
    if (saved) {
      if (saved.lastDate === today) {
        count = saved.count || 1;
      } else {
        const prev = new Date(saved.lastDate);
        const curr = new Date(today);
        const diffDays = Math.round((curr - prev) / 86400000);
        count = diffDays === 1 ? (saved.count || 1) + 1 : 1;
      }
    }
    localStorage.setItem(STREAK_KEY, JSON.stringify({ lastDate: today, count }));
    streakCountEl.textContent = count;
  }

  function totalLearnableCount() {
    return DATA.terms.length + DATA.methods.length + DATA.facts.length + DATA.traps.length;
  }

  function updateProgressUI() {
    const doneSet = new Set([...state.learned, ...state.read]);
    const done = doneSet.size;
    const total = totalLearnableCount();
    const pct = total ? Math.min(100, Math.round((done / total) * 100)) : 0;
    learnedCountEl.textContent = done;
    progressFillEl.style.width = pct + "%";

    let rank = "Новичок";
    if (pct >= 80) rank = "Почти Яндекс";
    else if (pct >= 45) rank = "Сильный стажёр";
    else if (pct >= 15) rank = "Практик";
    rankLabelEl.textContent = `${rank} • ${pct}%`;
  }

  function saveLearned() {
    localStorage.setItem(LEARNED_KEY, JSON.stringify([...state.learned]));
    updateProgressUI();
  }

  function saveRead() {
    localStorage.setItem(READ_KEY, JSON.stringify([...state.read]));
    updateProgressUI();
  }

  function saveFavs() {
    localStorage.setItem(FAVS_KEY, JSON.stringify([...state.favs]));
  }

  function favButton(id) {
    const active = state.favs.has(id);
    return `<button class="fav-btn ${active ? "active" : ""}" data-fav="${esc(id)}" title="В избранное">${active ? "★" : "☆"}</button>`;
  }

  function readFooter(id) {
    const isRead = state.read.has(id);
    return `
      <div class="card-footer">
        <button class="read-btn ${isRead ? "done" : ""}" data-read="${esc(id)}">
          ${isRead ? "↩ Вернуть в новые" : "✓ Прочитано"}
        </button>
      </div>`;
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
    let all = [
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
    if (state.onlyFavCards) {
      all = all.filter((item) => state.favs.has(item.id));
    }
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

  function buildOutDeck() {
    state.outDeck = shuffle(DATA.outputQuiz);
    state.outIndex = 0;
    state.outScore = 0;
    state.outAnswered = null;
  }

  function getCategoriesForTab(tab) {
    if (tab === "practice") return [];
    const list = DATA[tab] || [];
    return ["Непрочитанные", "Все", "✓ Прочитанные", "⭐ Избранное", ...new Set(list.map((item) => item.cat))];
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
    if (!cats.includes(state.category)) state.category = "Непрочитанные";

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
      if (!q) {
        if (state.category === "Непрочитанные" && state.read.has(item.id)) return false;
        else if (state.category === "✓ Прочитанные" && !state.read.has(item.id)) return false;
        else if (state.category === "⭐ Избранное" && !state.favs.has(item.id)) return false;
        else if (!["Непрочитанные", "Все", "✓ Прочитанные", "⭐ Избранное"].includes(state.category) && item.cat !== state.category) return false;
        return true;
      }
      return Object.values(item).some((v) => String(v).toLowerCase().includes(q));
    });
  }

  function renderCardByTab(tab, item, isSpotlight) {
    let body = "";
    let badgeClass = "";
    if (tab === "terms") {
      body = `
        <p class="card-text">${esc(item.simple)}</p>
        <div class="interview-box">
          <div class="interview-label">Как сказать на собесе</div>
          <div>${esc(item.interview)}</div>
        </div>
        ${renderCodeBlock(item.code)}`;
    } else if (tab === "methods") {
      badgeClass = "method";
      body = `
        <p class="card-text">${esc(item.why)}</p>
        ${renderCodeBlock(item.code)}`;
    } else if (tab === "facts") {
      badgeClass = "fact";
      body = `
        <p class="card-text">${esc(item.body)}</p>
        <details class="check-details" ${isSpotlight ? "open" : ""}>
          <summary>🔍 Как проверить самому</summary>
          <div class="check-body">${esc(item.howToCheck).replace(/\n/g, "<br>")}</div>
        </details>`;
    } else if (tab === "traps") {
      badgeClass = "trap";
      body = `
        <div class="trap-block trap-bad">
          <div class="trap-lbl">❌ Ошибка</div>
          ${renderCodeBlock(item.bad)}
        </div>
        <div class="trap-block trap-good">
          <div class="trap-lbl">✅ Как надо</div>
          ${renderCodeBlock(item.good)}
        </div>
        <p class="card-text" style="margin-top:10px;margin-bottom:0">${esc(item.why)}</p>`;
    }

    const spotlightBar = isSpotlight
      ? `<div class="spotlight-bar">
           <span>🎲 Случайная карточка</span>
           <div style="display:flex;gap:6px">
             <button class="mini-btn" id="randomCardBtn">🎲 Ещё</button>
             <button class="mini-btn" id="closeSpotlightBtn">✕</button>
           </div>
         </div>`
      : "";

    return `
      <article class="card ${isSpotlight ? "spotlight-card" : ""}">
        ${spotlightBar}
        <div class="card-head">
          <div class="card-title">${esc(item.title)}</div>
          <div class="card-actions">
            ${favButton(item.id)}
            <span class="badge ${badgeClass}">${esc(item.cat)}</span>
          </div>
        </div>
        ${body}
        ${readFooter(item.id)}
      </article>`;
  }

  function renderListTab(tab) {
    const all = DATA[tab] || [];
    const unreadCount = all.filter((x) => !state.read.has(x.id)).length;
    const topBar = `
      <button class="surprise-btn" id="randomCardBtn">
        🎲 Случайная карточка (осталось новых: ${unreadCount})
      </button>`;

    let spotlightHtml = "";
    if (state.spotlight && state.spotlight.tab === tab) {
      const found = all.find((x) => x.id === state.spotlight.id);
      if (found) spotlightHtml = renderCardByTab(tab, found, true);
    }

    const items = filterItems(all);
    if (!items.length) {
      const msg =
        state.category === "Непрочитанные"
          ? "Все карточки в этом разделе прочитаны! 🎉 Можешь открыть фильтр «Все» или перейти к следующей теме."
          : "Ничего не найдено";
      return topBar + spotlightHtml + `<div class="empty-state">${msg}</div>`;
    }

    return topBar + spotlightHtml + items.map((item) => renderCardByTab(tab, item, false)).join("");
  }

  function renderFlashcards() {
    const favToggle = `
      <div class="sub-filter">
        <button class="chip ${!state.onlyFavCards ? "active" : ""}" id="deckAllBtn">Все карточки</button>
        <button class="chip ${state.onlyFavCards ? "active" : ""}" id="deckFavBtn">⭐ Избранное (${state.favs.size})</button>
      </div>`;

    if (!state.flashDeck.length) {
      return favToggle + `<div class="empty-state">В избранном пока пусто — поставь ☆ на нужных карточках!</div>`;
    }
    const total = state.flashDeck.length;
    if (state.flashIndex >= total) {
      return (
        favToggle +
        `
        <div class="card" style="text-align:center;padding:24px 16px">
          <div class="card-title" style="margin-bottom:8px">Колода пройдена! 🎉</div>
          <p class="card-text">Всего изучено карточек: <b>${state.learned.size}</b></p>
          <button class="btn btn-primary" id="restartFlashBtn">Перемешать и начать заново</button>
        </div>`
      );
    }

    const card = state.flashDeck[state.flashIndex];
    const isKnown = state.learned.has(card.id);

    if (!state.flashFlipped) {
      return (
        favToggle +
        `
        <div class="flash-meta">
          <span>Карточка ${state.flashIndex + 1} из ${total}</span>
          <span>${isKnown ? "✓ Уже знаешь" : esc(card.tag)}</span>
        </div>
        <div class="flashcard" id="flashCardEl">
          <span class="badge" style="margin-bottom:12px">${esc(card.tag)}</span>
          <div class="flash-q">${esc(card.front)}</div>
          <div class="flash-hint">Нажми на карточку, чтобы увидеть ответ</div>
        </div>`
      );
    }

    return (
      favToggle +
      `
      <div class="flash-meta">
        <span>Карточка ${state.flashIndex + 1} из ${total}</span>
        <span>${esc(card.tag)}</span>
      </div>
      <div class="flashcard flipped" id="flashCardEl">
        <div class="card-title" style="margin-bottom:8px">${esc(card.front)}</div>
        <p class="card-text">${esc(card.back)}</p>
        ${card.extra ? `<div class="interview-box">${esc(card.extra).replace(/\n/g, "<br>")}</div>` : ""}
        ${renderCodeBlock(card.code)}
      </div>
      <div class="flash-actions">
        <button class="btn btn-again" id="flashAgainBtn">↻ Повторить</button>
        <button class="btn btn-know" id="flashKnowBtn">✓ Знаю</button>
      </div>`
    );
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

  function renderOutputQuiz() {
    if (!state.outDeck.length) buildOutDeck();
    const total = state.outDeck.length;
    if (state.outIndex >= total) {
      return `
        <div class="card" style="text-align:center;padding:24px 16px">
          <div class="card-title" style="margin-bottom:8px">Чтение кода пройдено! 💻</div>
          <p class="card-text">Результат: <b>${state.outScore}</b> из <b>${total}</b></p>
          <button class="btn btn-primary" id="restartOutBtn">Повторить ещё раз</button>
        </div>`;
    }

    const q = state.outDeck[state.outIndex];
    const answered = state.outAnswered !== null;

    return `
      <div class="flash-meta">
        <span>Задача ${state.outIndex + 1} из ${total}</span>
        <span>Счёт: ${state.outScore}</span>
      </div>
      <div class="card">
        <div class="card-head">
          <div class="card-title">Что выведет этот код?</div>
          <span class="badge">${esc(q.cat)}</span>
        </div>
        ${renderCodeBlock(q.code)}
        <div class="quiz-options">
          ${q.opts
            .map((opt, idx) => {
              let cls = "quiz-opt mono";
              if (answered) {
                if (idx === q.ans) cls += " correct";
                else if (idx === state.outAnswered) cls += " wrong";
              }
              return `<button class="${cls}" data-out-opt="${idx}" ${answered ? "disabled" : ""}>${esc(opt)}</button>`;
            })
            .join("")}
        </div>
        ${
          answered
            ? `<div class="quiz-explain">${esc(q.explain)}</div>
               <button class="btn btn-primary" id="nextOutBtn" style="margin-top:12px">Дальше →</button>`
            : ""
        }
      </div>`;
  }

  function renderPractice() {
    const switcher = `
      <div class="mode-switch">
        <button class="mode-btn ${state.practiceMode === "cards" ? "active" : ""}" data-mode="cards">🃏 Карточки</button>
        <button class="mode-btn ${state.practiceMode === "quiz" ? "active" : ""}" data-mode="quiz">📝 Тест</button>
        <button class="mode-btn ${state.practiceMode === "output" ? "active" : ""}" data-mode="output">💻 Вывод</button>
      </div>`;
    if (state.practiceMode === "cards") return switcher + renderFlashcards();
    if (state.practiceMode === "quiz") return switcher + renderQuiz();
    return switcher + renderOutputQuiz();
  }

  function render() {
    renderChips();
    if (state.tab === "practice") mainEl.innerHTML = renderPractice();
    else mainEl.innerHTML = renderListTab(state.tab);
  }

  // Event Listeners
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.tab = btn.dataset.tab;
      state.category = "Непрочитанные";
      state.spotlight = null;
      if (state.tab === "practice" && !state.flashDeck.length) buildFlashDeck();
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
    const copyBtn = e.target.closest(".copy-btn");
    if (copyBtn) {
      e.stopPropagation();
      navigator.clipboard?.writeText(copyBtn.dataset.copy).catch(() => {});
      copyBtn.textContent = "Скопировано";
      copyBtn.classList.add("copied");
      setTimeout(() => {
        copyBtn.textContent = "Копировать";
        copyBtn.classList.remove("copied");
      }, 1200);
      return;
    }

    const favBtn = e.target.closest(".fav-btn");
    if (favBtn) {
      const id = favBtn.dataset.fav;
      if (state.favs.has(id)) state.favs.delete(id);
      else state.favs.add(id);
      saveFavs();
      render();
      return;
    }

    const readBtn = e.target.closest(".read-btn");
    if (readBtn) {
      const id = readBtn.dataset.read;
      if (state.read.has(id)) {
        state.read.delete(id);
      } else {
        state.read.add(id);
        state.learned.add(id);
        if (state.spotlight && state.spotlight.id === id) {
          state.spotlight = null;
        }
      }
      saveLearned();
      saveRead();
      render();
      return;
    }

    if (e.target.id === "randomCardBtn") {
      const all = DATA[state.tab] || [];
      const unread = all.filter((x) => !state.read.has(x.id));
      const pool = unread.length ? unread : all;
      if (pool.length) {
        const pick = pool[Math.floor(Math.random() * pool.length)];
        state.spotlight = { tab: state.tab, id: pick.id };
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      return;
    }

    if (e.target.id === "closeSpotlightBtn") {
      state.spotlight = null;
      render();
      return;
    }

    const modeBtn = e.target.closest(".mode-btn");
    if (modeBtn) {
      state.practiceMode = modeBtn.dataset.mode;
      if (state.practiceMode === "cards" && !state.flashDeck.length) buildFlashDeck();
      render();
      return;
    }

    if (e.target.id === "deckAllBtn") {
      state.onlyFavCards = false;
      buildFlashDeck();
      render();
      return;
    }

    if (e.target.id === "deckFavBtn") {
      state.onlyFavCards = true;
      buildFlashDeck();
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

    const optBtn = e.target.closest(".quiz-opt[data-opt]");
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
      return;
    }

    const outBtn = e.target.closest(".quiz-opt[data-out-opt]");
    if (outBtn && state.outAnswered === null) {
      const idx = Number(outBtn.dataset.outOpt);
      state.outAnswered = idx;
      if (idx === state.outDeck[state.outIndex].ans) state.outScore++;
      render();
      return;
    }

    if (e.target.id === "nextOutBtn") {
      state.outIndex++;
      state.outAnswered = null;
      render();
      return;
    }

    if (e.target.id === "restartOutBtn") {
      buildOutDeck();
      render();
    }
  });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  updateStreak();
  updateProgressUI();
  buildFlashDeck();
  render();
})();
