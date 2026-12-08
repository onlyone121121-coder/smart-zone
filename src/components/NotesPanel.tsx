import React, { useState } from 'react';
import { BookmarkPlus, Search, Trash2 } from 'lucide-react';
import { NoteItem } from '../types';

interface NotesPanelProps {
  notes: NoteItem[];
  onAddNote: (text: string) => void;
  onDeleteNote: (id: string) => void;
  onClearNotes: () => void;
}

export function NotesPanel({ notes, onAddNote, onDeleteNote, onClearNotes }: NotesPanelProps) {
  const [newNote, setNewNote] = useState('');
  const [filter, setFilter] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = notes.filter((n) => n.text.toLowerCase().includes(filter.trim().toLowerCase()));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newNote.trim();
    if (!trimmed) return;
    onAddNote(trimmed);
    setNewNote('');
  };

  return (
    <div className="mx-auto flex h-full w-full max-w-4xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E8F0] pb-4 dark:border-[#232A3E]">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111827] dark:text-white">
            Yaadein &amp; Notes
          </h1>
          <p className="mt-1 text-sm text-[#525B6D] dark:text-[#94A3B8]">
            Jo bhi aap yahan ya voice se (&ldquo;yaad rakho...&rdquo;) save karenge, Hassaan usse har chat mein yaad rakhega.
          </p>
        </div>

        {notes.length > 0 && (
          <div className="flex items-center gap-2">
            {confirmClear ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onClearNotes();
                    setConfirmClear(false);
                  }}
                  className="min-h-[38px] rounded-lg bg-[#DC2626] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#B91C1C] whitespace-nowrap shrink-0"
                >
                  Haan, Sab Saaf Karein
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-[38px] rounded-lg border border-[#E5E8F0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#525B6D] transition-colors hover:text-[#111827] whitespace-nowrap shrink-0 dark:border-[#232A3E] dark:bg-[#131724] dark:text-[#94A3B8]"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E5E8F0] bg-white px-3.5 py-1.5 text-xs font-medium text-[#DC2626] transition-colors hover:bg-red-50 whitespace-nowrap shrink-0 dark:border-[#232A3E] dark:bg-[#131724] dark:hover:bg-red-950/30"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Sab Bhool Jao</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Add Note Form */}
      <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 sm:flex-row">
        <input
          type="text"
          value={newNote}
          onChange={(e) => setNewNote(e.target.value)}
          placeholder='Nayi baat likhein, jaise: "Kal shaam 5 baje math padhai karni hai"'
          className="min-h-[44px] flex-1 rounded-xl border border-[#E5E8F0] bg-white px-4 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#131724] dark:text-white dark:focus:border-[#6366F1]"
        />
        <button
          type="submit"
          disabled={!newNote.trim()}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#4338CA] px-5 text-sm font-medium text-white transition-colors hover:bg-[#3730A3] disabled:opacity-50 whitespace-nowrap shrink-0 dark:bg-[#6366F1] dark:hover:bg-[#4F46E5]"
        >
          <BookmarkPlus className="h-4 w-4" />
          <span>Yaad Rakho</span>
        </button>
      </form>

      {/* Search Bar */}
      {notes.length > 0 && (
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Saved notes mein dhundhein..."
            className="min-h-[40px] w-full rounded-xl border border-[#E5E8F0] bg-white pl-10 pr-4 text-sm text-[#111827] placeholder:text-[#64748B] focus:border-[#4338CA] focus:outline-none dark:border-[#232A3E] dark:bg-[#131724] dark:text-white dark:focus:border-[#6366F1]"
          />
        </div>
      )}

      {/* Notes List */}
      {notes.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-[#E5E8F0] bg-white px-6 py-16 text-center dark:border-[#232A3E] dark:bg-[#131724]">
          <p className="font-display text-lg font-semibold text-[#111827] dark:text-white">
            Abhi koi note save nahi hai
          </p>
          <p className="mt-1.5 max-w-sm text-sm text-[#525B6D] dark:text-[#94A3B8]">
            Upar koi baat likh kar save karein, ya chat mein bolein: &ldquo;yaad rakho kal 5 baje padhai&rdquo;.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E5E8F0] bg-white px-6 py-10 text-center text-sm text-[#525B6D] dark:border-[#232A3E] dark:bg-[#131724] dark:text-[#94A3B8]">
          &ldquo;{filter}&rdquo; se koi note nahi mila.
        </div>
      ) : (
        <div className="divide-y divide-[#E5E8F0] overflow-hidden rounded-2xl border border-[#E5E8F0] bg-white dark:divide-[#232A3E] dark:border-[#232A3E] dark:bg-[#131724]">
          {filtered.map((note, idx) => (
            <div
              key={note.id}
              className="flex items-start justify-between gap-4 px-5 py-4 transition-colors hover:bg-[#F6F7FB]/70 dark:hover:bg-[#181D2F]"
            >
              <div className="min-w-0 flex-1">
                <p className="text-[15px] leading-relaxed text-[#111827] dark:text-[#F1F5F9]">
                  {note.text}
                </p>
                <div className="mt-1 flex items-center gap-2 text-xs text-[#525B6D] tabular-nums dark:text-[#94A3B8]">
                  <span>Note #{idx + 1}</span>
                  <span aria-hidden="true">·</span>
                  <span>{note.createdAt}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDeleteNote(note.id)}
                aria-label="Delete note"
                className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-red-50 hover:text-[#DC2626] shrink-0 dark:hover:bg-red-950/30 dark:hover:text-red-400"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
