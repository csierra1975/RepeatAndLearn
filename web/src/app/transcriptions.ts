// The phonetics of the phrases, for whoever asks to see them.
import { HttpClient } from '@angular/common/http';
import { Component, Injectable, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from './api';

const KEY = 'show-ipa';
const MOST = 100;

function stored() {
  try {
    return localStorage.getItem(KEY) === 'yes';
  } catch {
    return false;
  }
}

@Injectable({ providedIn: 'root' })
export class Transcriptions {
  private readonly http = inject(HttpClient);
  /** Off until the person asks for it, and remembered in this browser. */
  readonly show = signal(stored());
  readonly error = signal('');
  private readonly known = signal(new Map<string, string>());
  /** The texts to ask for together, by language. */
  private waiting = new Map<string, Set<string>>();
  private readonly asked = new Set<string>();

  setShow(on: boolean) {
    this.error.set('');
    this.show.set(on);
    try {
      localStorage.setItem(KEY, on ? 'yes' : 'no');
    } catch {
      // Without storage it is asked for each time.
    }
  }

  of(lang: string, text: string) {
    return this.known().get(`${lang}\n${text}`);
  }

  ask(lang: string, text: string) {
    const key = `${lang}\n${text}`;
    if (this.asked.has(key)) return;
    this.asked.add(key);
    // All the phrases of a page ask at the same moment, so they go in one request.
    if (!this.waiting.size) queueMicrotask(() => this.send());
    let texts = this.waiting.get(lang);
    if (!texts) this.waiting.set(lang, (texts = new Set()));
    texts.add(text);
  }

  private send() {
    const waiting = this.waiting;
    this.waiting = new Map();
    for (const [lang, set] of waiting) {
      const all = [...set];
      for (let i = 0; i < all.length; i += MOST) void this.fetch(lang, all.slice(i, i + MOST));
    }
  }

  private async fetch(lang: string, texts: string[]) {
    try {
      const { ipa } = await firstValueFrom(this.http.post<{ ipa: string[] }>('/api/transcriptions', { lang, texts }));
      this.known.update((before) => {
        const next = new Map(before);
        texts.forEach((text, i) => next.set(`${lang}\n${text}`, ipa[i]!));
        return next;
      });
      this.error.set('');
    } catch (error) {
      // So that asking again, by ticking the box, tries again.
      for (const text of texts) this.asked.delete(`${lang}\n${text}`);
      this.error.set(errorMessage(error));
    }
  }
}

/** The line under a sentence: nothing unless the box is ticked. */
@Component({
  selector: 'app-transcription',
  template: `@if (ipa(); as ipa) { <span class="ipa">{{ ipa }}</span> }`,
  styles: `:host:empty { display: none; }`,
})
export class Transcription {
  private readonly all = inject(Transcriptions);
  readonly text = input.required<string>();
  readonly lang = input.required<string>();
  protected readonly ipa = computed(() => (this.all.show() ? this.all.of(this.lang(), this.text()) : ''));

  constructor() {
    effect(() => {
      const [show, lang, text] = [this.all.show(), this.lang(), this.text()];
      if (show) untracked(() => this.all.ask(lang, text));
    });
  }
}

/** The box that shows or hides them, the same in every mode. */
@Component({
  selector: 'app-transcription-switch',
  template: `
    <label class="tick">
      <input type="checkbox" [checked]="all.show()" (change)="all.setShow($any($event.target).checked)" />
      <span>Mostrar fonética</span>
    </label>
    <p role="alert" class="error">{{ all.show() ? all.error() : '' }}</p>
  `,
})
export class TranscriptionSwitch {
  protected readonly all = inject(Transcriptions);
}
