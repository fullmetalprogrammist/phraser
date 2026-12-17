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

// ---------- Парсинг блоков ----------

function parseBlocks(markdown) {
  const cards = [];
  const blocks = markdown.split(/^\s*---\s*$/m);
  for (const block of blocks) {
    const card = parseBlock(block);
    if (card) cards.push(card);
  }
  return cards;
}

function parseBlock(block) {
  const lines = block.split(/\r?\n/);

  let idLine = null;
  const abLines = [];
  const quoteLines = [];
  let inQuote = false;

  // Единый список «половинок» в порядке появления в блоке
  // каждый элемент: { lang: 'source' | 'target', text: string }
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

  // Сборка фраз из последовательности токенов
  const phrases = [];
  for (const token of phraseTokens) {
    if (token.lang === 'source') {
      // source-строка всегда начинает новую фразу
      phrases.push({ [sourceLang]: token.text, [targetLang]: '' });
    } else {
      // target-строка прикрепляется к последней фразе,
      // у которой ещё пустой target
      let attached = false;
      for (let i = phrases.length - 1; i >= 0; i--) {
        if (!phrases[i][targetLang]) {
          phrases[i][targetLang] = token.text;
          attached = true;
          break;
        }
      }
      // если все фразы уже имеют перевод — начинаем новую «пустую» с target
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

// ---------- main ----------

function main() {
  if (!fs.existsSync(CONTENT_DIR)) {
    console.error(`Папка content не найдена: ${CONTENT_DIR}`);
    process.exit(1);
  }

  const topicsRoot = buildTopicTree(CONTENT_DIR, 'content');

  const allCards = [];
  const walk = (node) => {
    if (node.type === 'file') {
      const full = path.resolve(process.cwd(), node.id);
      try {
        const raw = fs.readFileSync(full, 'utf8');
        const { body } = readFrontMatter(raw);
        const cards = parseBlocks(body);
        for (const card of cards) {
          // topicId сразу после id
          const { id, ...rest } = card;
          allCards.push({ id, topicId: node.id, ...rest });
        }
      } catch (e) {
        console.error(`Ошибка чтения ${full}:`, e.message);
      }
    }
    if (node.children) node.children.forEach(walk);
  };
  walk(topicsRoot);

  const result = {
    topics: topicsRoot,
    card: allCards,
  };

  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(result, null, 2), 'utf8');
  console.log(`Готово. Карточек: ${allCards.length}`);
  console.log(`Тем (файлов): ${countFiles(topicsRoot)}`);
  console.log(`Результат: ${OUTPUT_FILE}`);
}

function countFiles(node) {
  let n = node.type === 'file' ? 1 : 0;
  if (node.children) for (const c of node.children) n += countFiles(c);
  return n;
}

main();