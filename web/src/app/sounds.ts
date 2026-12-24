// The 44 sounds, read once for all the pages that show them.
import { Injectable, inject } from '@angular/core';
import { Grammar, Sound } from './grammar-api';

@Injectable({ providedIn: 'root' })
export class Sounds {
  private readonly grammar = inject(Grammar);
  private reading: Promise<Map<string, Sound & { group: string }>> | null = null;

  /** By symbol, in the order of the groups. */
  bySymbol() {
    this.reading ??= this.grammar.phonetics().then(
      (groups) => new Map(groups.flatMap((group) => group.sounds.map((sound) => [sound.symbol, { ...sound, group: group.name }] as const))),
      (error) => {
        // So that the next page tries again.
        this.reading = null;
        throw error;
      },
    );
    return this.reading;
  }
}
