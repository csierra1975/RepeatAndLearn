import { Component, ElementRef, OnInit, inject, input, signal, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { KINDS, Market, MarketDetail, MarketReview, ReviewSort, Session, errorMessage } from '../api';
import { levelName } from '../book-name';
import { about, phrasesIn, phrasesTime } from '../estimate';
import { LibraryAsk } from '../library-ask';
import { STAR, Stars, oneDecimal } from '../stars';

type Dialog = { kind: 'review' } | { kind: 'report'; review?: MarketReview };
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** A book of the market: what it is, what others say of it, and adding it to one's own. */
@Component({
  imports: [DatePipe, LibraryAsk, RouterLink, Stars],
  template: `
    <div class="page">
      <a class="button go-back" routerLink="/libros" [queryParams]="{ ver: 'market', idioma: idioma() }">Volver al market</a>
      @if (!dialog()) { <p role="alert" class="error">{{ error() }}</p> }
      <p role="status" class="notice-line">{{ notice() }}</p>
      @if (book(); as current) {
        <div class="market-book">
          <section class="stack">
            <span class="badges"><span class="badge">{{ kindName(current) }}</span><span class="badge">{{ levelName(current.level) }}</span></span>
            <h1>{{ current.title }}</h1>
            <p>{{ current.description }}</p>
            <p class="hint">De {{ current.author }} · {{ current.phraseCount === 1 ? '1 frase' : current.phraseCount + ' frases' }} · {{ time(current) }} · {{ languages(current) }} · actualizado el {{ day(current.updatedAt) }}</p>
            @if (current.automatic) { <p class="hint">{{ current.automatic === 1 ? '1 frase tiene' : current.automatic + ' frases tienen' }} traducciones automáticas sin revisar.</p> }
            @if (!current.visible) {
              <p class="callout">{{ current.removed ? 'Esta lista está oculta en el market mientras se revisa.' : 'No está publicada: ahora solo la ves tú.' }}</p>
            }
            <div class="row">
              @if (current.own) {
                <span class="badge">Es tu lista</span>
              } @else if (current.copyId) {
                <a class="button primary" [routerLink]="['/libros', current.copyId, 'elegir']" [queryParams]="{ idioma: session.libraryLanguage(idioma()) }">Practicar</a>
                <button type="button" (click)="open({ kind: 'review' })" [disabled]="current.review?.removed">
                  {{ current.review ? 'Cambiar mi valoración' : 'Valorar' }}
                </button>
              } @else {
                <button type="button" class="primary" [disabled]="busy()" (click)="add()">{{ current.kind === 'situacion' ? 'Añadir a mis situaciones' : 'Añadir a mis frases' }}</button>
                @if (current.review && !current.review.removed) { <button type="button" (click)="open({ kind: 'review' })">Cambiar mi valoración</button> }
              }
              @if (!current.own) { <button type="button" class="link" (click)="open({ kind: 'report' })">Denunciar</button> }
            </div>
            @if (current.review?.removed) { <p class="hint">Tu reseña de estas frases está oculta.</p> }
            <div class="panel">
              <h2>Algunas frases</h2>
              <ul class="preview">
                @for (text of current.sample; track $index) {
                  <li><strong>{{ text[current.baseLanguage] }}</strong>
                    @if (translation(current, text); as other) { <span class="hint">{{ other }}</span> }</li>
                }
              </ul>
            </div>
          </section>
          <section class="panel stack" aria-labelledby="ratings-title">
            <h2 id="ratings-title">Valoraciones</h2>
            @if (current.ratings) {
              <div class="rating">
                <span class="total">{{ mark(current.average!) }}</span>
                <span><app-stars [value]="current.average!" /><br /><span class="hint">{{ current.ratings === 1 ? '1 valoración' : current.ratings + ' valoraciones' }}</span></span>
              </div>
              <div class="histogram">
                @for (row of current.stars; track row.stars) {
                  <span>{{ row.stars }} ★</span>
                  <span class="track"><span [style.width.%]="(100 * row.total) / current.ratings"></span></span>
                  <span>{{ row.total }}</span>
                }
              </div>
            } @else {
              <p class="hint">Sin valorar todavía.</p>
            }
          </section>
        </div>

        <section class="panel" aria-labelledby="reviews-title">
          <div class="row between">
            <h2 id="reviews-title">Reseñas</h2>
            <select aria-label="Orden de las reseñas" (change)="sortBy($any($event.target).value)">
              <option value="recientes">Más recientes</option>
              <option value="mejores">Mejores notas</option>
              <option value="peores">Peores notas</option>
            </select>
          </div>
          @for (review of reviews(); track review.id) {
            <article class="review">
              <span class="rating"><app-stars [value]="review.stars" /><strong>{{ review.author }}</strong>
                <span class="hint">{{ review.updatedAt | date: 'd/M/yyyy' }}</span></span>
              @if (review.outdated) { <span class="hint">Sobre una versión anterior de las frases</span> }
              @if (review.comment) { <p>{{ review.comment }}</p> }
              @if (review.own) {
                <button type="button" class="link start danger" (click)="removeReview()">Borrar mi reseña</button>
              } @else {
                <button type="button" class="link start" (click)="open({ kind: 'report', review })">Denunciar esta reseña</button>
              }
            </article>
          } @empty {
            <p class="hint review">Todavía no hay reseñas.</p>
          }
          @if (more()) { <button type="button" (click)="loadReviews(true)">Ver más reseñas</button> }
        </section>
      }
    </div>

    <dialog #dialogElement closedby="any" aria-labelledby="dialog-title" (close)="dialog.set(null)">
      @if (dialog(); as current) {
        <form class="stack" (submit)="submit($event)">
          @if (current.kind === 'review') {
            <h2 id="dialog-title">¿Qué te parece «{{ book()!.title }}»?</h2>
            <fieldset>
              <legend class="unseen">Estrellas</legend>
              <div class="pick">
                @for (star of [1, 2, 3, 4, 5]; track star) {
                  <label [class.full]="star <= stars()">
                    <input class="unseen" type="radio" name="stars" required data-ask="Elige cuántas estrellas le das." [value]="star" [checked]="star === stars()" (change)="stars.set(star)" />
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path [attr.d]="path" /></svg>
                    <span class="unseen">{{ star === 1 ? '1 estrella' : star + ' estrellas' }}</span>
                  </label>
                }
              </div>
              <strong>{{ stars() ? stars() + ' de 5' : 'Sin estrellas' }}</strong>
            </fieldset>
            <label class="field">
              <span>Reseña (opcional)</span>
              <textarea name="comment" rows="4" maxlength="1000" [value]="book()!.review?.comment ?? ''"></textarea>
            </label>
            @if (session.profile()?.publicName; as name) {
              <p class="hint">Se publica con tu nick ({{ name }}). Puedes cambiar la reseña o borrarla cuando quieras.</p>
              @if (!session.profile()?.publicNameLocked) {
                <p class="callout"><span>Cuando publiques ya no podrás cambiar de nick.
                  <a routerLink="/cuenta" fragment="nick" [queryParams]="{ volver: router.url }">Cambiarlo antes</a></span></p>
              }
            } @else {
              <p class="callout"><span>Antes de publicar una reseña necesitas un nick, que es como te verán los demás.
                <a routerLink="/cuenta" fragment="nick" [queryParams]="{ volver: router.url }">Poner mi nick</a></span></p>
            }
          } @else {
            <h2 id="dialog-title">{{ current.review ? 'Denunciar la reseña de ' + current.review.author : 'Denunciar esta lista' }}</h2>
            <label class="field">
              <span>¿Qué pasa? Lo revisará quien cuida del market.</span>
              <textarea name="reason" rows="3" maxlength="500" required data-ask="Cuéntanos qué pasa."></textarea>
            </label>
          }
          <p role="alert" class="error">{{ error() }}</p>
          <div class="row end">
            <button type="button" (click)="closeDialog()">Cancelar</button>
            <button class="primary" [disabled]="busy()">
              {{ current.kind === 'review' ? 'Publicar' : 'Enviar' }}
            </button>
          </div>
        </form>
      }
    </dialog>
    <app-library-ask />
  `,
})
export class MarketBookPage implements OnInit {
  protected readonly time = (book: MarketDetail) => about(phrasesTime(phrasesIn(book, this.session.libraryLanguage(this.idioma())), book.level));
  protected readonly session = inject(Session);
  protected readonly router = inject(Router);
  private readonly market = inject(Market);
  private readonly dialogElement = viewChild.required<ElementRef<HTMLDialogElement>>('dialogElement');
  readonly id = input.required<string>();
  /** The language chosen in the Biblioteca, to go back to it. */
  readonly idioma = input<string>();
  private readonly ask = viewChild.required(LibraryAsk);
  protected readonly path = STAR;
  protected readonly levelName = levelName;
  protected readonly mark = oneDecimal;
  protected readonly book = signal<MarketDetail | null>(null);
  protected readonly reviews = signal<MarketReview[]>([]);
  protected readonly more = signal(false);
  protected readonly dialog = signal<Dialog | null>(null);
  protected readonly stars = signal(0);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  private sort: ReviewSort = 'recientes';
  private page = 1;

  ngOnInit() {
    this.session.course.set(null);
    void this.run(() => this.load());
  }

  private async load() {
    this.book.set(await this.market.get(this.id()));
    await this.loadReviews();
  }

  protected async loadReviews(next = false) {
    const page = next ? this.page + 1 : 1;
    try {
      const found = await this.market.reviews(this.id(), this.sort, page);
      this.page = page;
      this.reviews.update((reviews) => (next ? [...reviews, ...found.reviews] : found.reviews));
      this.more.set(found.more);
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  protected sortBy(sort: ReviewSort) {
    this.sort = sort;
    void this.loadReviews();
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

  protected add() {
    this.ask().add(this.book()!.title, async () => {
      await this.market.copy(this.id());
      this.notice.set(`Ya está en tus ${this.book()!.kind === 'situacion' ? 'situaciones' : 'frases'}. Se conserva aunque su autor la quite del market.`);
      await this.load();
    });
  }

  protected removeReview() {
    void this.run(async () => {
      await this.market.removeReview(this.id());
      await this.load();
    });
  }

  protected open(dialog: Dialog) {
    this.error.set('');
    this.notice.set('');
    this.stars.set(this.book()?.review?.stars ?? 0);
    this.dialog.set(dialog);
    // Shown once its contents are there, so it lands on the first field.
    setTimeout(() => this.dialogElement().nativeElement.showModal());
  }

  protected closeDialog() {
    this.dialogElement().nativeElement.close();
  }

  protected submit(event: Event) {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    const dialog = this.dialog()!;
    void this.run(async () => {
      if (dialog.kind === 'report') {
        await this.market.report(this.id(), String(data.get('reason')), dialog.review?.id);
        this.closeDialog();
        this.notice.set('Gracias. Lo revisaremos.');
        return;
      }
      await this.market.review(this.id(), { stars: this.stars(), comment: String(data.get('comment')) });
      this.session.profile.update((profile) => profile && { ...profile, publicNameLocked: true });
      this.closeDialog();
      await this.load();
    });
  }

  protected kindName(book: MarketDetail) {
    return KINDS.find((kind) => kind.id === book.kind)?.name;
  }

  protected day(date: string) {
    const when = new Date(date);
    return `${when.getDate()} de ${MONTHS[when.getMonth()]}`;
  }

  protected languages(book: MarketDetail) {
    // The language it is written in goes first.
    const codes = Object.keys(book.languages).sort((a, b) => Number(b === book.baseLanguage) - Number(a === book.baseLanguage));
    const names = codes.map((code) => this.session.languageName(code).toLowerCase());
    return names.join(', ');
  }

  /** The phrase in the language being learned, or in another the book has. */
  protected translation(book: MarketDetail, text: Record<string, string>) {
    const profile = this.session.profile()!;
    const langs = [profile.learnLanguage, profile.speakLanguage, ...Object.keys(text)];
    const lang = langs.find((code) => code !== book.baseLanguage && text[code]);
    return lang ? text[lang] : '';
  }
}
