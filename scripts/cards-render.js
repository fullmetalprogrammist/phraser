'use strict';

// ============================================================
// КОНСТАНТЫ
// ============================================================

const CARDS_URL = '/phraser/cards.json';
const META_KEY = 'phraser:meta';


// ============================================================
// LOCALSTORAGE — ОДИН ОБЪЕКТ НА ВСЁ ПРИЛОЖЕНИЕ
// ============================================================

function readAllMeta() {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return {};
    const obj = JSON.parse(raw);
    return (obj && typeof obj === 'object' && !Array.isArray(obj)) ? obj : {};
  } catch (_) {
    return {};
  }
}

function writeAllMeta(all) {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(all));
  } catch (_) { /* ignore */ }
}

function getMeta(cardId) {
  const all = readAllMeta();
  return all[cardId] || null;
}

function setMeta(cardId, meta) {
  const all = readAllMeta();
  all[cardId] = meta;
  writeAllMeta(all);
}

function clearAllMeta() {
  try {
    localStorage.removeItem(META_KEY);
  } catch (_) { /* ignore */ }
}


// ============================================================
// ВРЕМЯ
// ============================================================

function formatAgo(ts) {
  const diffMs = Date.now() - ts;

  if (diffMs < 0) return 'только что';

  const totalMinutes = Math.round(diffMs / (60 * 1000));

  if (totalMinutes < 1) return '1m ago';
  if (totalMinutes < 60) return `${totalMinutes}m ago`;

  const totalHours = Math.round(totalMinutes / 60);
  if (totalHours < 24) return `${totalHours}h ago`;

  const totalDays = Math.round(totalHours / 24);
  return `${totalDays}d ago`;
}

function calendarDaysAgo(ts) {
  const then = new Date(ts);
  const now = new Date();
  const thenMidnight = new Date(then.getFullYear(), then.getMonth(), then.getDate());
  const nowMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((nowMidnight - thenMidnight) / (24 * 60 * 60 * 1000));
}


// ============================================================
// ОЗВУЧКА (Web Speech API)
// ============================================================

const SPEECH_LANG_MAP = {
  en: 'en-US',
  ru: 'ru-RU',
  de: 'de-DE',
  fr: 'fr-FR',
  es: 'es-ES',
  it: 'it-IT',
  pt: 'pt-PT',
  ja: 'ja-JP',
  ko: 'ko-KR',
  zh: 'zh-CN',
};

function toSpeechLang(code) {
  if (!code) return 'en-US';
  if (SPEECH_LANG_MAP[code]) return SPEECH_LANG_MAP[code];
  if (/^[a-z]{2}-[A-Z]{2}$/.test(code)) return code;
  return code;
}

function pickVoice(langTag) {
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;
  let v = voices.find(v => v.lang === langTag);
  if (v) return v;
  const base = langTag.split('-')[0].toLowerCase();
  v = voices.find(v => v.lang.toLowerCase().startsWith(base));
  return v || null;
}

let currentSpeakBtn = null;

function speak(text, langCode, btn) {
  if (!window.speechSynthesis) {
    console.warn('speechSynthesis не поддерживается браузером');
    return;
  }

  // Повторное нажатие на активную кнопку — остановить озвучку
  if (btn && currentSpeakBtn === btn) {
    window.speechSynthesis.cancel();
    btn.classList.remove('speaking');
    currentSpeakBtn = null;
    return;
  }

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = toSpeechLang(langCode);
  const voice = pickVoice(utterance.lang);
  if (voice) utterance.voice = voice;

  if (currentSpeakBtn) currentSpeakBtn.classList.remove('speaking');
  currentSpeakBtn = btn;
  if (btn) btn.classList.add('speaking');

  utterance.onend = () => {
    if (btn) btn.classList.remove('speaking');
    if (currentSpeakBtn === btn) currentSpeakBtn = null;
  };
  utterance.onerror = () => {
    if (btn) btn.classList.remove('speaking');
    if (currentSpeakBtn === btn) currentSpeakBtn = null;
  };

  window.speechSynthesis.speak(utterance);
}

if (window.speechSynthesis) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.addEventListener('voiceschanged', () => {
    window.speechSynthesis.getVoices();
  });
}


// ============================================================
// GOOGLE TRANSLATE
// ============================================================

function getSelectedTextWithin(el) {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return '';
  const range = sel.getRangeAt(0);
  if (!el.contains(range.startContainer) || !el.contains(range.endContainer)) return '';
  const text = sel.toString().trim();
  return text;
}

function copyToClipboard(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  }
  return Promise.resolve(fallbackCopy(text));
}

function fallbackCopy(text) {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  } catch (_) { /* ignore */ }
}

function openInGoogleTranslate(text, langCode) {
  copyToClipboard(text);

  const from = (langCode || 'auto').toLowerCase();
  const allLangs = Object.keys(SPEECH_LANG_MAP);
  const fromCode = from.split('-')[0];
  const toCode = allLangs.find(c => c !== fromCode) || 'en';

  const url = 'https://translate.google.com/?sl=' + encodeURIComponent(fromCode) +
              '&tl=' + encodeURIComponent(toCode) +
              '&text=' + encodeURIComponent(text) +
              '&op=translate';
  window.open(url, '_blank', 'noopener,noreferrer');
}


// ============================================================
// ПРЕДНАСТРОЕННЫЕ ИНТЕРВАЛЫ
// ============================================================

const INTERVALS = {
  today:                { from: 0,  to: 1  },
  yesterday:            { from: 1,  to: 2  },
  day_before_yesterday: { from: 2,  to: 3  },
  three_days_ago:       { from: 3,  to: 4  },
  last_week:            { from: 7,  to: 14 },
  two_weeks_ago:        { from: 14, to: 30 },
  month_ago:            { from: 30, to: 60 },
  two_months_ago:       { from: 60, to: 120 },
};


// ============================================================
// СОСТОЯНИЕ
// ============================================================

const state = {
  cards: [],
  displayMode: 'order',
  topicFilter: null,
  intervalKey: null,
  filterDays: null,
  reviewTimeOrder: 'fresh',
  reverseLang: false,
  selectedTags: new Set(),   // выбранные теги для фильтра
  ui: new Map(),
  currentIndex: 0,
};

function getUi(cardId) {
  if (!state.ui.has(cardId)) {
    state.ui.set(cardId, { flipped: false, view: 'phrases' });
  }
  return state.ui.get(cardId);
}


// ============================================================
// ФИЛЬТРАЦИЯ И СОРТИРОВКА
// ============================================================

function matchesTopicFilter(card, prefix) {
  const t = card.topicId;
  if (typeof t !== 'string') return false;
  if (t === prefix) return true;
  const normalized = prefix.endsWith('/') ? prefix : prefix + '/';
  return t.startsWith(normalized);
}

function getLastReviewed(card) {
  const meta = getMeta(card.id);
  return meta && meta.lastReviewed ? meta.lastReviewed : null;
}

function byNewestFirst(a, b) {
  const ta = getLastReviewed(a);
  const tb = getLastReviewed(b);
  if (ta === null && tb === null) return 0;
  if (ta === null) return 1;
  if (tb === null) return -1;
  return tb - ta;
}

function byOldestFirst(a, b) {
  const ta = getLastReviewed(a);
  const tb = getLastReviewed(b);
  if (ta === null && tb === null) return 0;
  if (ta === null) return 1;
  if (tb === null) return -1;
  return ta - tb;
}

function getVisibleCards() {
  let list = state.cards.slice();

  if (state.topicFilter) {
    list = list.filter(card => matchesTopicFilter(card, state.topicFilter));
  }

  // Фильтр по тегам — дополнительный, не сбивает остальные
  if (state.selectedTags.size > 0) {
    list = list.filter(card => {
      const tags = Array.isArray(card.tags) ? card.tags : [];
      return tags.some(t => state.selectedTags.has(t));
    });
  }

  if (state.displayMode === 'days') {
    if (state.intervalKey && INTERVALS[state.intervalKey]) {
      const { from, to } = INTERVALS[state.intervalKey];
      list = list.filter(card => {
        const ts = getLastReviewed(card);
        if (!ts) return false;
        const d = calendarDaysAgo(ts);
        return d >= from && d < to;
      });
    } else if (state.filterDays !== null) {
      const n = state.filterDays;
      list = list.filter(card => {
        const ts = getLastReviewed(card);
        if (!ts) return false;
        return calendarDaysAgo(ts) >= n;
      });
    }
    list.sort(byNewestFirst);
    return list;
  }

  if (state.displayMode === 'unlearned') {
    list = list.filter(card => getLastReviewed(card) === null);
    list.sort(byNewestFirst);
    return list;
  }

  if (state.displayMode === 'review-time') {
    const studied = list.filter(card => getLastReviewed(card) !== null);
    if (state.reviewTimeOrder === 'old') {
      studied.sort(byOldestFirst);
    } else {
      studied.sort(byNewestFirst);
    }
    return studied;
  }

  return list;
}


// ============================================================
// РЕНДЕР
// ============================================================

const template = document.getElementById('card-template');
const container = document.getElementById('cards-container');
const counterEl = document.getElementById('card-counter');

let cardsEls = [];         // .card-slot элементы в порядке отображения
let isAnimating = false;   // защита от двойного переключения

function resetCardToDefault(index) {
  const slot = cardsEls[index];
  if (!slot) return;
  const cardEl = slot.querySelector('.card');
  if (!cardEl) return;
  const cardId = cardEl.dataset.cardId;
  const ui = getUi(cardId);
  if (!ui.flipped && ui.view === 'phrases') return;
  ui.flipped = false;
  ui.view = 'phrases';
  const card = state.cards.find(c => c.id === cardId);
  if (card) {
    renderBody(cardEl, card);
    updateViewButtons(cardEl, card);
  }
}

function render(resetPosition = false) {
  const visible = getVisibleCards();
  const prevId = resetPosition ? null : getCurrentCardId();

  container.innerHTML = '';
  cardsEls = [];

  if (visible.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'Нет карточек для отображения';
    container.appendChild(empty);
    updateCounter(0, 0);
    state.currentIndex = 0;
    return;
  }

  for (const card of visible) {
    const slot = document.createElement('div');
    slot.className = 'card-slot';
    slot.appendChild(buildCardElement(card));
    container.appendChild(slot);
    cardsEls.push(slot);
  }

  let idx = 0;
  if (prevId) {
    const found = visible.findIndex(c => c.id === prevId);
    if (found !== -1) idx = found;
  }
  state.currentIndex = idx;
  scrollToIndex(idx, false);
  updateCounter(idx + 1, cardsEls.length);
  resetCardToDefault(idx);
}

function getCurrentCardId() {
  const cardEl = cardsEls[state.currentIndex];
  if (!cardEl) return null;
  const inner = cardEl.querySelector('.card');
  return inner ? inner.dataset.cardId : null;
}

function buildCardElement(card) {
  const fragment = template.content.cloneNode(true);
  const el = fragment.querySelector('.card');
  el.dataset.cardId = card.id;

  el.querySelector('.card-topic').textContent = card.topicId || '';
  const lastReviewEl = el.querySelector('.card-last-review');
  const ts = getLastReviewed(card);
  lastReviewEl.textContent = ts ? `Выучил: ${formatAgo(ts)}` : 'Выучил: —';

  renderBody(el, card);

  el.querySelector('.btn-flip').addEventListener('click', () => {
    const ui = getUi(card.id);
    ui.flipped = !ui.flipped;
    ui.view = 'phrases';
    renderBody(el, card);
    updateViewButtons(el, card);
  });

  el.querySelector('.btn-dictionary').addEventListener('click', () => {
    if (!Array.isArray(card.dictionary) || card.dictionary.length === 0) return;
    const ui = getUi(card.id);
    ui.view = ui.view === 'dictionary' ? 'phrases' : 'dictionary';
    renderBody(el, card);
    updateViewButtons(el, card);
  });

  el.querySelector('.btn-commentary').addEventListener('click', () => {
    if (!Array.isArray(card.commentary) || card.commentary.length === 0) return;
    const ui = getUi(card.id);
    ui.view = ui.view === 'commentary' ? 'phrases' : 'commentary';
    renderBody(el, card);
    updateViewButtons(el, card);
  });

  el.querySelector('.btn-learned').addEventListener('click', () => {
    setMeta(card.id, { lastReviewed: Date.now() });
    const m = getMeta(card.id);
    lastReviewEl.textContent = `Выучил: ${formatAgo(m.lastReviewed)}`;
    if (state.displayMode !== 'order') {
      render();
    }
  });

  updateViewButtons(el, card);
  updateInfoButtons(el, card);
  return fragment;
}

// Извлекает чистый текст из строки с HTML-тегами (для озвучки и перевода)
function stripHtml(html) {
  if (html == null) return '';
  const div = document.createElement('div');
  div.innerHTML = String(html);
  return div.textContent || '';
}

function renderBody(el, card) {
  const ui = getUi(card.id);
  const body = el.querySelector('.card-body');
  body.innerHTML = '';

  if (ui.view === 'dictionary') {
    const list = card.dictionary || [];
    if (list.length === 0) {
      body.innerHTML = '<p class="phrase-ru">Словарь пуст</p>';
      return;
    }
    const ul = document.createElement('ul');
    for (const item of list) {
      if (item === '---') {
        ul.appendChild(document.createElement('hr'));
        continue;
      }
      const li = document.createElement('li');
      li.innerHTML = String(item).replace(/`([^`]+)`/g, '<b>$1</b>');
      ul.appendChild(li);
    }
    body.appendChild(ul);
    return;
  }

  if (ui.view === 'commentary') {
    const list = card.commentary || [];
    if (list.length === 0) {
      body.innerHTML = '<p class="phrase-ru">Комментариев нет</p>';
      return;
    }
    const ul = document.createElement('ul');
    for (const item of list) {
      if (item === '---') {
        ul.appendChild(document.createElement('hr'));
        continue;
      }
      const li = document.createElement('li');
      li.innerHTML = String(item).replace(/`([^`]+)`/g, '<b>$1</b>');
      ul.appendChild(li);
    }
    body.appendChild(ul);
    return;
  }

  const lang = card.lang || {};
  const source = lang.source;
  const target = lang.target;

  const initialSide = (lang.default === target) ? target : source;
  const oppositeSide = (initialSide === source) ? target : source;
  const baseSide = state.reverseLang ? oppositeSide : initialSide;
  const otherSide = (baseSide === source) ? target : source;
  const shown = ui.flipped ? otherSide : baseSide;

  const phrases = card.phrases || [];
  if (phrases.length === 0) {
    body.innerHTML = '<p class="phrase-ru">Нет фраз</p>';
    return;
  }

  for (const phrase of phrases) {
    const row = document.createElement('div');
    row.className = 'phrase-row';

    const html = phrase[shown] || phrase[source] || phrase[target] || '';

    let textLang;
    if (phrase[shown]) textLang = shown;
    else if (phrase[source]) textLang = source;
    else textLang = target;

    const p = document.createElement('p');
    p.className = 'phrase-text ' + (textLang === source ? 'phrase-en' : 'phrase-ru');
    p.innerHTML = html;
    row.appendChild(p);

    const text = stripHtml(html);
    if (text) {
      const speakBtn = document.createElement('button');
      speakBtn.type = 'button';
      speakBtn.className = 'btn-speak';
      speakBtn.title = 'Озвучить';
      speakBtn.innerHTML = '<span class="material-icons">volume_up</span>';
      speakBtn.addEventListener('click', () => {
        const selected = getSelectedTextWithin(p);
        const textToSpeak = selected || text;
        speak(textToSpeak, textLang, speakBtn);
      });
      row.appendChild(speakBtn);

      const translateBtn = document.createElement('button');
      translateBtn.type = 'button';
      translateBtn.className = 'btn-translate';
      translateBtn.title = 'Открыть в Google Translate';
      translateBtn.innerHTML = '<span class="material-icons">translate</span>';
      translateBtn.addEventListener('click', () => {
        const selected = getSelectedTextWithin(p);
        const textToTranslate = selected || text;
        openInGoogleTranslate(textToTranslate, textLang);
      });
      row.appendChild(translateBtn);
    }

    body.appendChild(row);
  }
}

function updateViewButtons(el, card) {
  const ui = getUi(card.id);
  const lang = card.lang || {};
  const source = lang.source;
  const target = lang.target;

  const flipBtn = el.querySelector('.btn-flip');
  if (source && target) {
    const initialSide = (lang.default === target) ? target : source;
    const oppositeSide = (initialSide === source) ? target : source;
    const baseSide = state.reverseLang ? oppositeSide : initialSide;
    const otherSide = (baseSide === source) ? target : source;
    const nextSide = ui.flipped ? baseSide : otherSide;
    flipBtn.textContent = String(nextSide).toUpperCase();
  }

  flipBtn.classList.toggle('active', ui.flipped && ui.view === 'phrases');
  el.querySelector('.btn-dictionary').classList.toggle('active', ui.view === 'dictionary');
  el.querySelector('.btn-commentary').classList.toggle('active', ui.view === 'commentary');
}

function hasPairedPhrase(card) {
  const lang = card.lang || {};
  const source = lang.source;
  const target = lang.target;
  if (!source || !target) return false;
  const phrases = card.phrases || [];
  return phrases.some(p => {
    const s = stripHtml(p[source] || '').trim();
    const t = stripHtml(p[target] || '').trim();
    return s.length > 0 && t.length > 0;
  });
}

function updateInfoButtons(el, card) {
  const flipBtn = el.querySelector('.btn-flip');
  const dictBtn = el.querySelector('.btn-dictionary');
  const commBtn = el.querySelector('.btn-commentary');

  const hasFlip = hasPairedPhrase(card);
  const hasDict = Array.isArray(card.dictionary) && card.dictionary.length > 0;
  const hasComm = Array.isArray(card.commentary) && card.commentary.length > 0;

  flipBtn.hidden = !hasFlip;
  dictBtn.hidden = !hasDict;
  commBtn.hidden = !hasComm;
}


// ============================================================
// СЛАЙДЕР: ПЕРЕЛИСТЫВАНИЕ
// ============================================================

function scrollToIndex(index, smooth) {
  const slot = cardsEls[index];
  if (!slot) return;
  const top = slot.getBoundingClientRect().top
            - container.getBoundingClientRect().top
            + container.scrollTop;
  container.scrollTo({
    top,
    behavior: smooth ? 'smooth' : 'auto',
  });
}

function goToIndex(index, smooth = true) {
  if (cardsEls.length === 0) return;
  const clamped = Math.max(0, Math.min(cardsEls.length - 1, index));
  if (clamped === state.currentIndex && smooth) return;
  const prev = state.currentIndex;
  state.currentIndex = clamped;
  scrollToIndex(clamped, smooth);
  updateCounter(clamped + 1, cardsEls.length);
  if (clamped !== prev) resetCardToDefault(clamped);
}

function goBy(delta) {
  if (isAnimating) return;
  goToIndex(state.currentIndex + delta);
  isAnimating = true;
  setTimeout(() => { isAnimating = false; }, 450);
}

// Колесо мыши / тачпад: перелистываем, если внутренний скролл card-body не поглощает
let wheelAccum = 0;
let wheelTimer = null;

container.addEventListener('wheel', (e) => {
  const body = e.target.closest && e.target.closest('.card-body');
  if (body) {
    const atTop = body.scrollTop <= 0;
    const atBottom = body.scrollTop + body.clientHeight >= body.scrollHeight - 1;
    if ((e.deltaY < 0 && !atTop) || (e.deltaY > 0 && !atBottom)) {
      return; // пусть скроллится содержимое карточки
    }
  }

  e.preventDefault();

  wheelAccum += e.deltaY;
  clearTimeout(wheelTimer);
  wheelTimer = setTimeout(() => { wheelAccum = 0; }, 200);

  if (Math.abs(wheelAccum) < 40) return;
  if (isAnimating) return;

  const dir = wheelAccum > 0 ? 1 : -1;
  wheelAccum = 0;
  goBy(dir);
}, { passive: false });

// Свайпы на тач-устройствах: scroll-snap уже даёт по одной карточке,
// но синхронизируем индекс по окончании скролла
let scrollSyncTimer = null;

container.addEventListener('scroll', () => {
  clearTimeout(scrollSyncTimer);
  scrollSyncTimer = setTimeout(() => {
    if (cardsEls.length === 0) return;
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < cardsEls.length; i++) {
      const slotTop = cardsEls[i].getBoundingClientRect().top
                    - container.getBoundingClientRect().top
                    + container.scrollTop;
      const dist = Math.abs(slotTop - container.scrollTop);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    if (best !== state.currentIndex) {
      state.currentIndex = best;
      updateCounter(best + 1, cardsEls.length);
      resetCardToDefault(best);
    }
  }, 120);
}, { passive: true });

// Клавиатура
window.addEventListener('keydown', (e) => {
  if (e.target && e.target.matches && e.target.matches('input, select, textarea')) return;
  if (e.key === 'ArrowDown' || e.key === 'PageDown') {
    e.preventDefault();
    goBy(1);
  } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
    e.preventDefault();
    goBy(-1);
  } else if (e.key === 'Home') {
    e.preventDefault();
    goToIndex(0);
  } else if (e.key === 'End') {
    e.preventDefault();
    goToIndex(cardsEls.length - 1);
  }
});


// ============================================================
// СЧЁТЧИК "СЕЙЧАС / ВСЕГО"
// ============================================================

function updateCounter(current, total) {
  counterEl.textContent = `${current} / ${total}`;
}


// ============================================================
// НИЖНЕЕ МЕНЮ
// ============================================================

const displayModeEl = document.getElementById('display-mode');
const filterSectionEl = document.getElementById('filter-section');
const intervalSelectEl = document.getElementById('interval-select');
const filterDaysInput = document.getElementById('filter-days');
const reviewTimeSectionEl = document.getElementById('review-time-section');
const reviewTimeOrderEl = document.getElementById('review-time-order');
const reverseLangBtn = document.getElementById('btn-reverse-lang');

function resetDaysSubmode() {
  state.intervalKey = null;
  state.filterDays = null;
  intervalSelectEl.value = '';
  filterDaysInput.value = '';
}

displayModeEl.addEventListener('change', (e) => {
  const mode = e.target.value;
  state.displayMode = mode;

  if (mode === 'days') {
    filterSectionEl.hidden = false;
    reviewTimeSectionEl.hidden = true;
    resetDaysSubmode();
  } else if (mode === 'review-time') {
    filterSectionEl.hidden = true;
    reviewTimeSectionEl.hidden = false;
    resetDaysSubmode();
  } else {
    filterSectionEl.hidden = true;
    reviewTimeSectionEl.hidden = true;
    resetDaysSubmode();
  }
  render(true);
});

reviewTimeOrderEl.addEventListener('change', (e) => {
  state.reviewTimeOrder = e.target.value;
  render(true);
});

intervalSelectEl.addEventListener('change', (e) => {
  const key = e.target.value;
  if (!key) {
    state.intervalKey = null;
  } else {
    state.intervalKey = key;
    state.filterDays = null;
    filterDaysInput.value = '';
  }
  render(true);
});

document.getElementById('btn-apply-filter').addEventListener('click', () => {
  const n = parseInt(filterDaysInput.value, 10);
  if (!Number.isFinite(n) || n < 1) {
    state.filterDays = null;
  } else {
    state.filterDays = n;
    state.intervalKey = null;
    intervalSelectEl.value = '';
  }
  render(true);
});

reverseLangBtn.addEventListener('click', () => {
  state.reverseLang = !state.reverseLang;
  reverseLangBtn.classList.toggle('active', state.reverseLang);
  render();
});

document.getElementById('btn-home').addEventListener('click', () => {
  window.location.href = '/phraser/';
});

document.getElementById('btn-clear-meta').addEventListener('click', () => {
  if (confirm('Удалить всю метаинформацию о повторениях?')) {
    clearAllMeta();
    render(true);
  }
});


// ============================================================
// ФИЛЬТР ПО ТЕГАМ
// ============================================================

const tagsBtn = document.getElementById('btn-tags');
const tagsDropdown = document.getElementById('tags-dropdown');
const tagsList = document.getElementById('tags-list');
const tagsReset = document.getElementById('tags-reset');
const tagsCount = document.getElementById('tags-count');

// Собирает все уникальные теги из всех карточек
function getAllTags() {
  const set = new Set();
  for (const card of state.cards) {
    if (Array.isArray(card.tags)) {
      for (const t of card.tags) set.add(t);
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'ru'));
}

// Рисует список чекбоксов в выпадашке
function renderTagsList() {
  tagsList.innerHTML = '';
  const all = getAllTags();
  for (const tag of all) {
    const item = document.createElement('label');
    item.className = 'tags-dropdown-item';

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = state.selectedTags.has(tag);
    cb.addEventListener('change', () => {
      if (cb.checked) state.selectedTags.add(tag);
      else state.selectedTags.delete(tag);
      updateTagsCount();
      render(true);
    });

    const span = document.createElement('span');
    span.textContent = tag;

    item.appendChild(cb);
    item.appendChild(span);
    tagsList.appendChild(item);
  }
}

// Показывает количество выбранных тегов на кнопке
function updateTagsCount() {
  tagsCount.textContent = state.selectedTags.size > 0
    ? `(${state.selectedTags.size})`
    : '';
}

tagsBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  tagsDropdown.hidden = !tagsDropdown.hidden;
  if (!tagsDropdown.hidden) renderTagsList();
});

tagsReset.addEventListener('click', () => {
  state.selectedTags.clear();
  updateTagsCount();
  renderTagsList();
  render(true);
});

// Закрытие выпадашки по клику вне её
document.addEventListener('click', (e) => {
  if (!tagsDropdown.hidden &&
      !tagsDropdown.contains(e.target) &&
      !tagsBtn.contains(e.target)) {
    tagsDropdown.hidden = true;
  }
});


// ============================================================
// ЗАГРУЗКА ДАННЫХ
// ============================================================

async function loadCards() {
  const params = new URLSearchParams(window.location.search);
  const topicId = params.get('topicId');
  if (topicId) {
    state.topicFilter = topicId;
  }

  displayModeEl.value = state.displayMode;
  filterSectionEl.hidden = true;
  reviewTimeSectionEl.hidden = true;
  reviewTimeOrderEl.value = state.reviewTimeOrder;
  reverseLangBtn.classList.toggle('active', state.reverseLang);
  updateTagsCount();

  try {
    const res = await fetch(CARDS_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    state.cards = Array.isArray(data.card) ? data.card : [];
    render(true);
  } catch (e) {
    console.error('Ошибка загрузки карточек:', e);
    container.innerHTML = '<div class="empty-state">Не удалось загрузить карточки</div>';
  }
}

document.addEventListener('DOMContentLoaded', loadCards);