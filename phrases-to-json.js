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

// ---------- Inline-разметка -> HTML ----------

function inlineToHtml(text) {
  if (text == null) return text;
  let s = String(text);
  // экранируем HTML-спецсимволы в исходном тексте
  s = s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  // `code` -> <b>code</b>
  s = s.replace(/`([^`]+)`/g, '<b>$1</b>');
  // **bold** -> <b>bold</b>
  s = s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  // __bold__ -> <b>bold</b>
  s = s.replace(/__([^_]+)__/g, '<b>$1</b>');
  return s;
}

// ---------- Парсинг блоков ----------

function parseBlocks(markdown) {
  const result = [];
  const lines = markdown.split(/\r?\n/);

  let blockLines = [];
  let headingStack = [];
  let inFence = false;
  let fenceMarker = null;

  const flushBlock = () => {
    if (blockLines.length === 0) return;
    const blockText = blockLines.join('\n');
    const card = parseBlock(blockText);
    if (card) {
      result.push({ card, headings: headingStack.map(h => ({ ...h })) });
    }
    blockLines = [];
  };

  for (const rawLine of lines) {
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
        while (headingStack.length && headingStack[headingStack.length - 1].level >= level) {
          headingStack.pop();
        }
        headingStack.push({ level, text, slug: slugify(text) });
        continue;
      }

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
  const tagLines = [];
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

    const bookmarkMatch = line.match(/^[-*]\s*:bookmark:\s*(.*)$/);
    if (bookmarkMatch) {
      tagLines.push(bookmarkMatch[1].trim());
      inQuote = false;
      continue;
    }

    const globeMatch = line.match(/^[-*]\s*:globe_with_meridians:\s*(.*)$/);
    if (globeMatch) {
      phraseTokens.push({ lang: 'source', text: inlineToHtml(globeMatch[1].trim()) });
      inQuote = false;
      continue;
    }

    const ruMatch = line.match(/^[-*]\s*:ru:\s*(.*)$/);
    if (ruMatch) {
      phraseTokens.push({ lang: 'target', text: inlineToHtml(ruMatch[1].trim()) });
      inQuote = false;
      continue;
    }

    const abMatch = line.match(/^[-*]\s*:ab:\s*(.*)$/);
    if (abMatch) {
      abLines.push(inlineToHtml(abMatch[1].trim()));
      inQuote = false;
      continue;
    }

    const quoteMatch = rawLine.match(/^\s*>\s?(.*)$/);
    if (quoteMatch) {
      inQuote = true;
      quoteLines.push(inlineToHtml(quoteMatch[1].trim()));
      continue;
    }

    if (inQuote && /^\s*[-*]\s+/.test(rawLine)) {
      quoteLines.push(inlineToHtml(rawLine.trim()));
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

  const tags = [];
  for (const tl of tagLines) {
    for (const part of tl.split(',')) {
      const val = part.trim();
      if (val) tags.push(val);
    }
  }

  return {
    id: cardId,
    lang: {
      source: sourceLang,
      target: targetLang,
      default: defaultLang || sourceLang,
    },
    tags,
    phrases,
    dictionary: abLines,
    commentary,
  };
}

// ---------- Построение header-тем ----------

function buildHeaderTopics(fileTopicId, parsed, maxLevel) {
  const fileTitle = fileTopicId.split('/').pop().replace(/\.md$/i, '');
  const rootNode = {
    id: fileTopicId,
    title: fileTitle,
    type: 'file',
    children: [],
  };

  const cardsByTopicId = new Map();
  const addCard = (topicId, card) => {
    if (!cardsByTopicId.has(topicId)) cardsByTopicId.set(topicId, []);
    cardsByTopicId.get(topicId).push(card);
  };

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

    let parent = rootNode;
    for (const h of filtered) {
      parent = getOrCreateHeaderNode(parent, h);
    }
    addCard(parent.id, card);
  }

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

        const headersRaw = data.headers;
        const headersNum = headersRaw !== undefined && headersRaw !== ''
          ? Number.parseInt(String(headersRaw), 10)
          : null;

        const parsed = parseBlocks(body);

        if (headersNum !== null && Number.isFinite(headersNum) && headersNum >= 0) {
          const { node: fileNode, cards } = buildHeaderTopics(node.id, parsed, headersNum);
          replaceChild(parentNode, node, fileNode);
          for (const c of cards) allCards.push(c);
        } else {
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
  }
}

function countFiles(node) {
  let n = node.type === 'file' ? 1 : 0;
  if (node.children) for (const c of node.children) n += countFiles(c);
  return n;
}

main();