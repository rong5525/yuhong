const STORAGE_KEY = "yuhong-vocabulary-v1";
const TAG_LABELS = {
  primary: "小学",
  junior: "初中",
  senior: "高中",
  ngsl: "NGSL",
  nawl: "NAWL",
  cet4: "CET-4",
  cet6: "CET-6",
  toefl: "TOEFL",
  "gre-core": "GRE 1500",
  gre: "GRE",
};

const els = {
  bookSelect: document.querySelector("#bookSelect"),
  modeSelect: document.querySelector("#modeSelect"),
  settingsButton: document.querySelector("#settingsButton"),
  settingsPanel: document.querySelector("#settingsPanel"),
  autoplayToggle: document.querySelector("#autoplayToggle"),
  accentSelect: document.querySelector("#accentSelect"),
  rateInput: document.querySelector("#rateInput"),
  rateOutput: document.querySelector("#rateOutput"),
  positionLabel: document.querySelector("#positionLabel"),
  bookDescription: document.querySelector("#bookDescription"),
  progressFill: document.querySelector("#progressFill"),
  wordCard: document.querySelector("#wordCard"),
  wordText: document.querySelector("#wordText"),
  phonetics: document.querySelector("#phonetics"),
  tagList: document.querySelector("#tagList"),
  meaning: document.querySelector("#meaning"),
  meaningZh: document.querySelector("#meaningZh"),
  meaningEn: document.querySelector("#meaningEn"),
  revealButton: document.querySelector("#revealButton"),
  favoriteButton: document.querySelector("#favoriteButton"),
  usButton: document.querySelector("#usButton"),
  ukButton: document.querySelector("#ukButton"),
  slowButton: document.querySelector("#slowButton"),
  unknownButton: document.querySelector("#unknownButton"),
  knownButton: document.querySelector("#knownButton"),
  knownCount: document.querySelector("#knownCount"),
  learningCount: document.querySelector("#learningCount"),
  favoriteCount: document.querySelector("#favoriteCount"),
  seenCount: document.querySelector("#seenCount"),
  exportButton: document.querySelector("#exportButton"),
  resetButton: document.querySelector("#resetButton"),
  toast: document.querySelector("#toast"),
};

const initialState = {
  bookId: "01-primary",
  mode: "unmastered",
  accent: "en-US",
  rate: 0.85,
  autoplay: true,
  words: {},
  positions: {},
};

let manifest = [];
let deck = [];
let queue = [];
let index = 0;
let revealed = false;
let touchStartX = null;
let dragX = 0;
let toastTimer = null;
let state = loadState();

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return { ...initialState, ...saved, words: saved.words || {}, positions: saved.positions || {} };
  } catch {
    return structuredClone(initialState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function currentWord() {
  return queue[index] || null;
}

function progressFor(word) {
  return state.words[word] || {
    status: "new",
    seen: 0,
    known: 0,
    unknown: 0,
    favorite: false,
    lastSeen: "",
  };
}

function queueKey() {
  return `${state.bookId}:${state.mode}`;
}

function buildQueue() {
  if (state.mode === "learning") {
    queue = deck.filter((item) => progressFor(item.w).status === "learning");
  } else if (state.mode === "unmastered") {
    queue = deck.filter((item) => progressFor(item.w).status !== "known");
  } else {
    queue = [...deck];
  }

  const storedIndex = Number(state.positions[queueKey()] || 0);
  index = queue.length ? Math.min(storedIndex, queue.length - 1) : 0;
}

async function loadBook(bookId, preservePosition = true) {
  const book = manifest.find((item) => item.id === bookId) || manifest[0];
  if (!book) return;

  els.bookDescription.textContent = "正在加载词库…";
  const response = await fetch(book.file);
  if (!response.ok) throw new Error(`Unable to load ${book.file}`);
  deck = await response.json();
  state.bookId = book.id;
  if (!preservePosition) state.positions[queueKey()] = 0;
  saveState();
  buildQueue();
  els.bookDescription.textContent = `${book.description} · ${book.count.toLocaleString()} 词`;
  renderCard(true);
  updateStats();
}

function renderCard(allowAutoplay = false) {
  const item = currentWord();
  revealed = false;
  els.meaning.hidden = true;
  els.revealButton.hidden = false;
  els.wordCard.classList.remove("exit-left", "exit-right");
  els.wordCard.style.transform = "";
  els.wordCard.style.opacity = "";

  if (!item) {
    els.wordText.textContent = state.mode === "learning" ? "没有错词" : "已完成";
    els.phonetics.textContent = "换一个词库或学习模式继续";
    els.tagList.innerHTML = "";
    els.meaningZh.textContent = "";
    els.meaningEn.textContent = "";
    els.revealButton.hidden = true;
    els.favoriteButton.hidden = true;
    updateProgress();
    return;
  }

  els.favoriteButton.hidden = false;
  els.wordText.textContent = item.w;
  els.tagList.innerHTML = (item.tags || [])
    .map((tag) => `<span class="tag">${TAG_LABELS[tag] || tag}</span>`)
    .join("");

  const phones = [];
  if (item.us) phones.push(`<span>US /${escapeHtml(item.us)}/</span>`);
  if (item.uk && item.uk !== item.us) phones.push(`<span>UK /${escapeHtml(item.uk)}/</span>`);
  els.phonetics.innerHTML = phones.join("") || "点击美音或英音练习发音";
  els.meaningZh.textContent = item.zh || "";
  els.meaningEn.textContent = item.en || "";
  els.meaningZh.hidden = !item.zh;
  els.meaningEn.hidden = !item.en;

  const progress = progressFor(item.w);
  els.favoriteButton.setAttribute("aria-pressed", String(Boolean(progress.favorite)));
  els.favoriteButton.textContent = progress.favorite ? "已收藏" : "收藏";
  updateProgress();

  if (allowAutoplay && state.autoplay) {
    window.setTimeout(() => speak(item.w, state.accent, state.rate), 120);
  }
}

function revealMeaning() {
  if (!currentWord()) return;
  revealed = true;
  els.meaning.hidden = false;
  els.revealButton.hidden = true;
}

function speak(text, lang = state.accent, rate = state.rate) {
  if (!("speechSynthesis" in window) || !text) {
    showToast("当前浏览器不支持语音朗读");
    return;
  }
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang;
  utterance.rate = Number(rate);
  const voices = speechSynthesis.getVoices();
  const exact = voices.find((voice) => voice.lang.toLowerCase() === lang.toLowerCase());
  const family = voices.find((voice) => voice.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase()));
  utterance.voice = exact || family || null;
  speechSynthesis.speak(utterance);
}

function markWord(status) {
  const item = currentWord();
  if (!item) return;

  const progress = progressFor(item.w);
  progress.status = status;
  progress.seen += 1;
  progress[status === "known" ? "known" : "unknown"] += 1;
  progress.lastSeen = new Date().toISOString();
  state.words[item.w] = progress;
  saveState();

  els.wordCard.classList.add(status === "known" ? "exit-right" : "exit-left");
  window.setTimeout(() => {
    const removeFromFilteredQueue =
      status === "known" && ["unmastered", "learning"].includes(state.mode);
    if (removeFromFilteredQueue) {
      queue.splice(index, 1);
      if (index >= queue.length) index = 0;
    } else {
      index += 1;
      if (index >= queue.length) index = 0;
    }
    state.positions[queueKey()] = index;
    saveState();
    renderCard(true);
    updateStats();
  }, 170);
}

function toggleFavorite() {
  const item = currentWord();
  if (!item) return;
  const progress = progressFor(item.w);
  progress.favorite = !progress.favorite;
  state.words[item.w] = progress;
  saveState();
  renderCard(false);
  updateStats();
}

function updateProgress() {
  const total = queue.length;
  const shown = total ? index + 1 : 0;
  els.positionLabel.textContent = `${shown.toLocaleString()} / ${total.toLocaleString()}`;
  els.progressFill.style.width = total ? `${(shown / total) * 100}%` : "0%";
}

function updateStats() {
  const relevantWords = deck.map((item) => progressFor(item.w));
  els.knownCount.textContent = relevantWords.filter((item) => item.status === "known").length.toLocaleString();
  els.learningCount.textContent = relevantWords.filter((item) => item.status === "learning").length.toLocaleString();
  els.favoriteCount.textContent = relevantWords.filter((item) => item.favorite).length.toLocaleString();
  els.seenCount.textContent = relevantWords.filter((item) => item.seen > 0).length.toLocaleString();
}

function exportCsv() {
  const book = manifest.find((item) => item.id === state.bookId);
  const rows = [["word", "us_phonetic", "uk_phonetic", "chinese", "english", "sources", "status", "seen", "known", "unknown", "favorite", "last_seen"]];
  for (const item of deck) {
    const p = progressFor(item.w);
    rows.push([
      item.w,
      item.us,
      item.uk,
      item.zh,
      item.en,
      (item.tags || []).join("|"),
      p.status,
      p.seen,
      p.known,
      p.unknown,
      p.favorite ? "yes" : "no",
      p.lastSeen,
    ]);
  }
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${book?.id || "vocabulary"}-progress-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  showToast("CSV 已导出");
}

function csvCell(value) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  els.toast.textContent = message;
  els.toast.classList.add("show");
  toastTimer = window.setTimeout(() => els.toast.classList.remove("show"), 1800);
}

function handlePointerDown(event) {
  touchStartX = event.clientX;
  dragX = 0;
  els.wordCard.setPointerCapture?.(event.pointerId);
}

function handlePointerMove(event) {
  if (touchStartX === null) return;
  dragX = event.clientX - touchStartX;
  const rotation = Math.max(-8, Math.min(8, dragX / 28));
  els.wordCard.style.transform = `translateX(${dragX}px) rotate(${rotation}deg)`;
  els.wordCard.style.opacity = String(Math.max(0.55, 1 - Math.abs(dragX) / 420));
}

function handlePointerUp() {
  if (touchStartX === null) return;
  const decision = Math.abs(dragX) > 72 ? (dragX > 0 ? "known" : "learning") : null;
  touchStartX = null;
  if (decision) {
    markWord(decision);
  } else {
    els.wordCard.style.transform = "";
    els.wordCard.style.opacity = "";
  }
}

function bindEvents() {
  els.bookSelect.addEventListener("change", () => loadBook(els.bookSelect.value, false));
  els.modeSelect.addEventListener("change", () => {
    state.mode = els.modeSelect.value;
    state.positions[queueKey()] = 0;
    saveState();
    buildQueue();
    renderCard(true);
  });
  els.settingsButton.addEventListener("click", () => {
    const open = els.settingsPanel.hidden;
    els.settingsPanel.hidden = !open;
    els.settingsButton.setAttribute("aria-expanded", String(open));
  });
  els.autoplayToggle.addEventListener("change", () => {
    state.autoplay = els.autoplayToggle.checked;
    saveState();
  });
  els.accentSelect.addEventListener("change", () => {
    state.accent = els.accentSelect.value;
    saveState();
    speak(currentWord()?.w);
  });
  els.rateInput.addEventListener("input", () => {
    state.rate = Number(els.rateInput.value);
    els.rateOutput.textContent = `${state.rate.toFixed(2)}×`;
    saveState();
  });
  els.revealButton.addEventListener("click", revealMeaning);
  els.wordText.addEventListener("click", () => speak(currentWord()?.w));
  els.favoriteButton.addEventListener("click", toggleFavorite);
  els.usButton.addEventListener("click", () => speak(currentWord()?.w, "en-US", state.rate));
  els.ukButton.addEventListener("click", () => speak(currentWord()?.w, "en-GB", state.rate));
  els.slowButton.addEventListener("click", () => speak(currentWord()?.w, state.accent, Math.max(0.5, state.rate - 0.25)));
  els.unknownButton.addEventListener("click", () => markWord("learning"));
  els.knownButton.addEventListener("click", () => markWord("known"));
  els.exportButton.addEventListener("click", exportCsv);
  els.resetButton.addEventListener("click", () => {
    if (!window.confirm("确认清除这个浏览器里的全部学习记录吗？词库文件不会删除。")) return;
    localStorage.removeItem(STORAGE_KEY);
    state = structuredClone(initialState);
    syncControls();
    loadBook(state.bookId, false);
    showToast("本机学习记录已清除");
  });
  els.wordCard.addEventListener("pointerdown", handlePointerDown);
  els.wordCard.addEventListener("pointermove", handlePointerMove);
  els.wordCard.addEventListener("pointerup", handlePointerUp);
  els.wordCard.addEventListener("pointercancel", handlePointerUp);
  window.addEventListener("keydown", (event) => {
    if (["SELECT", "INPUT"].includes(document.activeElement?.tagName)) return;
    if (event.key === "ArrowLeft") markWord("learning");
    if (event.key === "ArrowRight") markWord("known");
    if (event.key === "Enter") revealMeaning();
    if (event.key === " ") {
      event.preventDefault();
      speak(currentWord()?.w);
    }
  });
}

function syncControls() {
  els.bookSelect.value = state.bookId;
  els.modeSelect.value = state.mode;
  els.accentSelect.value = state.accent;
  els.autoplayToggle.checked = state.autoplay;
  els.rateInput.value = String(state.rate);
  els.rateOutput.textContent = `${Number(state.rate).toFixed(2)}×`;
}

async function init() {
  try {
    const response = await fetch("data/manifest.json");
    manifest = await response.json();
    els.bookSelect.innerHTML = manifest
      .map((book) => `<option value="${book.id}">${book.name} · ${book.count.toLocaleString()}</option>`)
      .join("");
    if (!manifest.some((book) => book.id === state.bookId)) state.bookId = manifest[0]?.id || "01-primary";
    syncControls();
    bindEvents();
    await loadBook(state.bookId, true);
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
  } catch (error) {
    console.error(error);
    els.wordText.textContent = "加载失败";
    els.phonetics.textContent = "请联网刷新后重试";
  }
}

init();
