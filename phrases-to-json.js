#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const CONTENT_DIR = path.resolve(process.cwd(), 'content');
const OUTPUT_FILE = path.resolve(process.cwd(), 'cards.json');

// ---------- Утилиты ----------

function readFrontMatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { data: {}, body: text };
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    data[key] = val;
  }
  return { data, body: text.slice(m[0].length) };
}

// ---------- Рекурсивный обход папки ----------

function buildTopicTree(dir, rootId) {
  const relId = path.relative(process.cwd(), dir).split(path.sep).join('/');
  const title = path.basename(dir);
  const node = {
    id: relId || rootId,
    title,
    type: 'folder',
    children: [],
  };

  const entries = fs.readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      node.children.push(buildTopicTree(full, rootId));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
      const id = path.relative(process.cwd(), full).split(path.sep).join('/');
      let title = entry.name.replace(/\.md$/i, '');
      try {
        const raw = fs.readFileSync(full, 'utf8');
        const { data } = readFrontMatter(raw);
        if (data.title) title = data.title;
      } catch (_) { /* ignore */ }
      node.children.push({
        id,
        title,
        type: 'file',
        children: [],
      });
    }
  }
  return node;
}

// ---------- Слаги для header-тем ----------

function slugify(str) {
  return String(str)
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// ---------- Парсинг блоков ----------

function parseBlocks(markdown) {
  // Возвращает массив { card, headings }, где headings — стек
  // заголовков, актуальный на момент начала блока.
  const result = [];
  const lines = markdown.split(/\r?\n/);

  // разбиваем на блоки вручную, отслеживая заголовки
  let blockLines = [];
  let headingStack = []; // [{ level, text, slug }]
  let inFence = false;
  let fenceMarker = null;

  const flushBlock = () => {
    if (blockLines.length === 0) return;
    const blockText = blockLines.join('\n');
    const card = parseBlock(blockText);
    if (card) {
      // снимок стека на момент блока
      result.push({ card, headings: headingStack.map(h => ({ ...h })) });
    }
    blockLines = [];
  };

  for (const rawLine of lines) {
    // не трогаем содержимое code-блоков
    const fenceMatch = rawLine.match(/^\s*(```+|~~~+)/);
    if (fenceMatch) {
      if (!inFence) {
        inFence = true;
        fenceMarker = fenceMatch[1][0];
      } else if (fenceMatch[1][0] === fenceMarker) {
        inFence = false;
        fenceMarker = null;
      }
      blockLines.push(rawLine);
      continue;
    }

    if (!inFence) {
      const hMatch = rawLine.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
      if (hMatch) {
        flushBlock();
        const level = hMatch[1].length;
        const text = hMatch[2].trim();
        // убираем из стека всё, что >= level
        while (headingStack.length && headingStack[headingStack.length - 1].level >= level) {
          headingStack.pop();
        }
        headingStack.push({ level, text, slug: slugify(text) });
        continue;
      }

      // разделитель блоков
      if (/^\s*---\s*$/.test(rawLine)) {
        flushBlock();
        continue;
      }
    }

    blockLines.push(rawLine);
  }
  flushBlock();

  return result;
}

function parseBlock(block) {
  const lines = block.split(/\r?\n/);

  let idLine = null;
  const abLines = [];
  const quoteLines = [];
  let inQuote = false;

  const phraseTokens = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const idMatch = line.match(/^[-*]\s*:id:\s*(.+)$/);
    if (idMatch && !idLine) {
      idLine = idMatch[1].trim();
      continue;
    }

    const globeMatch = line.match(/^[-*]\s*:globe_with_meridians:\s*(.*)$/);
    if (globeMatch) {
      phraseTokens.push({ lang: 'source', text: globeMatch[1].trim() });
      inQuote = false;
      continue;
    }

    const ruMatch = line.match(/^[-*]\s*:ru:\s*(.*)$/);
    if (ruMatch) {
      phraseTokens.push({ lang: 'target', text: ruMatch[1].trim() });
      inQuote = false;
      continue;
    }

    const abMatch = line.match(/^[-*]\s*:ab:\s*(.*)$/);
    if (abMatch) {
      abLines.push(abMatch[1].trim());
      inQuote = false;
      continue;
    }

    const quoteMatch = rawLine.match(/^\s*>\s?(.*)$/);
    if (quoteMatch) {
      inQuote = true;
      quoteLines.push(quoteMatch[1].trim());
      continue;
    }

    if (inQuote && /^\s*[-*]\s+/.test(rawLine)) {
      quoteLines.push(rawLine.trim());
      continue;
    }
  }

  if (!idLine) return null;

  const idParts = idLine.split(',').map(s => s.trim());
  const cardId = idParts[0];
  const langPair = idParts[1] || '';
  const defaultLang = idParts[2] || '';

  const [sourceLang, targetLang] = langPair.split('-').map(s => s.trim());
  if (!cardId || !sourceLang || !targetLang) return null;

  const phrases = [];
  for (const token of phraseTokens) {
    if (token.lang === 'source') {
      phrases.push({ [sourceLang]: token.text, [targetLang]: '' });
    } else {
      let attached = false;
      for (let i = phrases.length - 1; i >= 0; i--) {
        if (!phrases[i][targetLang]) {
          phrases[i][targetLang] = token.text;
          attached = true;
          break;
        }
      }
      if (!attached) {
        phrases.push({ [sourceLang]: '', [targetLang]: token.text });
      }
    }
  }

  const commentary = [];
  for (const ql of quoteLines) {
    const liMatch = ql.match(/^[-*]\s+(.*)$/);
    if (liMatch) {
      commentary.push(liMatch[1].trim());
    } else if (ql) {
      commentary.push(ql);
    }
  }

  return {
    id: cardId,
    lang: {
      source: sourceLang,
      target: targetLang,
      default: defaultLang || sourceLang,
    },
    phrases,
    dictionary: abLines,
    commentary,
  };
}

// ---------- Построение header-тем ----------

/**
 * Строит дерево header-тем для одного файла.
 * @param {string} fileTopicId  id файла-темы (например, "content/хозяйство/Кулинария.md")
 * @param {Array<{card: object, headings: Array<{level:number,text:string,slug:string}>}>} parsed
 * @param {number} maxLevel     0 — все уровни; N — только 1..N
 * @returns {{ node: object, cards: Array<object> }}
 */
function buildHeaderTopics(fileTopicId, parsed, maxLevel) {
  const fileTitle = fileTopicId.split('/').pop().replace(/\.md$/i, '');
  const rootNode = {
    id: fileTopicId,
    title: fileTitle,
    type: 'file',
    children: [],
  };

  // Все карточки, у которых нет заголовков (или они отфильтрованы) — в корень файла
  const rootCards = [];
  // Карты id темы -> массив карточек
  const cardsByTopicId = new Map();
  const addCard = (topicId, card) => {
    if (!cardsByTopicId.has(topicId)) cardsByTopicId.set(topicId, []);
    cardsByTopicId.get(topicId).push(card);
  };

  // Индекс узлов по id (для быстрого поиска/создания)
  const nodeById = new Map();
  nodeById.set(fileTopicId, rootNode);

  const getOrCreateHeaderNode = (parentNode, heading) => {
    const id = parentNode.id + '/' + heading.slug;
    let node = nodeById.get(id);
    if (!node) {
      node = {
        id,
        title: heading.text,
        type: 'header',
        children: [],
      };
      parentNode.children.push(node);
      nodeById.set(id, node);
    }
    return node;
  };

  for (const { card, headings } of parsed) {
    const filtered = headings.filter(h => maxLevel === 0 || h.level <= maxLevel);

    if (filtered.length === 0) {
      addCard(fileTopicId, card);
      continue;
    }

    // Строим/находим цепочку узлов по заголовкам
    let parent = rootNode;
    for (const h of filtered) {
      parent = getOrCreateHeaderNode(parent, h);
    }
    addCard(parent.id, card);
  }

  // Собираем итоговый список карточек с topicId
  const cards = [];
  for (const [topicId, list] of cardsByTopicId) {
    for (const card of list) {
      const { id, ...rest } = card;
      cards.push({ id, topicId, ...rest });
    }
  }

  return { node: rootNode, cards };
}

// ---------- main ----------

function main() {
  if (!fs.existsSync(CONTENT_DIR)) {
    console.error(`Папка content не найдена: ${CONTENT_DIR}`);
    process.exit(1);
  }

  const topicsRoot = buildTopicTree(CONTENT_DIR, 'content');

  const allCards = [];

  const walk = (node, parentNode) => {
    if (node.type === 'file') {
      const full = path.resolve(process.cwd(), node.id);
      try {
        const raw = fs.readFileSync(full, 'utf8');
        const { data, body } = readFrontMatter(raw);

        // headers может быть "0", "1", ... (строка из front matter)
        const headersRaw = data.headers;
        const headersNum = headersRaw !== undefined && headersRaw !== ''
          ? Number.parseInt(String(headersRaw), 10)
          : null;

        const parsed = parseBlocks(body);

        if (headersNum !== null && Number.isFinite(headersNum) && headersNum >= 0) {
          // Строим header-темы и заменяем file-узел на расширенный
          const { node: fileNode, cards } = buildHeaderTopics(node.id, parsed, headersNum);
          // заменяем узел в дереве
          replaceChild(parentNode, node, fileNode);
          for (const c of cards) allCards.push(c);
        } else {
          // Старое поведение: все карточки — в тему файла
          for (const { card } of parsed) {
            const { id, ...rest } = card;
            allCards.push({ id, topicId: node.id, ...rest });
          }
        }
      } catch (e) {
        console.error(`Ошибка чтения ${full}:`, e.message);
      }
    }
    if (node.children) {
      for (const child of node.children) walk(child, node);
    }
  };

  walk(topicsRoot, null);

  const result = {
    topics: topicsRoot,
    card: allCards,
  };

  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(result, null, 2), 'utf8');
  console.log(`Готово. Карточек: ${allCards.length}`);
  console.log(`Тем (файлов): ${countFiles(topicsRoot)}`);
  console.log(`Результат: ${OUTPUT_FILE}`);
}

function replaceChild(parent, oldChild, newChild) {
  if (!parent || !parent.children) return;
  const idx = parent.children.indexOf(oldChild);
  if (idx !== -1) {
    parent.children[idx] = newChild;
  } else {
    for (const c of parent.children) {
      if (c.children && c.children.length) {
        // ничего не делаем — поиск только по прямому родителю
      }
    }
  }
}

function countFiles(node) {
  let n = node.type === 'file' ? 1 : 0;
  if (node.children) for (const c of node.children) n += countFiles(c);
  return n;
}

main();