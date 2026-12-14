import { describe, expect, it } from 'vitest';
import {
  exportFlashcardsCSV,
  exportFlashcardsJSON,
  parseFlashcardsImport,
} from '../importExport';
import type { Flashcard } from '../../types';

const SAMPLE_CARD: Flashcard = {
  id: 'c1',
  user_id: 'u1',
  question: 'What is "ATP", really?',
  answer: 'Adenosine triphosphate\nCellular energy currency',
  subject: 'Biology',
  category: 'Cell Biology',
  difficulty: 'medium',
  times_reviewed: 2,
  correct_count: 2,
  incorrect_count: 0,
  hard_count: 0,
  ease_factor: 2.5,
  interval_days: 3,
  repetitions: 2,
  last_rating: 'good',
  mastery_status: 'learning',
  next_review_at: '2026-12-15T10:00:00Z',
  last_reviewed_at: '2026-12-14T10:00:00Z',
  created_at: '2026-12-14T09:00:00Z',
  updated_at: '2026-12-14T10:00:00Z',
};

describe('importExport', () => {
  it('round-trips CSV with commas, quotes, and newlines', () => {
    const csv = exportFlashcardsCSV([SAMPLE_CARD]);
    const parsed = parseFlashcardsImport(csv, 'cards.csv');
    expect(parsed.errors).toEqual([]);
    expect(parsed.items).toHaveLength(1);
    expect(parsed.items[0]).toEqual({
      question: 'What is "ATP", really?',
      answer: 'Adenosine triphosphate\nCellular energy currency',
      subject: 'Biology',
      category: 'Cell Biology',
      difficulty: 'medium',
    });
  });

  it('round-trips JSON export and import', () => {
    const json = exportFlashcardsJSON([SAMPLE_CARD]);
    const parsed = parseFlashcardsImport(json, 'cards.json');
    expect(parsed.errors).toEqual([]);
    expect(parsed.items).toHaveLength(1);
    expect(parsed.items[0].subject).toBe('Biology');
  });

  it('reports invalid rows during import without crashing', () => {
    const raw = `question,answer,subject,category,difficulty\n"Valid Q","Valid A","Math","Algebra","easy"\n"Missing Answer","","Math","Algebra","hard"`;
    const parsed = parseFlashcardsImport(raw, 'test.csv');
    expect(parsed.items).toHaveLength(1);
    expect(parsed.errors).toHaveLength(1);
  });
});
