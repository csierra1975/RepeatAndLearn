import { Component, ElementRef, Injectable, computed, inject, input, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Book, Session } from './api';
import { bookName } from './book-name';
import { Tip } from './tip';
import { Transcriptions } from './transcriptions';

export const ICONS = {
  back: 'M15 5l-7 7 7 7',
  help: 'M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 17.5v.01M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z',
  stats: 'M4 20h16M7 16v-5M12 16V5M17 16V9',
  mode: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  edit: 'M4 20h4L19 9l-4-4L4 16z',
  listen: 'M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H4zM17 14h3v6h-3z',
  voice: 'M9 4a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3',
  ordered: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  random: 'M3 7h4l10 10h4M3 17h4L17 7h4M18 4l3 3-3 3M18 14l3 3-3 3',
  review: 'M4 12a8 8 0 1 1 3 6M4 20v-5h5',
  languages: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4',
  translations: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  phonetics: 'M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6',
  grade: 'M5 12l5 5L20 7',
};

export interface Option {
  icon: string;
  name: string;
  hint: string;
  on: boolean;
  press: () => void;
  /** There is more to choose once this one is on, so its dialog stays open. */
  more?: boolean;
}

/** Choices that go together: one of them, or as many as wanted. */
export interface OptionGroup {
  title: string;
  how: string;
  icon: string;
  /** What is chosen now. */
  value: string;
  several?: boolean;
  note?: string;
  /** How many phrases of the whole book, when they come mixed. */
  amount?: { count: number | null; total: number; set: (event: Event) => void; again: () => void };
  options: Option[];
}

/** A group where one choice is always on. */
export function oneOf(group: Pick<OptionGroup, 'title' | 'note' | 'amount' | 'options'>, how = 'elige una'): OptionGroup {
  const chosen = group.options.find((option) => option.on)!;
  return { ...group, how, icon: chosen.icon, value: chosen.name };
}

/** The groups that every way of practising has. */
@Injectable({ providedIn: 'root' })
export class CommonOptions {
  private readonly session = inject(Session);
  private readonly transcriptions = inject(Transcriptions);

  /** Which language is heard or read and which one is said. `change` is only called with a new direction. */
  languages(change: (speak: string, learn: string) => void): OptionGroup {
    const { speakLanguage, learnLanguage, baseLanguage } = this.session.profile()!;
    const [own, other] = speakLanguage === baseLanguage ? [speakLanguage, learnLanguage] : [learnLanguage, speakLanguage];
    const direction = (from: string, to: string): Option => ({
      icon: ICONS.languages,
      name: `${this.session.languageName(from)} → ${this.session.languageName(to)}`,
      hint: `Para practicar ${this.session.languageName(to).toLowerCase()} partiendo de ${this.session.languageName(from).toLowerCase()}`,
      on: speakLanguage === from,
      press: () => speakLanguage !== from && change(from, to),
    });
    return oneOf({ title: 'Idioma', options: [direction(own, other), direction(other, own)] }, 'elige uno');
  }

  /** What can be added to the practice: the phonetics everywhere, and whatever else a page has. */
  extras(before: Option[] = [], after: Option[] = []): OptionGroup {
    const show = this.transcriptions.show();
    const options = [
      ...before,
      { icon: ICONS.phonetics, name: 'Fonética', hint: 'Escribe cómo suena, debajo de cada frase en el idioma que aprendes', on: show, press: () => this.transcriptions.setShow(!show) },
      ...after,
    ];
    return {
      title: 'Añadir',
      how: options.length > 1 ? 'las que quieras' : 'si quieres',
      icon: options[0]!.icon,
      value: options.filter((option) => option.on).map((option) => option.name).join(', ') || 'Nada',
      several: true,
      options,
    };
  }
}

/**
 * The top of every way of practising: where to go, every choice as the same kind of button, and the
 * messages under them. The content is the explanation that «Cómo se practica» opens.
 */
@Component({
  selector: 'app-practice-top',
  imports: [NgTemplateOutlet, RouterLink, Tip],
  template: `
    <div class="practice-top">
      <div>
        <nav>
          @if (session.course(); as course) {
            <a class="back-to" [routerLink]="['/aprendizajes', course.id]"><ng-container *ngTemplateOutlet="icon; context: { path: icons.back }" /><span><span class="unseen">Volver a </span>{{ course.title }}</span></a>
          } @else {
            <a class="back-to" [routerLink]="back().link"><ng-container *ngTemplateOutlet="icon; context: { path: icons.back }" />{{ back().name }}</a>
          }
        </nav>
        @if (title()) { <h1>{{ title() }}</h1> }
        <span class="hint">{{ detail() }}</span>
        <ng-content select="[under-title]" />
      </div>
      <div class="practice-links">
        <button type="button" class="option" (click)="helpDialog.showModal()">
          <ng-container *ngTemplateOutlet="icon; context: { path: icons.help }" /><span class="long">Cómo se practica</span><span class="short">Ayuda</span>
        </button>
        @if (book(); as current) {
          <a class="button option" [routerLink]="stats()" [queryParams]="query()" tip="Tu progreso en este libro dentro del aprendizaje y las frases que más te cuestan">
            <ng-container *ngTemplateOutlet="icon; context: { path: icons.stats }" /><span class="long">Estadísticas</span><span class="short">Progreso</span>
          </a>
          <a class="button option" [routerLink]="['/libros', current.id, 'elegir']" [queryParams]="query()" tip="Practicar este libro de otra manera">
            <ng-container *ngTemplateOutlet="icon; context: { path: icons.mode }" /><span class="long">Cambiar de modo</span><span class="short">Modo</span>
          </a>
          @if (!current.standard) {
            <a class="button option" [routerLink]="['/libros', current.id, 'editar']" tip="Cambiar las frases y los datos del libro">
              <ng-container *ngTemplateOutlet="icon; context: { path: icons.edit }" />Editar
            </a>
          }
        }
      </div>
    </div>

    @if (groups().length) {
      <!-- With room, every choice in sight. On phones, one button for each group, which opens its choices. -->
      <div class="option-panel">
        @for (group of groups(); track group.title) {
          <div class="option-group" role="group" [attr.aria-label]="group.title">
            <span class="option-title">{{ group.title }} <span class="hint">{{ group.how }}</span></span>
            <div class="option-buttons">
              @for (option of group.options; track option.name) {
                <button type="button" class="option" [attr.aria-pressed]="option.on" (click)="option.press()" [tip]="option.hint">
                  <ng-container *ngTemplateOutlet="icon; context: { path: option.icon }" />{{ option.name }}
                </button>
              }
            </div>
            <ng-container *ngTemplateOutlet="more; context: { group }" />
          </div>
        }
      </div>
      <div class="option-summary">
        @for (group of groups(); track group.title) {
          <button type="button" class="option" aria-haspopup="dialog" (click)="open(group)">
            <ng-container *ngTemplateOutlet="icon; context: { path: group.icon }" />
            <span><span class="hint">{{ group.title }}</span> {{ group.value }}</span>
          </button>
        }
      </div>
    }

    @if (!opened()) { <ng-container *ngTemplateOutlet="messages" /> }

    <dialog #helpDialog closedby="any" aria-labelledby="help-title">
      <div class="stack">
        <h2 id="help-title">Cómo se practica</h2>
        <ng-content />
        <p class="hint"><span class="mouse">Pasa el ratón por encima de un botón</span><span class="touch">Mantén pulsado un botón</span> para ver qué hace.</p>
        <div class="row end"><button type="button" class="primary" (click)="helpDialog.close()">Entendido</button></div>
      </div>
    </dialog>

    <dialog #optionsDialog closedby="any" aria-labelledby="options-title" (close)="chosen.set('')">
      @if (opened(); as group) {
        <div class="stack">
          <h2 id="options-title">{{ group.title }} <span class="hint">{{ group.how }}</span></h2>
          @for (option of group.options; track option.name) {
            <button type="button" class="option wide-option" [attr.aria-pressed]="option.on" (click)="choose(group, option)">
              <ng-container *ngTemplateOutlet="icon; context: { path: option.icon }" />
              <span>{{ option.name }}<span class="hint">{{ option.hint }}</span></span>
            </button>
          }
          <ng-container *ngTemplateOutlet="more; context: { group }" />
          <ng-container *ngTemplateOutlet="messages" />
          <div class="row end"><button type="button" class="primary" (click)="optionsDialog.close()">Hecho</button></div>
        </div>
      }
    </dialog>

    <ng-template #icon let-path="path">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path [attr.d]="path" />
      </svg>
    </ng-template>

    <ng-template #messages>
      <p role="alert" class="error message">{{ error() }}</p>
      <p role="alert" class="error message">{{ transcriptions.show() ? transcriptions.error() : '' }}</p>
    </ng-template>

    <ng-template #more let-group="group">
      @if (asGroup(group).amount; as amount) {
        <div class="row">
          <label class="inline">
            <span>Cuántas frases</span>
            <input type="number" min="1" [max]="amount.total" placeholder="todas" [value]="amount.count ?? ''" (change)="amount.set($event)" (keyup.enter)="optionsDialog.close()" />
          </label>
          <button type="button" class="option" (click)="amount.again()" tip="Vuelve a barajar las frases"><ng-container *ngTemplateOutlet="icon; context: { path: icons.random }" />Mezclar otra vez</button>
        </div>
      }
      @if (asGroup(group).note) { <p class="hint">{{ asGroup(group).note }}</p> }
    </ng-template>
  `,
  styles: `:host { display: contents; }`,
})
export class PracticeTop {
  protected readonly session = inject(Session);
  protected readonly transcriptions = inject(Transcriptions);
  protected readonly icons = ICONS;
  private readonly optionsDialog = viewChild.required<ElementRef<HTMLDialogElement>>('optionsDialog');
  /** The book practised, when it is only one. */
  readonly book = input<Book | null>(null);
  /** The part of the address of its statistics that belongs to this way of practising. */
  readonly mode = input<'oido' | 'variaciones' | 'conversacion'>();
  /** The title, when it is not the book's. */
  readonly heading = input<string>();
  readonly detail = input('');
  /** Where to go back to without an aprendizaje. */
  readonly back = input({ link: '/', name: 'Volver al inicio' });
  readonly groups = input.required<OptionGroup[]>();
  readonly error = input('');
  protected readonly title = computed(() => {
    const book = this.book();
    return this.heading() ?? (!book ? '' : book.standard ? book.title : bookName(book));
  });
  protected readonly stats = computed(() => ['/libros', this.book()!.id, ...(this.mode() ? [this.mode()!] : []), 'estadisticas']);
  protected readonly query = computed(() => ({ aprendizaje: this.session.course()?.id }));
  /** Title of the group whose dialog is open. */
  protected readonly chosen = signal('');
  protected readonly opened = computed(() => this.groups().find((group) => group.title === this.chosen()) ?? null);

  /** Templates do not know the type of what they are given. */
  protected asGroup(group: OptionGroup) {
    return group;
  }

  protected open(group: OptionGroup) {
    this.chosen.set(group.title);
    this.optionsDialog().nativeElement.showModal();
  }

  protected choose(group: OptionGroup, option: Option) {
    if (!group.several && !option.more) this.optionsDialog().nativeElement.close();
    option.press();
  }
}
