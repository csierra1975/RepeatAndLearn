import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Courses, LEVELS, Level, Session, errorMessage } from '../api';
import { levelName } from '../book-name';
import { GuideStrip } from '../guide-strip';
import { injectQuotas } from '../quotas';

type Missing = 'language' | 'title';

/** How to say that each part is missing, and the control that gets the focus. */
const MISSING: Record<Missing, { text: string; control: string }> = {
  language: { text: 'elegir el idioma', control: 'button.chip' },
  title: { text: 'escribir un título', control: '[name=title]' },
};

/** Creates an aprendizaje, or changes the title and level of the one in the address. What goes in it is added inside. */
@Component({
  imports: [GuideStrip, RouterLink],
  template: `
    <div class="page narrow-page">
      <a class="button go-back" [routerLink]="id() ? ['/aprendizajes', id()] : ['/']">Volver</a>
      <h1>{{ id() ? 'Cambiar el aprendizaje' : 'Nuevo aprendizaje' }}</h1>
      @if (!id()) { <app-guide-strip /> }
      @if (!id() && quotas.full('courses'); as full) { <p class="callout">{{ full }}</p> }
      @else if (id() || quotas.room('courses')) {
      <form class="stack" novalidate (submit)="save($event)">
        @if (!id()) {
          <fieldset class="stack" [class.unfilled]="lacks('language')" [attr.aria-describedby]="lacks('language') ? 'language-missing' : null">
            <legend>¿Qué idioma quieres aprender?</legend>
            <div class="row">
              @for (option of targets(); track option.code) {
                <button type="button" class="chip" [attr.aria-pressed]="language() === option.code"
                  (click)="language.set(option.code)">{{ option.name }}</button>
              }
            </div>
            @if (lacks('language')) { <p id="language-missing" class="error">Elige un idioma.</p> }
          </fieldset>
        }
        <label class="field">
          <span>Título</span>
          <input name="title" maxlength="200" aria-required="true" [attr.aria-invalid]="lacks('title') || null"
            [value]="title()" (input)="title.set($any($event.target).value)" />
          @if (lacks('title')) { <span class="error">Escribe un título.</span> }
        </label>
        <label class="inline">
          <span>Nivel</span>
          <select name="level" (change)="level.set($any($event.target).value)">
            @for (option of levels; track option) { <option [value]="option" [selected]="option === level()">{{ levelName(option) }}</option> }
          </select>
        </label>
        <p role="alert" class="error">{{ missingText() || error() }}</p>
        <button class="primary start" [disabled]="busy()">{{ id() ? 'Guardar' : 'Crear el aprendizaje' }}</button>
      </form>
      }
    </div>
  `,
})
export class CourseFormPage implements OnInit {
  protected readonly session = inject(Session);
  protected readonly quotas = injectQuotas();
  private readonly courses = inject(Courses);
  private readonly router = inject(Router);
  readonly id = input<string>();
  protected readonly levels: Level[] = LEVELS;
  protected readonly levelName = levelName;
  protected readonly level = signal<Level>('principiante');
  protected readonly title = signal('');
  protected readonly language = signal('');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly targets = computed(() =>
    this.session.languages().filter((language) => language.code !== this.session.profile()?.baseLanguage),
  );
  /** What is still to be filled in. It is only marked once the person has tried to save. */
  private readonly missing = computed(() => {
    const missing: Missing[] = [];
    if (!this.id() && !this.language()) missing.push('language');
    if (!this.title().trim()) missing.push('title');
    return missing;
  });
  private readonly tried = signal(false);
  protected readonly missingText = computed(() =>
    this.tried() && this.missing().length
      ? `Te falta ${new Intl.ListFormat('es').format(this.missing().map((part) => MISSING[part].text))}.`
      : '',
  );

  protected lacks(part: Missing) {
    return this.tried() && this.missing().includes(part);
  }

  ngOnInit() {
    const id = this.id();
    if (!id) return;
    void this.run(async () => {
      const course = await this.courses.get(id);
      this.title.set(course.title);
      this.level.set(course.level);
    });
  }

  protected save(event: Event) {
    event.preventDefault();
    this.tried.set(true);
    const [first] = this.missing();
    if (first) {
      this.error.set('');
      (event.target as HTMLFormElement).querySelector<HTMLElement>(MISSING[first].control)?.focus();
      return;
    }
    const id = this.id();
    const level = this.level();
    void this.run(async () => {
      const course = id
        ? await this.courses.update(id, { title: this.title(), level })
        : await this.courses.create({ title: this.title(), level, language: this.language() });
      await this.router.navigate(['/aprendizajes', course.id]);
    });
  }

  private async run(work: () => Promise<unknown>) {
    this.busy.set(true);
    this.error.set('');
    try {
      await work();
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
