import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { errorMessage } from './api';
import { Sound, soundAudio } from './grammar-api';
import { MouthDrawing } from './mouth-drawing';
import { phonemes } from './phonemes';
import { Sounds } from './sounds';
import { speaker } from './speaker';

/** The sounds of one expression, one by one. Touching one says it and shows the mouth. */
@Component({
  selector: 'app-sound-peek',
  imports: [RouterLink, MouthDrawing],
  template: `
    <div class="sound-keys" role="group" aria-label="Sonidos">
      @for (part of parts(); track $index) {
        <button type="button" class="ipa" [class.starts]="part.starts && $index" [attr.aria-pressed]="chosen() === $index" (click)="choose($index)">{{ part.stress }}{{ part.symbol }}</button>
      }
    </div>
    <p role="alert" class="error">{{ error() || voice.error() }}</p>
    @if (sound(); as sound) {
      <div class="peek">
        <app-mouth [symbol]="sound.symbol" view="small" />
        <div>
          <b class="ipa">/{{ sound.symbol }}/</b> como en <b lang="en">{{ sound.word }}</b><br />
          <span class="hint">{{ sound.tip }}</span><br />
          <a class="link" [routerLink]="['/gramatica/fonetica', sound.id]">Ver cómo se pronuncia</a>
        </div>
      </div>
    }
  `,
})
export class SoundPeek {
  readonly ipa = input.required<string>();
  protected readonly parts = computed(() => phonemes(this.ipa()));
  protected readonly chosen = linkedSignal<string, number | null>({ source: this.ipa, computation: () => null });
  private readonly all = signal(new Map<string, Sound>());
  protected readonly sound = computed(() => this.all().get(this.parts()[this.chosen() ?? -1]?.symbol ?? ''));
  protected readonly error = signal('');
  protected readonly voice = speaker();

  constructor() {
    inject(Sounds).bySymbol().then(
      (sounds) => this.all.set(sounds),
      (error) => this.error.set(errorMessage(error)),
    );
  }

  protected choose(index: number) {
    this.chosen.set(index);
    const sound = this.sound();
    if (sound) void this.voice.say(soundAudio(sound.id));
  }
}
