const LEGACY_STORAGE_KEY = "yuhong-vocabulary-v1";
const STORAGE_PREFIX = "yuhong-vocabulary-v2";
const SESSION_KEY = "yuhong-vocabulary-session-v1";
const ACCOUNTS_URL = "config/accounts.json";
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
  loginScreen: document.querySelector("#loginScreen"),
  loginForm: document.querySelector("#loginForm"),
  usernameInput: document.querySelector("#usernameInput"),
  passwordInput: document.querySelector("#passwordInput"),
  loginButton: document.querySelector("#loginButton"),
  loginError: document.querySelector("#loginError"),
  appShell: document.querySelector("#appShell"),
  userBadge: document.querySelector("#userBadge"),
  logoutButton: document.querySelector("#logoutButton"),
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
let accounts = [];
let currentUser = null;
let deck = [];
let queue = [];
let index = 0;
let revealed = false;
let touchStartX = null;
let dragX = 0;
let toastTimer = null;
let state = structuredClone(initialState);

function storageKey(username) {
  return `${STORAGE_PREFIX}:${encodeURIComponent(username)}`;
}

function loadState() {
  try {
    const key = storageKey(currentUser.username);
    let raw = localStorage.getItem(key);
    if (!raw && currentUser.username === "roy") {
      raw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (raw) {
        localStorage.setItem(key, raw);
        localStorage.removeItem(LEGACY_STORAGE_KEY);
      }
    }
    const saved = JSON.parse(raw || "{}");
    return { ...initialState, ...saved, words: saved.words || {}, positions: saved.positions || {} };
  } catch {
    return structuredClone(initialState);
  }
}

function saveState() {
  if (!currentUser) return;
  localStorage.setItem(storageKey(currentUser.username), JSON.stringify(state));
}

function base64ToBytes(value) {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

function sha256HexFallback(message) {
  const constants = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4,
    0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe,
    0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f,
    0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7,
    0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc,
    0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
    0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116,
    0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
    0xc67178f2,
  ]);
  const source = new TextEncoder().encode(message);
  const byteLength = Math.ceil((source.length + 9) / 64) * 64;
  const buffer = new Uint8Array(byteLength);
  buffer.set(source);
  buffer[source.length] = 0x80;
  const view = new DataView(buffer.buffer);
  const bitLength = source.length * 8;
  view.setUint32(byteLength - 8, Math.floor(bitLength / 0x100000000), false);
  view.setUint32(byteLength - 4, bitLength >>> 0, false);

  const hash = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const words = new Uint32Array(64);
  const rotateRight = (value, amount) => (value >>> amount) | (value << (32 - amount));

  for (let offset = 0; offset < byteLength; offset += 64) {
    for (let i = 0; i < 16; i += 1) words[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotateRight(words[i - 15], 7) ^ rotateRight(words[i - 15], 18) ^ (words[i - 15] >>> 3);
      const s1 = rotateRight(words[i - 2], 17) ^ rotateRight(words[i - 2], 19) ^ (words[i - 2] >>> 10);
      words[i] = (words[i - 16] + s0 + words[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, h] = hash;
    for (let i = 0; i < 64; i += 1) {
      const sum1 = rotateRight(e, 6) ^ rotateRight(e, 11) ^ rotateRight(e, 25);
      const choose = (e & f) ^ (~e & g);
      const temp1 = (h + sum1 + choose + constants[i] + words[i]) >>> 0;
      const sum0 = rotateRight(a, 2) ^ rotateRight(a, 13) ^ rotateRight(a, 22);
      const majority = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (sum0 + majority) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    hash[0] = (hash[0] + a) >>> 0;
    hash[1] = (hash[1] + b) >>> 0;
    hash[2] = (hash[2] + c) >>> 0;
    hash[3] = (hash[3] + d) >>> 0;
    hash[4] = (hash[4] + e) >>> 0;
    hash[5] = (hash[5] + f) >>> 0;
    hash[6] = (hash[6] + g) >>> 0;
    hash[7] = (hash[7] + h) >>> 0;
  }
  return Array.from(hash, (value) => value.toString(16).padStart(8, "0")).join("");
}

function constantTimeTextMatch(actual, expected) {
  if (actual.length !== expected.length) return false;
  let difference = 0;
  for (let i = 0; i < actual.length; i += 1) {
    difference |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return difference === 0;
}

async function verifyPassword(password, account) {
  if (!window.crypto?.subtle) {
    let digest = `${account.salt}:${password}`;
    for (let i = 0; i < account.fallbackIterations; i += 1) digest = sha256HexFallback(digest);
    return constantTimeTextMatch(digest, account.fallbackVerifier || "");
  }
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: base64ToBytes(account.salt),
      iterations: account.iterations,
    },
    key,
    256
  );
  const actual = new Uint8Array(bits);
  const expected = base64ToBytes(account.verifier);
  if (actual.length !== expected.length) return false;
  let difference = 0;
  for (let i = 0; i < actual.length; i += 1) difference |= actual[i] ^ expected[i];
  return difference === 0;
}

async function enterApp(account) {
  currentUser = { username: account.username, displayName: account.displayName || account.username };
  sessionStorage.setItem(SESSION_KEY, currentUser.username);
  state = loadState();
  els.userBadge.textContent = currentUser.displayName;
  els.loginScreen.hidden = true;
  els.appShell.hidden = false;
  await loadVocabulary();
}

async function handleLogin(event) {
  event.preventDefault();
  els.loginError.textContent = "";
  els.loginButton.disabled = true;
  els.loginButton.textContent = "正在登录…";
  try {
    const username = els.usernameInput.value.trim().toLowerCase();
    const account = accounts.find((item) => item.username.toLowerCase() === username && item.enabled !== false);
    const valid = account && (await verifyPassword(els.passwordInput.value, account));
    if (!valid) {
      els.loginError.textContent = "用户名或密码不正确";
      els.passwordInput.select();
      return;
    }
    await enterApp(account);
  } catch (error) {
    console.error(error);
    els.loginError.textContent = error.message || "登录失败，请刷新后重试";
  } finally {
    els.loginButton.disabled = false;
    els.loginButton.textContent = "登录";
  }
}

function logout() {
  sessionStorage.removeItem(SESSION_KEY);
  window.location.reload();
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
  els.logoutButton.addEventListener("click", logout);
  els.resetButton.addEventListener("click", () => {
    if (!window.confirm("确认清除当前账号在这个浏览器里的全部学习记录吗？词库文件不会删除。")) return;
    localStorage.removeItem(storageKey(currentUser.username));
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

async function loadVocabulary() {
  const response = await fetch("data/manifest.json");
  if (!response.ok) throw new Error("词库清单加载失败");
  manifest = await response.json();
  els.bookSelect.innerHTML = manifest
    .map((book) => `<option value="${book.id}">${book.name} · ${book.count.toLocaleString()}</option>`)
    .join("");
  if (!manifest.some((book) => book.id === state.bookId)) state.bookId = manifest[0]?.id || "01-primary";
  syncControls();
  bindEvents();
  await loadBook(state.bookId, true);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
}

async function init() {
  els.loginForm.addEventListener("submit", handleLogin);
  try {
    const response = await fetch(ACCOUNTS_URL, { cache: "no-store" });
    if (!response.ok) throw new Error("账号配置加载失败");
    const config = await response.json();
    accounts = config.accounts || [];
    const sessionUsername = sessionStorage.getItem(SESSION_KEY);
    const sessionAccount = accounts.find(
      (item) => item.username === sessionUsername && item.enabled !== false
    );
    if (sessionAccount) {
      await enterApp(sessionAccount);
    } else {
      sessionStorage.removeItem(SESSION_KEY);
      els.usernameInput.focus();
    }
  } catch (error) {
    console.error(error);
    els.loginError.textContent = "网站配置加载失败，请联网刷新后重试";
  }
}

init();
