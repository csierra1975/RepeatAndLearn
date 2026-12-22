import { Component, inject, output } from '@angular/core';
import { Session } from './api';

/** The two language selectors and the button that swaps them. */
@Component({
  selector: 'app-language-pair',
  template: `
    @let me = session.profile()!;
    <label>
      <span>Hablo</span>
      <select (change)="set($any($event.target).value, me.learnLanguage)">
        @for (language of session.languages(); track language.code) {
          <option [value]="language.code" [selected]="language.code === me.speakLanguage">{{ language.name }}</option>
        }
      </select>
    </label>
    <button type="button" class="round" aria-label="Invertir los idiomas" title="Invertir los idiomas"
      (click)="set(me.learnLanguage, me.speakLanguage)">
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"
        stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 7h13M12.5 3.5 16 7l-3.5 3.5M17 13H4M7.5 9.5 4 13l3.5 3.5" />
      </svg>
    </button>
    <label>
      <span>Aprendo</span>
      <select (change)="set(me.speakLanguage, $any($event.target).value)">
        @for (language of session.languages(); track language.code) {
          <option [value]="language.code" [selected]="language.code === me.learnLanguage">{{ language.name }}</option>
        }
      </select>
    </label>
  `,
  host: { class: 'row pair' },
})
export class LanguagePair {
  protected readonly session = inject(Session);
  readonly changed = output<void>();

  protected set(speak: string, learn: string) {
    const me = this.session.profile()!;
    // Choosing on one side the language of the other swaps them.
    if (speak === learn) [speak, learn] = [me.learnLanguage, me.speakLanguage];
    void this.session.setPair(speak, learn);
    this.changed.emit();
  }
}
