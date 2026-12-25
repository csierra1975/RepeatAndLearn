import { Component, computed, inject, output, signal } from '@angular/core';
import { Session, errorMessage } from './api';

/** Which of the two languages is heard and which one is said: the two ways round, with their names. */
@Component({
  selector: 'app-language-pair',
  template: `
    @let me = session.profile()!;
    <span class="option-title" id="way-title">¿En qué sentido practicas?</span>
    <div class="row" role="group" aria-labelledby="way-title">
      @for (way of ways(); track way.speak) {
        <button type="button" class="chip" [attr.aria-pressed]="me.speakLanguage === way.speak" (click)="choose(way.speak, way.learn)">
          <span class="way-long">Oigo {{ session.languageName(way.speak).toLowerCase() }}, digo {{ session.languageName(way.learn).toLowerCase() }}</span>
          <span class="way-short">{{ session.languageName(way.speak) }} → {{ session.languageName(way.learn).toLowerCase() }}</span>
        </button>
      }
    </div>
    @if (error()) { <span role="alert" class="error">{{ error() }}</span> }
  `,
  host: { class: 'way' },
})
export class LanguagePair {
  protected readonly session = inject(Session);
  readonly changed = output<void>();
  protected readonly error = signal('');
  /** Own language first: it is how one starts. */
  protected readonly ways = computed(() => {
    const me = this.session.profile()!;
    const own = me.speakLanguage === me.baseLanguage ? me.speakLanguage : me.learnLanguage;
    const other = own === me.speakLanguage ? me.learnLanguage : me.speakLanguage;
    return [{ speak: own, learn: other }, { speak: other, learn: own }];
  });

  protected choose(speak: string, learn: string) {
    if (this.session.profile()!.speakLanguage === speak) return;
    this.error.set('');
    this.session.setPair(speak, learn).catch((error) => this.error.set(errorMessage(error)));
    this.changed.emit();
  }
}
