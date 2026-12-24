// The person's notes on the grammar guide, saved in the active aprendizaje.
import { inject, signal } from '@angular/core';
import { errorMessage } from './api';
import { Notebook } from './notebook';

export type GrammarNotes = ReturnType<typeof grammarNotes>;

/** Call it while a component is being created. Keys are those of the stars: 'topic:to-be'. */
export function grammarNotes() {
  const notebook = inject(Notebook);
  /** `null` until they have been read, so an empty box never writes over a note. */
  const all = signal<ReadonlyMap<string, string> | null>(null);
  const error = signal('');
  /** The keys whose note is being written. */
  const editing = signal<ReadonlySet<string>>(new Set());
  const failed = (problem: unknown) => error.set(errorMessage(problem));
  notebook.notes().then(({ items }) => all.set(new Map(items.map((note) => [note.item, note.content]))), failed);

  return {
    all,
    error,
    editing: editing.asReadonly(),
    edit(item: string, on: boolean) {
      editing.update((before) => {
        const next = new Set(before);
        if (on) next.add(item);
        else next.delete(item);
        return next;
      });
    },
    async save(item: string, content: string): Promise<boolean> {
      error.set('');
      try {
        await notebook.setItemNote(item, content);
        all.update((before) => {
          const next = new Map(before);
          if (content.trim()) next.set(item, content.trim());
          else next.delete(item);
          return next;
        });
        return true;
      } catch (problem) {
        failed(problem);
        return false;
      }
    },
  };
}
