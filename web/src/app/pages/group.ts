import { Component, ElementRef, OnInit, inject, input, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Level, Session, errorMessage } from '../api';
import { levelName } from '../book-name';
import { about, bookTime } from '../estimate';
import { Group, Groups, SharedItem, Shareable, kindOf, peopleCount, pictureOf } from '../groups';
import { GroupProgressView } from '../group-progress';
import { Icon, ICONS } from '../icon';
import { LibraryAsk } from '../library-ask';
import { TodayPlan } from '../today-plan';

/** What is shared in a group and who is in it. */
@Component({
  imports: [GroupProgressView, Icon, LibraryAsk, RouterLink, TodayPlan],
  template: `
    <div class="page">
      <a class="button go-back" routerLink="/grupos">Volver a grupos</a>
      <p role="alert" class="error">{{ error() }}</p>
      @if (group(); as current) {
        <section class="panel stack">
          <header class="group-head">
            <img [src]="picture(current.kind)" alt="" width="340" height="221" />
            <div>
              <span class="kind" [class]="current.kind"><app-icon [path]="kind(current.kind).icon" />{{ kind(current.kind).name }}</span>
              <h1>{{ current.name }}</h1>
              <p class="hint">{{ session.languageName(current.language) }} · {{ people(current.people.length) }}</p>
            </div>
          </header>

          @if (news()?.changes) {
            <p class="callout">{{ news()!.ids.size ? 'Hay novedades desde tu última visita: están marcadas como «Nuevo».' : 'Desde tu última visita ha salido algo o alguien del grupo.' }}</p>
          }

          <app-today-plan [group]="current.id" />

          <section class="stack" aria-labelledby="shared-title">
            <div class="row between">
              <h2 id="shared-title">Compartido</h2>
              <div class="row">
                @if (current.mine && current.items.length) { <a class="button" [routerLink]="['/grupos', current.id, 'guia']">Guía de estudio</a> }
                <button type="button" class="primary" (click)="openShare()">Compartir algo</button>
              </div>
            </div>
            @if (!current.items.length) { <p class="hint">Todavía no hay nada. Comparte una lista de frases, una situación o una actividad.</p> }
            <ul class="books">
              @for (item of current.items; track item.id) {
                <li [class.takeable]="item.removable">
                  <a class="progress-card" [routerLink]="link(item)" [queryParams]="item.bookId ? { idioma: current.language } : {}">
                    <span class="badges"><span class="badge">{{ typeName(item) }}</span> <span class="badge">{{ level(item.level) }}</span>
                      @if (news()?.ids?.has('item ' + item.id)) { <span class="badge warn">Nuevo</span> }</span>
                    <strong class="book-title">{{ title(item) }}</strong>
                    <span>{{ size(item) }} · {{ session.languageName(item.language) }}</span>
                    <span class="hint">{{ item.mine ? 'Lo compartes tú' : 'De ' + item.by }}</span>
                  </a>
                  @if (item.removable) {
                    <button type="button" class="take-out" [attr.aria-label]="'Quitar del grupo ' + title(item)" (click)="unshare(item)"><app-icon [path]="icons.trash" /></button>
                  }
                </li>
              }
            </ul>
          </section>

          @if (current.kind !== 'normal') { <app-group-progress [group]="current" /> }

          <section class="stack" aria-labelledby="people-title">
            <h2 id="people-title">Personas</h2>
            <ul class="group-people">
              @for (person of current.people; track person.id) {
                <li>
                  <span><strong>{{ person.name }}</strong>@if (person.me) { (tú) }
                    @if (person.owner) { <span class="badge">creó el grupo</span> }
                    @if (news()?.ids?.has(person.id)) { <span class="badge warn">Nuevo</span> }</span>
                  @if (current.mine && !person.me) { <button type="button" [attr.aria-label]="'Quitar a ' + person.name" (click)="expel(person)">Quitar</button> }
                </li>
              }
              @for (email of current.invited; track email) {
                <li>
                  <span>{{ email }} <span class="badge warn">sin contestar</span></span>
                  <button type="button" [attr.aria-label]="'Anular la invitación a ' + email" (click)="uninvite(email)">Anular</button>
                </li>
              }
            </ul>
            @if (current.mine) {
              <form class="row invite-form" (submit)="invite($event)">
                <label class="field">
                  <span>Invitar por correo</span>
                  <input type="email" name="email" maxlength="254" required autocomplete="off" />
                </label>
                <button class="primary" [disabled]="busy()">Invitar</button>
              </form>
              <p role="status" class="hint">{{ notice() }}</p>
              <p role="alert" class="error">{{ inviteError() }}</p>
            }
          </section>

          <footer class="row">
            @if (current.mine) { <button type="button" class="danger" (click)="removeGroup()"><app-icon [path]="icons.trash" />Borrar grupo</button> }
            @else { <button type="button" class="danger" (click)="leave()">Salir del grupo</button> }
          </footer>
        </section>

        <dialog #shareDialog class="sheet" closedby="any" aria-labelledby="share-title">
          <div class="row between sheet-top">
            <h2 id="share-title">Compartir algo</h2>
            <button type="button" class="round" aria-label="Cerrar" (click)="shareDialog.close()"><app-icon [path]="icons.cross" /></button>
          </div>
          <p class="hint">Quienes estén en «{{ current.name }}» podrán usarlo mientras siga en el grupo. No pongas datos personales.</p>
          <p role="alert" class="error">{{ shareError() }}</p>
          @if (available(); as all) {
            @if (!all.length) { <p class="hint">No te queda nada por compartir. Aquí salen tus listas listas para practicar, tus situaciones y tus actividades que estén en {{ session.languageName(current.language).toLowerCase() }}.</p> }
            <ul class="share-list">
              @for (one of all; track one.bookId ?? one.activityId) {
                <li>
                  <div>
                    <strong>{{ title(one) }}</strong>
                    <div class="hint">{{ typeName(one) }} · {{ level(one.level) }} · {{ session.languageName(one.language) }} · {{ size(one) }}</div>
                  </div>
                  <button type="button" [disabled]="busy()" [attr.aria-label]="'Compartir ' + title(one)" (click)="share(one)">Compartir</button>
                </li>
              }
            </ul>
          }
        </dialog>
      }
      <app-library-ask />
    </div>
  `,
})
export class GroupPage implements OnInit {
  protected readonly session = inject(Session);
  private readonly api = inject(Groups);
  private readonly router = inject(Router);
  private readonly ask = viewChild.required(LibraryAsk);
  private readonly shareDialog = viewChild<ElementRef<HTMLDialogElement>>('shareDialog');
  readonly id = input.required<string>();
  protected readonly icons = ICONS;
  protected readonly kind = kindOf;
  protected readonly people = peopleCount;
  protected readonly picture = pictureOf;
  protected readonly group = signal<Group | null>(null);
  protected readonly available = signal<Shareable[] | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly shareError = signal('');
  protected readonly inviteError = signal('');
  protected readonly notice = signal('');
  /** What has been new since coming in; it stays marked while the page is open. */
  protected readonly news = signal<{ changes: boolean; ids: Set<string> } | null>(null);

  ngOnInit() {
    this.session.course.set(null);
    void this.load();
  }

  private async load() {
    try {
      const group = await this.api.get(this.id());
      this.group.set(group);
      // Added to what was already marked: something can arrive while the page is open.
      const before = this.news();
      this.news.set({
        changes: group.changes || !!before?.changes,
        ids: new Set([
          ...(before?.ids ?? []),
          ...group.items.filter((item) => item.isNew).map((item) => `item ${item.id}`),
          ...group.people.filter((person) => person.isNew).map((person) => person.id),
        ]),
      });
      // Not being able to note it only means being warned again.
      if (group.changes) await this.api.seen(group.id, group.changedAt).catch(() => {});
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  protected title(one: Shareable) {
    return one.title || `Libro ${one.number}`;
  }

  protected typeName(one: Shareable) {
    return one.activityId ? 'Actividad' : one.situation ? 'Situación' : 'Frases';
  }

  protected level(level: string) {
    return levelName(level as Level);
  }

  protected size(one: Shareable) {
    const size = one.activityId
      ? one.exercises === 1 ? '1 ejercicio' : `${one.exercises} ejercicios`
      : one.phrases === 1 ? '1 frase' : `${one.phrases} frases`;
    return [size, about(one.seconds ?? bookTime({ spoken: one.spoken ?? 0, phraseCount: one.phrases ?? 0, baseLanguage: one.language, languages: {} }, one.language, this.session.pauses()))].filter(Boolean).join(' · ');
  }

  protected link(item: SharedItem) {
    return item.bookId ? ['/libros', item.bookId, 'elegir'] : ['/actividades', item.activityId];
  }

  protected async openShare() {
    this.shareError.set('');
    this.available.set(null);
    this.shareDialog()!.nativeElement.showModal();
    try {
      this.available.set(await this.api.available(this.id()));
    } catch (error) {
      this.shareError.set(errorMessage(error));
    }
  }

  protected async share(one: Shareable) {
    this.busy.set(true);
    this.shareError.set('');
    try {
      await this.api.share(this.id(), one);
      this.shareDialog()!.nativeElement.close();
      await this.load();
    } catch (error) {
      this.shareError.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async invite(event: Event) {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    const email = String(new FormData(form).get('email'));
    this.busy.set(true);
    this.notice.set('');
    this.inviteError.set('');
    try {
      await this.api.invite(this.id(), email);
      form.reset();
      this.notice.set('Invitación guardada. La verá al entrar en «Grupos» con ese correo.');
      await this.load();
    } catch (error) {
      this.inviteError.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }

  protected async uninvite(email: string) {
    try {
      await this.api.uninvite(this.id(), email);
      this.notice.set('');
      await this.load();
    } catch (error) {
      this.inviteError.set(errorMessage(error));
    }
  }

  protected unshare(item: SharedItem) {
    this.ask().ask({
      title: `¿Quitar «${this.title(item)}» del grupo?`, text: 'Las demás personas dejarán de verlo. No se borra: quien lo compartió lo conserva.',
      yes: 'Quitar', no: 'Cancelar', danger: true,
      go: async () => { await this.api.unshare(this.id(), item.id); await this.load(); },
    });
  }

  protected expel(person: { id: string; name: string }) {
    this.ask().ask({
      title: `¿Quitar a ${person.name} del grupo?`, text: 'Dejará de ver lo compartido, y lo que puso saldrá del grupo.',
      yes: 'Quitar', no: 'Cancelar', danger: true,
      go: async () => { await this.api.removePerson(this.id(), person.id); await this.load(); },
    });
  }

  protected leave() {
    const me = this.group()!.people.find((person) => person.me)!;
    this.ask().ask({
      title: '¿Salir del grupo?', text: 'Dejarás de ver lo compartido, y lo que tú pusiste saldrá del grupo. Para volver necesitas otra invitación.',
      yes: 'Salir', no: 'Cancelar', danger: true,
      go: async () => { await this.api.removePerson(this.id(), me.id); await this.router.navigate(['/grupos']); },
    });
  }

  protected removeGroup() {
    this.ask().ask({
      title: `¿Borrar el grupo «${this.group()!.name}»?`, text: 'Nadie verá ya lo compartido en él. Cada persona conserva lo suyo. No se puede deshacer.',
      yes: 'Borrar', no: 'Cancelar', danger: true,
      go: async () => { await this.api.remove(this.id()); await this.router.navigate(['/grupos']); },
    });
  }
}
