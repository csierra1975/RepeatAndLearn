import { Component, computed, inject, output, signal } from '@angular/core';
import { Session, errorMessage } from './api';
import { Tip } from './tip';

/** The language being practised, and a button to practise it the other way round. */
@Component({
  selector: 'app-language-pair',
  imports: [Tip],
  template: `
    @let me = session.profile()!;
    <span class="hint">{{ session.languageName(me.speakLanguage) }} → {{ session.languageName(me.learnLanguage) }}</span>
    <button type="button" class="round" aria-label="Practicar al revés" tip="Practicar al revés: cambia el idioma que oyes por el que dices"
      [attr.aria-pressed]="reversed()" (click)="swap()">
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"
        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 7h13M12.5 3.5 16 7l-3.5 3.5M17 13H4M7.5 9.5 4 13l3.5 3.5" />
      </svg>
    </button>
    @if (error()) { <span role="alert" class="error">{{ error() }}</span> }
  `,
  host: { class: 'row pair' },
})
export class LanguagePair {
  protected readonly session = inject(Session);
  readonly changed = output<void>();
  protected readonly error = signal('');
  protected readonly reversed = computed(() => this.session.profile()?.speakLanguage !== this.session.profile()?.baseLanguage);

  protected swap() {
    const me = this.session.profile()!;
    this.error.set('');
    this.session.setPair(me.learnLanguage, me.speakLanguage).catch((error) => this.error.set(errorMessage(error)));
    this.changed.emit();
  }
}
