export type Difficulty = 'easy' | 'medium' | 'hard';
export type ReviewRating = 'again' | 'hard' | 'good' | 'easy';
export type MasteryStatus = 'new' | 'learning' | 'mastered';
export type NavTab = 'dashboard' | 'flashcards' | 'study' | 'progress' | 'history' | 'settings';

export type StudyMode = 'all' | 'due' | 'weak';

export interface Flashcard {
  id: string;
  user_id: string;
  question: string;
  answer: string;
  subject: string;
  category: string;
  difficulty: Difficulty;
  times_reviewed: number;
  correct_count: number;
  incorrect_count: number;
  hard_count: number;
  ease_factor: number;
  interval_days: number;
  repetitions: number;
  last_rating: ReviewRating | null;
  mastery_status: MasteryStatus;
  next_review_at: string;
  last_reviewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface FlashcardInput {
  question: string;
  answer: string;
  subject: string;
  category: string;
  difficulty: Difficulty;
}

export interface ReviewLog {
  id: string;
  user_id: string;
  flashcard_id: string | null;
  question_snapshot: string;
  subject_snapshot: string;
  category_snapshot: string;
  card_difficulty_snapshot: Difficulty;
  rating: ReviewRating;
  is_correct: boolean;
  study_duration_seconds: number;
  reviewed_at: string;
}

export interface UserSettings {
  user_id: string;
  daily_goal_cards: number;
  default_shuffle: boolean;
  auto_advance: boolean;
  show_keyboard_hints: boolean;
  updated_at: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export interface WeakTopic {
  subject: string;
  totalCards: number;
  dueCards: number;
  troubleReviews: number;
  accuracyPct: number | null;
  weaknessScore: number;
}

export interface DailyActivityPoint {
  dateKey: string;
  label: string;
  reviews: number;
  correct: number;
  incorrect: number;
  minutes: number;
}

export interface WeeklyActivityPoint {
  weekKey: string;
  label: string;
  reviews: number;
  correct: number;
  accuracyPct: number;
}
