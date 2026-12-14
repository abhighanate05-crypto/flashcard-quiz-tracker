import type { Difficulty, Flashcard, FlashcardInput } from '../types';

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportFlashcardsCSV(cards: Flashcard[]): string {
  const headers = ['question', 'answer', 'subject', 'category', 'difficulty'];
  const rows = cards.map((card) =>
    [card.question, card.answer, card.subject, card.category, card.difficulty]
      .map(escapeCsvCell)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\r\n');
}

export function exportFlashcardsJSON(cards: Flashcard[]): string {
  const clean = cards.map((card) => ({
    question: card.question,
    answer: card.answer,
    subject: card.subject,
    category: card.category,
    difficulty: card.difficulty,
  }));
  return JSON.stringify(clean, null, 2);
}

export function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function normalizeDifficulty(val: string | undefined): Difficulty {
  const lower = (val ?? '').trim().toLowerCase();
  if (lower === 'easy' || lower === 'medium' || lower === 'hard') return lower;
  return 'medium';
}

function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field.trim());
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field.trim());
        if (row.some((cell) => cell.length > 0)) rows.push(row);
        row = [];
        field = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field.trim());
        if (row.some((cell) => cell.length > 0)) rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) rows.push(row);
  return rows;
}

export function parseFlashcardsImport(
  rawText: string,
  filename = ''
): { items: FlashcardInput[]; errors: string[] } {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { items: [], errors: ['Input is empty. Paste JSON, CSV, or tab-separated flashcards.'] };
  }

  const errors: string[] = [];
  const items: FlashcardInput[] = [];

  // JSON format
  if (filename.toLowerCase().endsWith('.json') || trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed.flashcards) ? parsed.flashcards : null;
      if (!list) {
        return { items: [], errors: ['JSON must be an array of objects or { "flashcards": [...] }.'] };
      }
      list.forEach((entry: Record<string, unknown>, idx: number) => {
        const question = String(entry.question ?? '').trim();
        const answer = String(entry.answer ?? '').trim();
        const subject = String(entry.subject ?? 'General').trim() || 'General';
        const category = String(entry.category ?? 'General').trim() || 'General';
        const difficulty = normalizeDifficulty(String(entry.difficulty ?? 'medium'));
        if (!question || !answer) {
          errors.push(`Item #${idx + 1}: missing question or answer.`);
          return;
        }
        items.push({ question, answer, subject, category, difficulty });
      });
      return { items, errors };
    } catch {
      return { items: [], errors: ['Invalid JSON syntax.'] };
    }
  }

  // TSV fallback if lines use tabs and no commas in header
  const firstLine = trimmed.split(/\r?\n/)[0] ?? '';
  if (firstLine.includes('\t')) {
    const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
    lines.forEach((line, idx) => {
      const parts = line.split('\t').map((p) => p.trim());
      if (idx === 0 && parts[0]?.toLowerCase() === 'question' && parts[1]?.toLowerCase() === 'answer') {
        return;
      }
      const [question, answer, subject = 'General', category = 'General', difficulty] = parts;
      if (!question || !answer) {
        errors.push(`Line ${idx + 1}: needs at least question and answer separated by a tab.`);
        return;
      }
      items.push({
        question,
        answer,
        subject: subject || 'General',
        category: category || 'General',
        difficulty: normalizeDifficulty(difficulty),
      });
    });
    return { items, errors };
  }

  // CSV format
  const rows = parseCsvRows(trimmed);
  if (rows.length === 0) {
    return { items: [], errors: ['No rows found in CSV.'] };
  }

  const header = rows[0].map((c) => c.toLowerCase());
  const hasHeader = header.includes('question') && header.includes('answer');
  const startRow = hasHeader ? 1 : 0;

  const qIdx = hasHeader ? header.indexOf('question') : 0;
  const aIdx = hasHeader ? header.indexOf('answer') : 1;
  const sIdx = hasHeader ? header.indexOf('subject') : 2;
  const cIdx = hasHeader ? header.indexOf('category') : 3;
  const dIdx = hasHeader ? header.indexOf('difficulty') : 4;

  for (let i = startRow; i < rows.length; i++) {
    const cols = rows[i];
    const question = (cols[qIdx] ?? '').trim();
    const answer = (cols[aIdx] ?? '').trim();
    const subject = (sIdx >= 0 ? cols[sIdx] : '')?.trim() || 'General';
    const category = (cIdx >= 0 ? cols[cIdx] : '')?.trim() || 'General';
    const difficulty = normalizeDifficulty(dIdx >= 0 ? cols[dIdx] : 'medium');

    if (!question || !answer) {
      errors.push(`Row ${i + 1}: missing question or answer.`);
      continue;
    }
    items.push({ question, answer, subject, category, difficulty });
  }

  return { items, errors };
}

export const SAMPLE_DECK_ITEMS: FlashcardInput[] = [
  {
    question: 'What is the time complexity of binary search on a sorted array of n elements?',
    answer: 'O(log n) — each comparison halves the remaining search interval.',
    subject: 'Computer Science',
    category: 'Algorithms',
    difficulty: 'easy',
  },
  {
    question: 'What is the difference between a stack and a queue?',
    answer: 'A stack follows LIFO (Last In, First Out), whereas a queue follows FIFO (First In, First Out).',
    subject: 'Computer Science',
    category: 'Data Structures',
    difficulty: 'easy',
  },
  {
    question: 'What is the primary function of mitochondria in eukaryotic cells?',
    answer: 'Generating cellular energy (ATP) through oxidative phosphorylation and cellular respiration.',
    subject: 'Biology',
    category: 'Cell Biology',
    difficulty: 'easy',
  },
  {
    question: 'State the derivative of f(x) = ln(x) for x > 0.',
    answer: "f'(x) = 1 / x",
    subject: 'Mathematics',
    category: 'Calculus',
    difficulty: 'medium',
  },
  {
    question: 'What does HTTP status code 429 indicate?',
    answer: 'Too Many Requests — the client has sent too many requests in a given amount of time (rate limiting).',
    subject: 'Computer Science',
    category: 'Networking',
    difficulty: 'medium',
  },
  {
    question: 'What is Le Chatelier’s Principle?',
    answer: 'When a system at dynamic equilibrium is disturbed by a change in concentration, temperature, or pressure, it shifts to counteract the disturbance.',
    subject: 'Chemistry',
    category: 'Equilibrium',
    difficulty: 'hard',
  },
];
