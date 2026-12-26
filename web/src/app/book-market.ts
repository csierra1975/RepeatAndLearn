import { Component, ElementRef, OnInit, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Book, BookUpdate, KINDS, Kind, Listing, Market, Session, errorMessage } from './api';
import { ICONS, Icon } from './icon';
import { Stars, oneDecimal } from './stars';
import { Wait } from './wait';

/** One's own book in the market: publishing it, publishing its changes and taking it off. */
@Component({
  selector: 'app-book-market',
  imports: [Icon, RouterLink, Stars, Wait],
  template: `
    @if (compact()) {
      <!-- Only the next step in the market, as one more button among what can be done with the book. -->
      @if (listing()?.published && !listing()?.removed) {
        @if (pending() && !blocked()) { <button type="button" class="primary" [disabled]="busy()" (click)="publishChanges()"><app-icon [path]="icons.market" />Publicar cambios</button> }
        <a class="button" [routerLink]="['/market', listing()!.id]" aria-label="Publicado: ver en el market"><app-icon [path]="icons.market" />Publicado</a>
      } @else {
        <button type="button" [disabled]="!loaded() || !book().closed || blocked() || !!listing()?.removed" (click)="open()"><app-icon [path]="icons.market" />Publicar</button>
        @if (listing()?.removed) { <p class="hint whole">Esta lista está oculta en el market mientras se revisa.</p> }
        @else if (blocked()) { <p class="hint whole">Tu cuenta está bloqueada para publicar mientras revisamos la situación.</p> }
        @else if (!book().closed) { <p class="hint whole">Márcala como lista para practicar antes de publicarla.</p> }
      }
      @if (!dialog().open && error()) { <p role="alert" class="error whole">{{ error() }}</p> }
    } @else {
    <section class="panel stack" aria-labelledby="market-title">
      <div class="row between">
        <h2 id="market-title">Market</h2>
        @if (listing()?.published && !listing()?.removed) { <span class="badge good">Publicado</span> }
      </div>
      @if (!dialog().open) { <p role="alert" class="error">{{ error() }}</p> }
      @if (listing(); as current) {
        @if (current.ratings) {
          <span class="rating"><app-stars [value]="current.average!" /><strong>{{ mark(current.average!) }}</strong>
            <span class="hint">{{ current.ratings === 1 ? '1 valoración' : current.ratings + ' valoraciones' }} · {{ people(current.copies) }}</span></span>
        } @else {
          <span class="hint">Sin valorar todavía · {{ people(current.copies) }}</span>
        }
        <a class="link start" [routerLink]="['/market', current.id]">Ver la ficha y las reseñas</a>
      }
      @if (blocked()) {
        <p class="callout">Tu cuenta está bloqueada para publicar mientras revisamos la situación.</p>
      }
      @if (listing()?.removed) {
        <p class="callout">Esta lista está oculta en el market mientras se revisa.</p>
      } @else if (listing()?.published) {
        @if (pending()) { <p class="callout">{{ pendingText() }} En el market sigue la versión anterior.</p> }
        <div class="row">
          @if (!blocked()) {
            @if (pending()) { <button type="button" class="primary" [disabled]="busy()" (click)="publishChanges()">Publicar los cambios</button> }
            <button type="button" (click)="open()">Editar nombre y descripción</button>
          }
          <button type="button" class="link" [disabled]="busy()" (click)="unpublish()">Despublicar</button>
        </div>
      } @else {
        <p>{{ listing() ? 'La quitaste del market: ahora solo la ves tú.' : 'Solo tú ves esta lista.' }}</p>
        <button type="button" class="primary start" [disabled]="!loaded() || !book().closed || blocked()" (click)="open()">Publicar en el market</button>
        @if (!book().closed) { <span class="hint">Márcala como lista para practicar antes de publicarla.</span> }
      }
    </section>
    }

    <dialog #dialogElement closedby="any" aria-labelledby="publish-title">
      <form class="stack" (submit)="save($event)">
        <h2 id="publish-title">{{ listing()?.published ? 'Cómo sale en el market' : 'Publicar en el market' }}</h2>
        <label class="field">
          <span>Nombre</span>
          <input name="title" maxlength="80" required data-ask="Escribe el nombre de la lista." [value]="listing()?.title ?? book().title" />
        </label>
        <label class="field">
          <span>Descripción: de qué va</span>
          <textarea name="description" rows="3" maxlength="500" required data-ask="Cuenta de qué van las frases." [value]="listing()?.description ?? ''"></textarea>
        </label>
        <fieldset>
          <legend>Tipo</legend>
          <div class="kinds">
            @for (option of kinds; track option.id) {
              <label class="choice">
                <input type="radio" name="kind" [value]="option.id" [checked]="option.id === kind()" />
                <span><strong>{{ option.name }}</strong><span class="hint">{{ option.what }}</span></span>
              </label>
            }
          </div>
        </fieldset>
        @if (!listing()?.published) { <p><strong>¿Seguro que quieres publicarla?</strong> Aparecerá en el market y seguirás teniéndola en «Mías».</p> }
        <p class="hint">Cualquiera con cuenta podrá verlo y añadirlo, con todas sus frases. No pongas datos personales. Si lo despublicas, quien ya lo tenga lo conserva.</p>
        @if (session.profile()?.publicName; as name) {
          @if (!session.profile()?.publicNameLocked) {
            <p class="callout"><span>Se publicará con el nick <strong>{{ name }}</strong>. Cuando publiques ya no podrás cambiarlo, aunque después lo despubliques.
              <a routerLink="/cuenta" fragment="nick" [queryParams]="{ volver: router.url }">Cambiarlo antes</a></span></p>
          }
        } @else {
          <p class="callout"><span>Antes de publicar necesitas un nick, que es como te verán los demás.
            <a routerLink="/cuenta" fragment="nick" [queryParams]="{ volver: router.url }">Poner mi nick</a></span></p>
        }
        <p role="alert" class="error">{{ error() }}</p>
        <div class="row end">
          <button type="button" (click)="dialogElement.close()">Cancelar</button>
          <button class="primary" [disabled]="busy() || !session.profile()?.publicName">{{ listing()?.published ? 'Guardar' : 'Publicar' }}</button>
        </div>
      </form>
    </dialog>
    <app-wait [text]="waiting()" />
  `,
  styles: `:host { display: block; } :host.in-row { display: contents; } .whole { order: 1; flex-basis: 100%; }`,
  host: { '[class.in-row]': 'compact()' },
})
export class BookMarket implements OnInit {
  protected readonly session = inject(Session);
  protected readonly router = inject(Router);
  private readonly market = inject(Market);
  private readonly element = viewChild.required<ElementRef<HTMLDialogElement>>('dialogElement');
  readonly book = input.required<Book>();
  /** Just the button, to sit in a row of them. */
  readonly compact = input(false);
  /** Grows when the phrases of the book change, to count again what is not published. */
  readonly edits = input(0);
  protected readonly icons = ICONS;
  protected readonly kinds = KINDS;
  protected readonly mark = oneDecimal;
  protected readonly listing = signal<Listing | null>(null);
  protected readonly loaded = signal(false);
  protected readonly blocked = signal(false);
  protected readonly busy = signal(false);
  /** What the page is blocked for, if it is. */
  protected readonly waiting = signal('');
  protected readonly error = signal('');
  protected readonly kind = computed<Kind>(() => this.listing()?.kind ?? 'personalizado');
  protected readonly pending = computed(() => !!(this.listing()?.changes || this.listing()?.levelChanged));
  protected readonly pendingText = computed(() => {
    const changes = this.listing()?.changes ?? 0;
    if (!changes) return 'Has cambiado el nivel.';
    return changes === 1 ? 'Has cambiado 1 frase desde que lo publicaste.' : `Has cambiado ${changes} frases desde que lo publicaste.`;
  });

  ngOnInit() {
    void this.refresh();
  }

  protected dialog() {
    return this.element().nativeElement;
  }

  async refresh() {
    try {
      const found = await this.market.listing(this.book().id);
      this.listing.set(found.listing);
      this.blocked.set(found.blocked);
      this.loaded.set(true);
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  protected people(copies: number) {
    return copies === 1 ? '1 persona lo tiene' : `${copies} personas lo tienen`;
  }

  protected open() {
    this.error.set('');
    this.dialog().showModal();
  }

  private async run(work: () => Promise<{ listing: Listing }>, waiting = '') {
    this.busy.set(true);
    this.waiting.set(waiting);
    this.error.set('');
    try {
      this.listing.set((await work()).listing);
      return true;
    } catch (error) {
      this.error.set(errorMessage(error));
      return false;
    } finally {
      this.busy.set(false);
      this.waiting.set('');
    }
  }

  protected async save(event: Event) {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    const done = await this.run(() =>
      this.market.publish(this.book().id, {
        title: String(data.get('title')),
        description: String(data.get('description')),
        kind: data.get('kind') as Kind,
      }),
      this.listing()?.published ? 'Guardando los cambios…' : 'Publicando la lista…',
    );
    if (!done) return;
    this.session.profile.update((profile) => profile && { ...profile, publicNameLocked: true });
    this.dialog().close();
  }

  protected publishChanges() {
    void this.run(() => this.market.publishChanges(this.book().id), 'Publicando los cambios…');
  }

  protected unpublish() {
    void this.run(() => this.market.unpublish(this.book().id));
  }
}

/** A book taken from the market: what its author has changed, to take it or leave the copy as it is. */
@Component({
  selector: 'app-book-update',
  imports: [Wait],
  template: `
    <p role="alert" class="error">{{ error() }}</p>
    @if (update(); as found) {
      <section class="update" aria-labelledby="update-title">
        <h2 id="update-title">{{ found.author }} ha cambiado estas frases</h2>
        <p>{{ summary() }}</p>
        <ul class="changes">
          @for (text of found.added; track $index) {
            <li><span class="hint">Nueva</span><strong>{{ text[book().baseLanguage] }}</strong></li>
          }
          @for (phrase of found.changed; track $index) {
            <li><span class="hint">Corregida</span>
              @for (change of phrase.texts; track change.lang) {
                <span>@if (change.before) { <s>{{ change.before }}</s> } <strong>{{ change.after ?? '' }}</strong></span>
              }</li>
          }
          @for (text of found.removed; track $index) {
            <li><span class="hint">Quitada</span><s>{{ text[book().baseLanguage] }}</s></li>
          }
        </ul>
        @if (more()) { <p class="hint">Y {{ more() }} cambios más.</p> }
        <p class="hint">Conservas tu progreso en las frases que siguen.</p>
        <div class="row">
          <button type="button" class="primary" [disabled]="busy()" (click)="answer(true)">Actualizar mis frases</button>
          @if (book().hasUpdate) { <button type="button" [disabled]="busy()" (click)="answer(false)">Dejarlo como está</button> }
        </div>
      </section>
    }
    <app-wait [text]="waiting()" />
  `,
  styles: `:host { display: contents; }`,
})
export class BookUpdateNotice implements OnInit {
  private readonly market = inject(Market);
  readonly book = input.required<Book>();
  /** The copy was updated or left as it is. */
  readonly answered = output();
  protected readonly update = signal<BookUpdate | null>(null);
  protected readonly busy = signal(false);
  /** What the page is blocked for, if it is. */
  protected readonly waiting = signal('');
  protected readonly error = signal('');
  protected readonly summary = computed(() => {
    const { added, changed, removed } = this.update()!.counts;
    const count = (total: number, one: string, many: string) => (total ? [`${total} ${total === 1 ? one : many}`] : []);
    const parts = [
      ...count(added, 'frase nueva', 'frases nuevas'),
      ...count(changed, 'corregida', 'corregidas'),
      ...count(removed, 'quitada', 'quitadas'),
    ];
    return parts.length ? parts.join(', ').replace(/, ([^,]*)$/, ' y $1') + '.' : 'Ha cambiado el nivel.';
  });
  protected readonly more = computed(() => {
    const found = this.update()!;
    const { added, changed, removed } = found.counts;
    return added + changed + removed - found.added.length - found.changed.length - found.removed.length;
  });

  ngOnInit() {
    void this.run(async () => this.update.set((await this.market.update(this.book().id)).update));
  }

  private async run(work: () => Promise<unknown>, waiting = '') {
    this.busy.set(true);
    this.waiting.set(waiting);
    this.error.set('');
    try {
      await work();
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
      this.waiting.set('');
    }
  }

  protected answer(accept: boolean) {
    const { version } = this.update()!;
    void this.run(async () => {
      try {
        await this.market.answerUpdate(this.book().id, version, accept);
      } catch (error) {
        // The author changed it again meanwhile: show what there is now.
        this.update.set((await this.market.update(this.book().id)).update);
        throw error;
      }
      if (accept) this.update.set(null);
      this.answered.emit();
    }, accept ? 'Actualizando tus frases…' : '');
  }
}
