import { Component, computed, inject, output, signal } from '@angular/core';
import { Learning, Session, errorMessage } from './api';

/** Which aprendizaje is active, a button to practise it the other way round, and how to start another. */
@Component({
  selector: 'app-language-pair',
  template: `
    @let me = session.profile()!;
    @if (draft(); as pair) {
      <label>
        <span>Hablo</span>
        <select (change)="draft.set({ speak: $any($event.target).value, learn: pair.learn })">
          @for (language of session.languages(); track language.code) {
            <option [value]="language.code" [selected]="language.code === pair.speak">{{ language.name }}</option>
          }
        </select>
      </label>
      <label>
        <span>Quiero aprender</span>
        <select (change)="draft.set({ speak: pair.speak, learn: $any($event.target).value })">
          @for (language of session.languages(); track language.code) {
            <option [value]="language.code" [selected]="language.code === pair.learn">{{ language.name }}</option>
          }
        </select>
      </label>
      <button type="button" class="primary" [disabled]="pair.speak === pair.learn" (click)="create()">Empezar</button>
      <button type="button" (click)="draft.set(null)">Cancelar</button>
    } @else {
      <label>
        <span>Aprendizaje</span>
        <select (change)="pick($any($event.target).value)">
          @for (learning of session.learnings(); track learning.id) {
            <option [value]="learning.id" [selected]="learning.id === me.learningId">{{ name(learning) }}</option>
          }
          <option value="">Nuevo aprendizaje…</option>
        </select>
      </label>
      <button type="button" class="round" aria-label="Practicar al revés" title="Practicar al revés"
        [attr.aria-pressed]="reversed()" (click)="set(me.learnLanguage, me.speakLanguage)">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3 7h13M12.5 3.5 16 7l-3.5 3.5M17 13H4M7.5 9.5 4 13l3.5 3.5" />
        </svg>
      </button>
      @if (reversed()) { <span class="hint">Al revés</span> }
    }
    @if (error()) { <span role="alert" class="error">{{ error() }}</span> }
  `,
  host: { class: 'row pair' },
})
export class LanguagePair {
  protected readonly session = inject(Session);
  readonly changed = output<void>();
  /** The languages of the aprendizaje being started. */
  protected readonly draft = signal<{ speak: string; learn: string } | null>(null);
  protected readonly error = signal('');
  protected readonly reversed = computed(() => this.session.profile()?.speakLanguage !== this.session.learning()?.baseLanguage);

  protected name({ baseLanguage, targetLanguage }: Learning) {
    return `${this.session.languageName(baseLanguage)} → ${this.session.languageName(targetLanguage)}`;
  }

  protected pick(id: string) {
    const learning = this.session.learnings().find((other) => other.id === id);
    if (learning) return this.set(learning.baseLanguage, learning.targetLanguage);
    const speak = this.session.learning()?.baseLanguage ?? this.session.profile()!.speakLanguage;
    const taken = new Set(this.session.learnings().flatMap((other) => [other.baseLanguage, other.targetLanguage]));
    const others = this.session.languages().filter((language) => language.code !== speak);
    this.draft.set({ speak, learn: (others.find((language) => !taken.has(language.code)) ?? others[0]!).code });
  }

  protected create() {
    const { speak, learn } = this.draft()!;
    this.draft.set(null);
    this.set(speak, learn);
  }

  protected set(speak: string, learn: string) {
    this.error.set('');
    this.session.setPair(speak, learn).catch((error) => this.error.set(errorMessage(error)));
    this.changed.emit();
  }
}
