import { Component, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session, errorMessage } from '../api';
import { LanguagePair } from '../language-pair';
import { Notebook, Summary } from '../notebook';

/** Today's review of the language being practised, all together or one kind at a time. */
@Component({
  imports: [LanguagePair, RouterLink],
  template: `
    <div class="page narrow-page">
      <h1>Repaso de hoy</h1>
      <app-language-pair />
      <p role="alert" class="error">{{ error() }}</p>
      @if (notebook(); as mine) {
        <ul class="entries">
          <li>
            <b class="count">{{ mine.review.failed }}</b>
            <div class="phrase"><strong>Frases que te tocan</strong><span class="hint">Las que fallaste o conviene repetir</span></div>
            @if (mine.review.failed) { <a class="button" routerLink="/cuaderno/practicar/repaso" [queryParams]="{ solo: 'falladas' }">Repasar</a> }
          </li>
          <li>
            <b class="count">{{ mine.review.favorites }}</b>
            <div class="phrase"><strong>Favoritas</strong><span class="hint">Unas pocas cada día</span></div>
            @if (mine.review.favorites) { <a class="button" routerLink="/cuaderno/practicar/repaso" [queryParams]="{ solo: 'favoritas' }">Repasar</a> }
          </li>
          <li>
            <b class="count">{{ mine.review.words }}</b>
            <div class="phrase"><strong>Palabras</strong><span class="hint">Con tarjetas</span></div>
            @if (mine.review.words) { <a class="button" routerLink="/cuaderno" [queryParams]="{ tab: 'vocabulario', tarjetas: 1 }">Repasar</a> }
          </li>
        </ul>
        @if (mine.review.failed && mine.review.favorites) {
          <a class="button primary" routerLink="/cuaderno/practicar/repaso">Repasar todas las frases</a>
        }
        @if (!mine.review.failed) {
          <p class="hint">Las frases falladas salen aquí cuando practicas con «Corregir mi voz».</p>
        }
        <p class="hint">Objetivo diario: {{ mine.today }} de {{ mine.goal }}@if (mine.streak) { · racha de {{ mine.streak === 1 ? '1 día' : mine.streak + ' días' }} }</p>
      }
    </div>
  `,
})
export class ReviewPage {
  private readonly session = inject(Session);
  private readonly api = inject(Notebook);
  protected readonly notebook = signal<Summary | null>(null);
  protected readonly error = signal('');

  constructor() {
    this.session.course.set(null);
    // What is due depends on the language and direction being practised.
    effect(() => {
      this.session.pairSaved();
      untracked(() => {
        this.api.summary().then(
          (summary) => this.notebook.set(summary),
          (error) => this.error.set(errorMessage(error)),
        );
      });
    });
  }
}
