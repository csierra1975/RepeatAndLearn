// The dictionary that can be opened from any page, in a window over it.
import { NgTemplateOutlet } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, ElementRef, Injectable, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import { Learning, Session, errorMessage } from './api';
import { ICONS, Icon } from './icon';
import { Notebook, sayUrl } from './notebook';

export interface Saved {
  id: number;
  word: string;
  meaning: string;
  favorite: boolean;
}
export interface Example {
  bookId: string;
  code: string;
  book: string;
  text: string;
  translation: string;
}
export interface Found {
  saved: Saved | null;
  entry: {
    word: string;
    source: 'diccionario' | 'traductor';
    senses: { part: string; translations: string[]; explanation: string }[];
    saved: Saved | null;
    examples: Example[];
  } | null;
  reverse: {
    source: 'diccionario' | 'traductor';
    items: { word: string; part: string; hint: string; saved: Saved | null }[];
    examples: Example[];
  } | null;
}

/** Opens the window, with a word already looked up if one is given. */
@Injectable({ providedIn: 'root' })
export class WordSearch {
  readonly asked = signal<{ word: string; lang?: string } | null>(null);
  open(word = '', lang?: string) {
    this.asked.set({ word, lang });
  }
}

const RECENT = 'dictionary-recent';
const MOST_RECENT = 8;

function readRecent(): Record<string, string[]> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(RECENT) ?? '{}');
    return stored && typeof stored === 'object' ? (stored as Record<string, string[]>) : {};
  } catch {
    return {};
  }
}

@Component({
  selector: 'app-word-search',
  imports: [Icon, NgTemplateOutlet, RouterLink],
  templateUrl: './word-search.html',
})
export class WordSearchWindow {
  private readonly http = inject(HttpClient);
  protected readonly session = inject(Session);
  private readonly notebook = inject(Notebook);
  private readonly search = inject(WordSearch);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly box = viewChild.required<ElementRef<HTMLInputElement>>('box');
  protected readonly icons = ICONS;

  protected readonly shown = signal(false);
  /** The languages the person learns; the words are of one of them or of their own. */
  protected readonly languages = signal<string[]>([]);
  protected readonly lang = signal('');
  /** What has been asked for, and what came. */
  protected readonly word = signal('');
  protected readonly found = signal<Found | null>(null);
  protected readonly searching = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  /** Asked once before taking a word out of the vocabulary. */
  protected readonly removing = signal(false);
  protected readonly ipa = signal(new Map<string, string>());
  private readonly recent = signal(readRecent());
  protected readonly lastAsked = computed(() => this.recent()[this.lang()] ?? []);
  protected readonly own = computed(() => this.session.profile()?.baseLanguage ?? 'es');
  protected readonly name = (lang: string) => this.session.languageName(lang).toLowerCase();
  /** The one the vocabulary of «Mi cuaderno» is showing. */
  protected readonly active = computed(() => {
    const profile = this.session.profile();
    return !profile ? '' : profile.learnLanguage === profile.baseLanguage ? profile.speakLanguage : profile.learnLanguage;
  });
  /** An answer that arrives after another question is dropped. */
  private turn = 0;
  private readonly audio = new Audio();

  constructor() {
    effect(() => {
      const asked = this.search.asked();
      if (asked) untracked(() => void this.show(asked));
    });
    inject(Router)
      .events.pipe(filter((event) => event instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => this.close());
  }

  async show(asked: { word: string; lang?: string }) {
    const dialog = this.dialog().nativeElement;
    this.error.set('');
    this.found.set(null);
    this.word.set('');
    this.removing.set(false);
    if (!dialog.open) dialog.showModal();
    this.shown.set(true);
    this.box().nativeElement.value = asked.word;
    if (!asked.word) this.box().nativeElement.focus();
    try {
      const learnings = await firstValueFrom(this.http.get<Learning[]>('/api/learnings'));
      const others = [...new Set(learnings.map((one) => (one.baseLanguage === this.own() ? one.targetLanguage : one.baseLanguage)))];
      this.languages.set(others.filter((lang) => lang !== this.own()));
    } catch (error) {
      this.error.set(errorMessage(error));
      return;
    }
    // It opens in the language asked for, or in the one being practised.
    this.lang.set([asked.lang, this.active(), this.languages()[0]].find((lang) => lang && this.languages().includes(lang)) ?? '');
    if (asked.word) await this.look(asked.word);
  }

  protected close() {
    this.dialog().nativeElement.close();
  }

  protected closed() {
    this.shown.set(false);
    this.audio.pause();
    this.search.asked.set(null);
    this.turn++;
    this.searching.set(false);
  }

  protected submit(event: Event) {
    event.preventDefault();
    void this.look(this.box().nativeElement.value);
  }

  protected choose(lang: string) {
    this.lang.set(lang);
    this.found.set(null);
    this.error.set('');
    void this.look(this.box().nativeElement.value);
  }

  protected again(word: string) {
    this.box().nativeElement.value = word;
    void this.look(word);
  }

  protected async look(asked: string) {
    const word = asked.trim();
    if (!word || !this.lang()) return;
    const turn = ++this.turn;
    const lang = this.lang();
    this.word.set(word);
    this.found.set(null);
    this.error.set('');
    this.removing.set(false);
    this.searching.set(true);
    try {
      const found = await this.fetch(word, lang);
      if (turn !== this.turn) return;
      this.found.set(found);
      if (found.entry || found.reverse) this.remember(word);
      void this.pronounce(lang, [...(found.entry ? [found.entry.word] : []), ...(found.reverse?.items.map((item) => item.word) ?? [])]);
    } catch (error) {
      if (turn === this.turn) this.error.set(errorMessage(error));
    } finally {
      if (turn === this.turn) this.searching.set(false);
    }
  }

  private fetch(word: string, lang: string) {
    return firstValueFrom(this.http.get<Found>('/api/dictionary', { params: { word, lang } }));
  }

  private remember(word: string) {
    const all = { ...this.recent() };
    all[this.lang()] = [word, ...(all[this.lang()] ?? []).filter((other) => other !== word)].slice(0, MOST_RECENT);
    this.recent.set(all);
    try {
      localStorage.setItem(RECENT, JSON.stringify(all));
    } catch {
      // Without storage they last as long as the page.
    }
  }

  /** How the words sound, written. Without it they are just shown without. */
  private async pronounce(lang: string, words: string[]) {
    if (!words.length) return;
    try {
      const { ipa } = await firstValueFrom(this.http.post<{ ipa: string[] }>('/api/transcriptions', { lang, texts: words }));
      this.ipa.update((before) => new Map([...before, ...words.map((word, i): [string, string] => [`${lang} ${word}`, ipa[i] ?? ''])]));
    } catch {
      // The meaning does not depend on it.
    }
  }

  protected sound = (word: string) => this.ipa().get(`${this.lang()} ${word}`) ?? '';

  private play(url: string, rate = 1) {
    this.audio.src = url;
    this.audio.defaultPlaybackRate = rate;
    this.audio.playbackRate = rate;
    this.audio.play().catch(() => this.error.set('No se ha podido reproducir. Inténtalo otra vez.'));
  }

  protected say(word: string, rate = 1) {
    this.play(sayUrl(this.lang(), word), rate);
  }

  protected hear(example: Example, lang: string) {
    this.play(`/api/books/${example.bookId}/phrases/${example.code}/audio/${lang}`);
  }

  /** The text cut so the word can be marked in it. */
  protected parts(text: string, word: string) {
    const bare = word.replace(/^to /i, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return text
      .split(new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])(${bare})(?![\\p{L}\\p{M}\\p{N}])`, 'giu'))
      .map((part, index) => ({ part, marked: index % 2 === 1 }));
  }

  protected meaningOf(entry: NonNullable<Found['entry']>) {
    return [...new Set(entry.senses.flatMap((sense) => sense.translations))].slice(0, 4).join(', ').slice(0, 300);
  }

  /** Puts the word among the favourites of the vocabulary, or takes it out of them. */
  protected async star(word: string, meaning: string, saved: Saved | null) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await firstValueFrom(
        this.http.put('/api/dictionary/words', { word: saved?.word ?? word, lang: this.lang(), meaning, favorite: !saved?.favorite }),
      );
      await this.refresh();
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(saved: Saved) {
    if (!this.removing()) return this.removing.set(true);
    this.error.set('');
    try {
      await this.notebook.removeWord(saved.id);
      await this.refresh();
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  /** What has just changed, read again without emptying the window. */
  private async refresh() {
    this.removing.set(false);
    this.notebook.changed.update((times) => times + 1);
    void this.notebook.words().catch(() => {});
    const turn = this.turn;
    const found = await this.fetch(this.word(), this.lang());
    if (turn === this.turn) this.found.set(found);
  }
}
