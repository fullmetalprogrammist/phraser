'use strict';

// ============================================================
// Константы и утилиты
// ============================================================

const META_PREFIX = 'phraser:meta:';
const CARDS_URL = '/phraser/cards.json';

// ---------- localStorage ----------

function getMeta(cardId) {
  try {
    const raw = localStorage.getItem(META_PREFIX + cardId);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

function setMeta(cardId, meta) {
  try {
    localStorage.setItem(META_PREFIX + cardId, JSON.stringify(meta));
  } catch (_) { /* ignore */ }
}

function clearAllMeta() {
  const keys = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(META_PREFIX)) keys.push(k);
  }
  keys.forEach(k => localStorage.removeItem(k));
}

// ---------- Время ----------

function formatAgo(ts) {
  const diffMs = Date.now() - ts;
  if (diffMs < 60 * 1000) return '1m ago';
  const minutes = Math.floor(diffMs / (60 * 1000));
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

// Календарные дни между двумя датами (0 = сегодня, 1 = вчера и т.д.)
function calendarDaysAgo(ts) {
  const then = new Date(ts);
  const now = new Date();
  const thenMidnight = new Date(then.getFullYear(), then.getMonth(), then.getDate());
  const nowMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((nowMidnight - thenMidnight) / (24 * 60 * 60 * 1000));
}

// ============================================================
// Состояние
// ============================================================

const state = {
  cards: [],            // исходный массив карточек из json
  displayMode: 'order', // 'order' | 'review-time' | 'unlearned'
  filterDays: null,     // null | число (календарных дней)
  topicFilter: null,    // null | строка (префикс topicId из URL)
  ui: new Map(),        // cardId -> { flipped, view }
};

function getUi(cardId) {
  if (!state.ui.has(cardId)) {
    state.ui.set(cardId, { flipped: false, view: 'phrases' });
  }
  return state.ui.get(cardId);
}

// ============================================================
// Фильтрация и сортировка
// ============================================================

function matchesTopicFilter(card, prefix) {
  const t = card.topicId;
  if (typeof t !== 'string') return false;
  if (t === prefix) return true;
  const normalized = prefix.endsWith('/') ? prefix : prefix + '/';
  return t.startsWith(normalized);
}

function getVisibleCards() {
  let list = state.cards.slice();

  // Фильтр по topicId из URL (префикс с учётом границы сегмента)
  if (state.topicFilter) {
    list = list.filter(card => matchesTopicFilter(card, state.topicFilter));
  }

  // Фильтр по давности (календарные дни)
  if (state.filterDays !== null) {
    list = list.filter(card => {
      const meta = getMeta(card.id);
      if (!meta || !meta.lastReviewed) return false;
      return calendarDaysAgo(meta.lastReviewed) === state.filterDays;
    });
  }

  // Режим отображения
  if (state.displayMode === 'unlearned') {
    list = list.filter(card => {
      const meta = getMeta(card.id);
      return !meta || !meta.lastReviewed;
    });
  } else if (state.displayMode === 'review-time') {
    list.sort((a, b) => {
      const ma = getMeta(a.id);
      const mb = getMeta(b.id);
      const ta = ma && ma.lastReviewed ? ma.lastReviewed : 0;
      const tb = mb && mb.lastReviewed ? mb.lastReviewed : 0;
      return ta - tb;
    });
  }

  return list;
}

// ============================================================
// Рендер
// ============================================================

const template = document.getElementById('card-template');
const container = document.getElementById('cards-container');
const counterEl = document.getElementById('card-counter');

function render() {
  const visible = getVisibleCards();
  container.innerHTML = '';

  if (visible.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'Нет карточек для отображения';
    container.appendChild(empty);
    updateCounter(0, 0);
    return;
  }

  for (const card of visible) {
    container.appendChild(buildCardElement(card));
  }

  updateCounter(0, visible.length);
  updateCurrentCounter();
}

function buildCardElement(card) {
  const fragment = template.content.cloneNode(true);
  const el = fragment.querySelector('.card');
  el.dataset.cardId = card.id;

  // Заголовок
  el.querySelector('.card-topic').textContent = card.topicId || '';
  const lastReviewEl = el.querySelector('.card-last-review');
  const meta = getMeta(card.id);
  if (meta && meta.lastReviewed) {
    lastReviewEl.textContent = `пред. повтор: ${formatAgo(meta.lastReviewed)}`;
  } else {
    lastReviewEl.textContent = 'пред. повтор: —';
  }

  // Тело
  renderBody(el, card);

  // Кнопки
  el.querySelector('.btn-flip').addEventListener('click', () => {
    const ui = getUi(card.id);
    ui.flipped = !ui.flipped;
    ui.view = 'phrases';
    renderBody(el, card);
    updateViewButtons(el, card.id);
  });

  el.querySelector('.btn-dictionary').addEventListener('click', () => {
    const ui = getUi(card.id);
    ui.view = ui.view === 'dictionary' ? 'phrases' : 'dictionary';
    renderBody(el, card);
    updateViewButtons(el, card.id);
  });

  el.querySelector('.btn-commentary').addEventListener('click', () => {
    const ui = getUi(card.id);
    ui.view = ui.view === 'commentary' ? 'phrases' : 'commentary';
    renderBody(el, card);
    updateViewButtons(el, card.id);
  });

  el.querySelector('.btn-learned').addEventListener('click', () => {
    setMeta(card.id, { lastReviewed: Date.now() });
    const m = getMeta(card.id);
    lastReviewEl.textContent = `пред. повтор: ${formatAgo(m.lastReviewed)}`;
    if (state.displayMode === 'unlearned' || state.filterDays !== null) {
      render();
    }
  });

  updateViewButtons(el, card.id);
  return fragment;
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
      const li = document.createElement('li');
      li.textContent = item;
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
      const li = document.createElement('li');
      li.textContent = item;
      ul.appendChild(li);
    }
    body.appendChild(ul);
    return;
  }

    // Фразы
    const lang = card.lang || {};
    const source = lang.source;
    const target = lang.target;

    // Какая сторона показывается изначально
    const initialSide = (lang.default === target) ? target : source;
    // Противоположная сторона
    const oppositeSide = (initialSide === source) ? target : source;

    const shown = ui.flipped ? oppositeSide : initialSide;

    const phrases = card.phrases || [];
    if (phrases.length === 0) {
        body.innerHTML = '<p class="phrase-ru">Нет фраз</p>';
        return;
    }

    for (const phrase of phrases) {
        const p = document.createElement('p');
        const text = phrase[shown] || phrase[source] || phrase[target] || '';
        p.textContent = text;
        p.className = shown === source ? 'phrase-en' : 'phrase-ru';
        body.appendChild(p);
    }
}

function updateViewButtons(el, cardId) {
  const ui = getUi(cardId);
  el.querySelector('.btn-dictionary').classList.toggle('active', ui.view === 'dictionary');
  el.querySelector('.btn-commentary').classList.toggle('active', ui.view === 'commentary');
  el.querySelector('.btn-flip').classList.toggle('active', ui.flipped && ui.view === 'phrases');
}

// ============================================================
// Счётчик "сейчас / всего"
// ============================================================

let currentCounter = { current: 0, total: 0 };

function updateCounter(current, total) {
  currentCounter = { current, total };
  counterEl.textContent = `${current} / ${total}`;
}

function updateCurrentCounter() {
  const cards = container.querySelectorAll('.card');
  if (cards.length === 0) {
    updateCounter(0, 0);
    return;
  }
  const top = window.scrollY + 1;
  let currentIndex = 0;
  for (let i = 0; i < cards.length; i++) {
    const rect = cards[i].getBoundingClientRect();
    const absoluteTop = rect.top + window.scrollY;
    if (absoluteTop <= top) {
      currentIndex = i;
    } else {
      break;
    }
  }
  updateCounter(currentIndex + 1, cards.length);
}

let scrollTick = false;
window.addEventListener('scroll', () => {
  if (!scrollTick) {
    scrollTick = true;
    requestAnimationFrame(() => {
      updateCurrentCounter();
      scrollTick = false;
    });
  }
}, { passive: true });

// ============================================================
// Нижнее меню
// ============================================================

document.getElementById('btn-home').addEventListener('click', () => {
  window.location.href = '/phraser/';
});

document.getElementById('display-mode').addEventListener('change', (e) => {
  state.displayMode = e.target.value;
  render();
});

document.getElementById('btn-apply-filter').addEventListener('click', () => {
  const input = document.getElementById('filter-days');
  const val = input.value.trim();
  if (val === '') {
    state.filterDays = null;
  } else {
    const n = parseInt(val, 10);
    state.filterDays = Number.isFinite(n) && n >= 0 ? n : null;
  }
  render();
});

document.getElementById('btn-clear-meta').addEventListener('click', () => {
  if (confirm('Удалить всю метаинформацию о повторениях?')) {
    clearAllMeta();
    render();
  }
});

// ============================================================
// Загрузка данных
// ============================================================

async function loadCards() {
  // читаем ?topicId=... из URL
  const params = new URLSearchParams(window.location.search);
  const topicId = params.get('topicId');
  if (topicId) {
    state.topicFilter = topicId;
  }

  try {
    const res = await fetch(CARDS_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    state.cards = Array.isArray(data.card) ? data.card : [];
    render();
  } catch (e) {
    console.error('Ошибка загрузки карточек:', e);
    container.innerHTML = '<div class="empty-state">Не удалось загрузить карточки</div>';
  }
}

document.addEventListener('DOMContentLoaded', loadCards);