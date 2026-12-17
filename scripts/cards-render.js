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

  // Дата в будущем (часы разошлись, тестовые данные и т.п.)
  if (diffMs < 0) return 'только что';

  const totalMinutes = Math.round(diffMs / (60 * 1000));

  if (totalMinutes < 1) return '1m ago';
  if (totalMinutes < 60) return `${totalMinutes}m ago`;

  const totalHours = Math.round(totalMinutes / 60);
  if (totalHours < 24) return `${totalHours}h ago`;

  const totalDays = Math.round(totalHours / 24);
  return `${totalDays}d ago`;
}

// Календарные дни между датой и сегодняшней полуночью
// 0 = сегодня, 1 = вчера, 2 = позавчера и т.д.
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

// Маппинг кодов языков из карточек (en, ru) в BCP 47 для speechSynthesis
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
  // при необходимости добавьте остальные
};

function toSpeechLang(code) {
  if (!code) return 'en-US';
  if (SPEECH_LANG_MAP[code]) return SPEECH_LANG_MAP[code];
  // если код уже в формате xx-YY — оставляем как есть
  if (/^[a-z]{2}-[A-Z]{2}$/.test(code)) return code;
  return code;
}

// Подобрать голос под язык (если доступен)
function pickVoice(langTag) {
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;
  // 1) точное совпадение
  let v = voices.find(v => v.lang === langTag);
  if (v) return v;
  // 2) совпадение по базовому коду (en-US → en-*)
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

  // Останавливаем предыдущее произношение
  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = toSpeechLang(langCode);
  const voice = pickVoice(utterance.lang);
  if (voice) utterance.voice = voice;

  // Подсветка кнопки на время произношения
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

// Голоса могут загружаться асинхронно — прогреем список заранее
if (window.speechSynthesis) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.addEventListener('voiceschanged', () => {
    window.speechSynthesis.getVoices();
  });
}


// ============================================================
// GOOGLE TRANSLATE
// ============================================================

// Возвращает выделенный текст, если выделение находится внутри элемента el.
// Иначе — пустую строку.
function getSelectedTextWithin(el) {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return '';
  const range = sel.getRangeAt(0);
  // Проверяем, что и начало, и конец выделения лежат внутри el
  if (!el.contains(range.startContainer) || !el.contains(range.endContainer)) return '';
  const text = sel.toString().trim();
  return text;
}

// Открывает новую вкладку Google Translate с заданным текстом и языком.
// speechLang — код языка текста (source или target, в зависимости от стороны).
function openInGoogleTranslate(text, langCode) {
  const from = (langCode || 'auto').toLowerCase();
  // Google Translate принимает sl=auto|en|ru|..., а tl — целевой язык.
  // Целевой язык в карточке — противоположный текущему:
  // если озвучиваем/показываем source (en), переводим в target (ru),
  // и наоборот.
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
// [from, to) — полуоткрытый интервал по d = calendarDaysAgo(ts)
// ============================================================

const INTERVALS = {
  today:                { from: 0,  to: 1  },  // d === 0
  yesterday:            { from: 1,  to: 2  },  // d === 1
  day_before_yesterday: { from: 2,  to: 3  },  // d === 2
  three_days_ago:       { from: 3,  to: 4  },  // d === 3
  last_week:            { from: 7,  to: 14 },  // 7 <= d < 14
  two_weeks_ago:        { from: 14, to: 30 },  // 14 <= d < 30
  month_ago:            { from: 30, to: 60 },  // 30 <= d < 60
  two_months_ago:       { from: 60, to: 120 }, // 60 <= d < 120
};


// ============================================================
// СОСТОЯНИЕ
// ============================================================

const state = {
  cards: [],            // исходный массив карточек из json
  displayMode: 'order', // 'order' | 'review-time' | 'unlearned' | 'days'
  topicFilter: null,    // null | строка (префикс topicId из URL)
  intervalKey: null,    // null | ключ из INTERVALS
  filterDays: null,     // null | число (режим d >= N)
  ui: new Map(),        // cardId -> { flipped, view }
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

function getVisibleCards() {
  let list = state.cards.slice();

  // Базовый контекст: тема из URL
  if (state.topicFilter) {
    list = list.filter(card => matchesTopicFilter(card, state.topicFilter));
  }

  // Режим «По давности»
  if (state.displayMode === 'days') {
    // Подрежим 1: преднастроенный интервал
    if (state.intervalKey && INTERVALS[state.intervalKey]) {
      const { from, to } = INTERVALS[state.intervalKey];
      return list.filter(card => {
        const ts = getLastReviewed(card);
        if (!ts) return false;
        const d = calendarDaysAgo(ts);
        return d >= from && d < to;
      });
    }
    // Подрежим 2: число дней — всё, что старше N дней назад (d >= N)
    if (state.filterDays !== null) {
      const n = state.filterDays;
      return list.filter(card => {
        const ts = getLastReviewed(card);
        if (!ts) return false;
        return calendarDaysAgo(ts) >= n;
      });
    }
    // Ничего не выбрано — показываем все карточки темы
    return list;
  }

  // «Не изученные»
  if (state.displayMode === 'unlearned') {
    return list.filter(card => getLastReviewed(card) === null);
  }

  // «По времени повторения» — только изученные, сортировка по давности
  if (state.displayMode === 'review-time') {
    const studied = list.filter(card => getLastReviewed(card) !== null);
    studied.sort((a, b) => getLastReviewed(a) - getLastReviewed(b));
    return studied;
  }

  // «По порядку» — все карточки темы в порядке json
  return list;
}


// ============================================================
// РЕНДЕР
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
  const ts = getLastReviewed(card);
  lastReviewEl.textContent = ts ? `Выучил: ${formatAgo(ts)}` : 'Выучил: —';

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
    if (!Array.isArray(card.dictionary) || card.dictionary.length === 0) return;
    const ui = getUi(card.id);
    ui.view = ui.view === 'dictionary' ? 'phrases' : 'dictionary';
    renderBody(el, card);
    updateViewButtons(el, card.id);
  });

  el.querySelector('.btn-commentary').addEventListener('click', () => {
    if (!Array.isArray(card.commentary) || card.commentary.length === 0) return;
    const ui = getUi(card.id);
    ui.view = ui.view === 'commentary' ? 'phrases' : 'commentary';
    renderBody(el, card);
    updateViewButtons(el, card.id);
  });

  el.querySelector('.btn-learned').addEventListener('click', () => {
    setMeta(card.id, { lastReviewed: Date.now() });
    const m = getMeta(card.id);
    lastReviewEl.textContent = `Выучил: ${formatAgo(m.lastReviewed)}`;
    // Если активен режим, где важна дата повторения — перерисуем список
    if (state.displayMode !== 'order') {
      render();
    }
  });

  updateViewButtons(el, card.id);
  updateInfoButtons(el, card);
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

  // Начальная сторона = default (если default === target — показываем перевод,
  // иначе оригинал). Переворот переключает на противоположную сторону.
  const initialSide = (lang.default === target) ? target : source;
  const oppositeSide = (initialSide === source) ? target : source;
  const shown = ui.flipped ? oppositeSide : initialSide;

  // Язык для озвучки: по коду языка из lang (source/target)
  const speechLang = shown === source ? source : target;

  const phrases = card.phrases || [];
  if (phrases.length === 0) {
    body.innerHTML = '<p class="phrase-ru">Нет фраз</p>';
    return;
  }

    for (const phrase of phrases) {
        const row = document.createElement('div');
        row.className = 'phrase-row';

        const p = document.createElement('p');
        p.className = 'phrase-text ' + (shown === source ? 'phrase-en' : 'phrase-ru');
        p.textContent = phrase[shown] || phrase[source] || phrase[target] || '';
        row.appendChild(p);

        const text = phrase[shown] || phrase[source] || phrase[target] || '';
        if (text) {
            const speakBtn = document.createElement('button');
            speakBtn.type = 'button';
            speakBtn.className = 'btn-speak';
            speakBtn.title = 'Озвучить';
            speakBtn.innerHTML = '<span class="material-icons">volume_up</span>';
            speakBtn.addEventListener('click', () => speak(text, speechLang, speakBtn));
            row.appendChild(speakBtn);

            const translateBtn = document.createElement('button');
            translateBtn.type = 'button';
            translateBtn.className = 'btn-translate';
            translateBtn.title = 'Открыть в Google Translate';
            translateBtn.innerHTML = '<span class="material-icons">translate</span>';
            translateBtn.addEventListener('click', () => {
                // Если пользователь выделил фрагмент внутри этой фразы —
                // отправляем только его, иначе — всю фразу.
                const selected = getSelectedTextWithin(p);
                const textToTranslate = selected || text;
                openInGoogleTranslate(textToTranslate, shown, shown === source ? target : source);
            });
            row.appendChild(translateBtn);
        }

        body.appendChild(row);
    }
}

function updateViewButtons(el, cardId) {
  const ui = getUi(cardId);
  el.querySelector('.btn-dictionary').classList.toggle('active', ui.view === 'dictionary');
  el.querySelector('.btn-commentary').classList.toggle('active', ui.view === 'commentary');
  el.querySelector('.btn-flip').classList.toggle('active', ui.flipped && ui.view === 'phrases');
}

function updateInfoButtons(el, card) {
  const dictBtn = el.querySelector('.btn-dictionary');
  const commBtn = el.querySelector('.btn-commentary');

  const hasDict = Array.isArray(card.dictionary) && card.dictionary.length > 0;
  const hasComm = Array.isArray(card.commentary) && card.commentary.length > 0;

  dictBtn.disabled = !hasDict;
  commBtn.disabled = !hasComm;

  dictBtn.classList.toggle('has-info', hasDict);
  commBtn.classList.toggle('has-info', hasComm);
}


// ============================================================
// СЧЁТЧИК "СЕЙЧАС / ВСЕГО"
// ============================================================

function updateCounter(current, total) {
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
// НИЖНЕЕ МЕНЮ
// ============================================================

const displayModeEl = document.getElementById('display-mode');
const filterSectionEl = document.getElementById('filter-section');
const intervalSelectEl = document.getElementById('interval-select');
const filterDaysInput = document.getElementById('filter-days');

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
    // При входе в режим — сброс подрежимов, показываем все карточки темы
    resetDaysSubmode();
  } else {
    filterSectionEl.hidden = true;
    resetDaysSubmode();
  }
  render();
});

intervalSelectEl.addEventListener('change', (e) => {
  const key = e.target.value;
  if (!key) {
    state.intervalKey = null;
  } else {
    state.intervalKey = key;
    // Взаимоисключение: число сбрасывается
    state.filterDays = null;
    filterDaysInput.value = '';
  }
  render();
});

document.getElementById('btn-apply-filter').addEventListener('click', () => {
  const n = parseInt(filterDaysInput.value, 10);
  if (!Number.isFinite(n) || n < 1) {
    // Некорректное число — сбрасываем числовой подрежим
    state.filterDays = null;
  } else {
    state.filterDays = n;
    // Взаимоисключение: интервал сбрасывается
    state.intervalKey = null;
    intervalSelectEl.value = '';
  }
  render();
});

document.getElementById('btn-home').addEventListener('click', () => {
  window.location.href = '/phraser/';
});

document.getElementById('btn-clear-meta').addEventListener('click', () => {
  if (confirm('Удалить всю метаинформацию о повторениях?')) {
    clearAllMeta();
    render();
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

  // Синхронизируем UI с дефолтным состоянием
  displayModeEl.value = state.displayMode;
  filterSectionEl.hidden = true;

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