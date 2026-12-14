import { useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  FileUp,
  Layers,
  Loader2,
  Play,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  exportFlashcardsCSV,
  exportFlashcardsJSON,
  parseFlashcardsImport,
  triggerFileDownload,
} from '../lib/importExport';
import { formatRelativeDue } from '../lib/studyMath';
import type { Difficulty, Flashcard, FlashcardInput, MasteryStatus } from '../types';
import { ConfirmDialog } from './ConfirmDialog';

interface FlashcardsViewProps {
  flashcards: Flashcard[];
  onAdd: (input: FlashcardInput) => Promise<Flashcard | null>;
  onBulkAdd: (items: FlashcardInput[]) => Promise<number>;
  onUpdate: (id: string, input: FlashcardInput) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
  onStudyFiltered: (subject?: string) => void;
  onAddStarterDeck: () => Promise<void>;
  addingStarterDeck: boolean;
}

const EMPTY_FORM: FlashcardInput = {
  question: '',
  answer: '',
  subject: '',
  category: 'General',
  difficulty: 'medium',
};

export function FlashcardsView({
  flashcards,
  onAdd,
  onBulkAdd,
  onUpdate,
  onDelete,
  onStudyFiltered,
  onAddStarterDeck,
  addingStarterDeck,
}: FlashcardsViewProps) {
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | Difficulty>('all');
  const [masteryFilter, setMasteryFilter] = useState<'all' | MasteryStatus>('all');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<Flashcard | null>(null);
  const [form, setForm] = useState<FlashcardInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Flashcard | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importFilename, setImportFilename] = useState('');
  const [importing, setImporting] = useState(false);

  const subjects = useMemo(
    () => Array.from(new Set(flashcards.map((c) => c.subject))).sort(),
    [flashcards]
  );

  const categories = useMemo(() => {
    const base =
      subjectFilter === 'all'
        ? flashcards
        : flashcards.filter((c) => c.subject === subjectFilter);
    return Array.from(new Set(base.map((c) => c.category))).sort();
  }, [flashcards, subjectFilter]);

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return flashcards.filter((c) => {
      if (subjectFilter !== 'all' && c.subject !== subjectFilter) return false;
      if (categoryFilter !== 'all' && c.category !== categoryFilter) return false;
      if (difficultyFilter !== 'all' && c.difficulty !== difficultyFilter) return false;
      if (masteryFilter !== 'all' && c.mastery_status !== masteryFilter) return false;
      if (!q) return true;
      return (
        c.question.toLowerCase().includes(q) ||
        c.answer.toLowerCase().includes(q) ||
        c.subject.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      );
    });
  }, [flashcards, search, subjectFilter, categoryFilter, difficultyFilter, masteryFilter]);

  const parsedImport = useMemo(() => {
    if (!importText.trim()) return { items: [], errors: [] };
    return parseFlashcardsImport(importText, importFilename);
  }, [importText, importFilename]);

  const openCreateModal = () => {
    setEditingCard(null);
    setForm({
      ...EMPTY_FORM,
      subject: subjectFilter !== 'all' ? subjectFilter : '',
      category: categoryFilter !== 'all' ? categoryFilter : 'General',
    });
    setEditorOpen(true);
  };

  const openEditModal = (card: Flashcard) => {
    setEditingCard(card);
    setForm({
      question: card.question,
      answer: card.answer,
      subject: card.subject,
      category: card.category,
      difficulty: card.difficulty,
    });
    setEditorOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.question.trim() || !form.answer.trim() || !form.subject.trim()) return;
    setSaving(true);
    try {
      if (editingCard) {
        const ok = await onUpdate(editingCard.id, form);
        if (ok) setEditorOpen(false);
      } else {
        const created = await onAdd(form);
        if (created) setEditorOpen(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const ok = await onDelete(deleteTarget.id);
      if (ok) setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFilename(file.name);
    const text = await file.text();
    setImportText(text);
  };

  const handleConfirmImport = async () => {
    if (parsedImport.items.length === 0) return;
    setImporting(true);
    try {
      const count = await onBulkAdd(parsedImport.items);
      if (count > 0) {
        setImportOpen(false);
        setImportText('');
        setImportFilename('');
      }
    } finally {
      setImporting(false);
    }
  };

  const difficultyBadge = (d: Difficulty) => {
    if (d === 'easy') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (d === 'hard') return 'bg-rose-50 text-rose-700 border-rose-200';
    return 'bg-amber-50 text-amber-700 border-amber-200';
  };

  const masteryBadge = (m: MasteryStatus) => {
    if (m === 'mastered') return 'bg-emerald-100 text-emerald-800';
    if (m === 'learning') return 'bg-sky-100 text-sky-800';
    return 'bg-slate-100 text-slate-700';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Manage Flashcards
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {flashcards.length} total cards · Create, organize, search, import, and export your decks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-4 w-4" />
            Import
          </button>
          <button
            type="button"
            disabled={filteredCards.length === 0}
            onClick={() =>
              triggerFileDownload(
                'recalldeck-flashcards.csv',
                exportFlashcardsCSV(filteredCards),
                'text/csv;charset=utf-8'
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            CSV
          </button>
          <button
            type="button"
            disabled={filteredCards.length === 0}
            onClick={() =>
              triggerFileDownload(
                'recalldeck-flashcards.json',
                exportFlashcardsJSON(filteredCards),
                'application/json'
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            JSON
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Add Flashcard
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search questions, answers, subjects, or categories..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pr-4 pl-10 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <select
            value={subjectFilter}
            onChange={(e) => {
              setSubjectFilter(e.target.value);
              setCategoryFilter('all');
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500"
            aria-label="Filter by subject"
          >
            <option value="all">All Subjects</option>
            {subjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500"
            aria-label="Filter by category"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value as 'all' | Difficulty)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500"
            aria-label="Filter by difficulty"
          >
            <option value="all">All Difficulties</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>

          <select
            value={masteryFilter}
            onChange={(e) => setMasteryFilter(e.target.value as 'all' | MasteryStatus)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-indigo-500"
            aria-label="Filter by mastery"
          >
            <option value="all">All Statuses</option>
            <option value="new">New</option>
            <option value="learning">Learning</option>
            <option value="mastered">Mastered</option>
          </select>
        </div>

        {(search ||
          subjectFilter !== 'all' ||
          categoryFilter !== 'all' ||
          difficultyFilter !== 'all' ||
          masteryFilter !== 'all') && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-500">
            <span>
              Showing {filteredCards.length} of {flashcards.length} flashcards
            </span>
            <div className="flex items-center gap-3">
              {subjectFilter !== 'all' && filteredCards.length > 0 && (
                <button
                  type="button"
                  onClick={() => onStudyFiltered(subjectFilter)}
                  className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  <Play className="h-3.5 w-3.5" />
                  Study {subjectFilter}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSubjectFilter('all');
                  setCategoryFilter('all');
                  setDifficultyFilter('all');
                  setMasteryFilter('all');
                }}
                className="font-semibold text-slate-600 hover:text-slate-900"
              >
                Clear filters
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Cards List */}
      {filteredCards.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Layers className="mx-auto h-10 w-10 text-slate-300" />
          <h3 className="mt-3 text-base font-bold text-slate-900">
            {flashcards.length === 0 ? 'No flashcards yet' : 'No matching flashcards'}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {flashcards.length === 0
              ? 'Create your first flashcard, import CSV/JSON, or load the sample deck.'
              : 'Try adjusting your search or filter selections.'}
          </p>
          {flashcards.length === 0 && (
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                Add Flashcard
              </button>
              <button
                type="button"
                disabled={addingStarterDeck}
                onClick={() => void onAddStarterDeck()}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {addingStarterDeck ? 'Loading...' : 'Load Sample Study Deck'}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-3.5 md:grid-cols-2">
          {filteredCards.map((card) => (
            <article
              key={card.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-slate-300"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="rounded-lg bg-indigo-50 px-2.5 py-0.5 font-semibold text-indigo-700">
                      {card.subject}
                    </span>
                    <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-medium text-slate-600">
                      {card.category}
                    </span>
                    <span
                      className={`rounded-lg border px-2 py-0.5 font-medium capitalize ${difficultyBadge(
                        card.difficulty
                      )}`}
                    >
                      {card.difficulty}
                    </span>
                  </div>

                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${masteryBadge(
                      card.mastery_status
                    )}`}
                  >
                    {card.mastery_status}
                  </span>
                </div>

                <h3 className="mt-3 text-base font-bold leading-snug text-slate-900">
                  {card.question}
                </h3>
                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-slate-600">
                  {card.answer}
                </p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                <div className="flex flex-wrap items-center gap-3">
                  <span>Reviewed {card.times_reviewed}×</span>
                  <span>{formatRelativeDue(card.next_review_at)}</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(card)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-600"
                    aria-label={`Edit card ${card.question}`}
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(card)}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                    aria-label={`Delete card ${card.question}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editingCard ? 'Edit Flashcard' : 'New Flashcard'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Question
                </label>
                <textarea
                  required
                  rows={3}
                  value={form.question}
                  onChange={(e) => setForm((f) => ({ ...f, question: e.target.value }))}
                  placeholder="Enter the prompt or question..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Answer
                </label>
                <textarea
                  required
                  rows={3}
                  value={form.answer}
                  onChange={(e) => setForm((f) => ({ ...f, answer: e.target.value }))}
                  placeholder="Enter the explanation or answer..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Subject
                  </label>
                  <input
                    type="text"
                    required
                    list="subject-suggestions"
                    value={form.subject}
                    onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
                    placeholder="e.g. Biology, Math"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                  />
                  <datalist id="subject-suggestions">
                    {subjects.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Category
                  </label>
                  <input
                    type="text"
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    placeholder="e.g. Chapter 4, Formulas"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Difficulty
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['easy', 'medium', 'hard'] as Difficulty[]).map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, difficulty: level }))}
                      className={`rounded-xl border py-2 text-sm font-semibold capitalize transition ${
                        form.difficulty === level
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editingCard ? 'Save Changes' : 'Create Card'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Import Modal */}
      {importOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Bulk Import Flashcards</h2>
                <p className="text-xs text-slate-500">
                  Supports CSV (question,answer,subject,category,difficulty), JSON array, or tab-separated text.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close import modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 px-4 py-4 text-sm font-medium text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/40">
                <FileUp className="h-4 w-4 text-indigo-600" />
                <span>{importFilename ? `Loaded: ${importFilename}` : 'Choose a .csv or .json file'}</span>
                <input
                  type="file"
                  accept=".csv,.json,.txt,.tsv"
                  onChange={handleImportFile}
                  className="hidden"
                />
              </label>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Or paste CSV / JSON / TSV content
                </label>
                <textarea
                  rows={7}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder={`question,answer,subject,category,difficulty\n"What is ATP?","Adenosine triphosphate, cellular energy currency","Biology","Cell Biology","easy"`}
                  className="w-full rounded-xl border border-slate-200 p-3 font-mono text-xs text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>

              {importText.trim() && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                  <p className="font-semibold text-slate-800">
                    Ready to import: {parsedImport.items.length} valid flashcard
                    {parsedImport.items.length === 1 ? '' : 's'}
                  </p>
                  {parsedImport.errors.length > 0 && (
                    <ul className="mt-2 list-disc space-y-0.5 pl-4 text-rose-600">
                      {parsedImport.errors.slice(0, 5).map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                      {parsedImport.errors.length > 5 && (
                        <li>...and {parsedImport.errors.length - 5} more issues</li>
                      )}
                    </ul>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={importing || parsedImport.items.length === 0}
                  onClick={handleConfirmImport}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {importing && <Loader2 className="h-4 w-4 animate-spin" />}
                  Import {parsedImport.items.length || ''} Cards
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Flashcard?"
        description={`Are you sure you want to delete "${deleteTarget?.question ?? ''}"? Past review history records will be preserved.`}
        confirmLabel="Delete Card"
        busy={deleting}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
