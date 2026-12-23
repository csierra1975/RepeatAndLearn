// The stars of the grammar guide, saved among the favourites of the active aprendizaje.
import { inject, signal } from '@angular/core';
import { errorMessage } from './api';
import { Notebook } from './notebook';

/** Call it while a component is being created. Keys look like 'phrasal:give-up' or 'topic:to-be'. */
export function favoriteItems() {
  const notebook = inject(Notebook);
  /** `null` until they have been read, so a star is never shown wrong. */
  const starred = signal<Set<string> | null>(null);
  const error = signal('');
  const failed = (problem: unknown) => error.set(errorMessage(problem));
  notebook.favorites().then(({ items }) => starred.set(new Set(items.map(({ item }) => item))), failed);

  return {
    starred,
    error,
    async toggle(item: string) {
      const favorite = !starred()?.has(item);
      error.set('');
      try {
        await notebook.setItem(item, favorite);
        starred.update((all) => {
          const next = new Set(all);
          if (favorite) next.add(item);
          else next.delete(item);
          return next;
        });
      } catch (problem) {
        failed(problem);
      }
    },
  };
}
