import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Session, errorMessage } from '../api';
import { GROUP_KINDS, GROUP_PICTURES, GroupSummary, Groups, Invitation, kindOf, peopleCount, pictureOf } from '../groups';
import { Icon, ICONS } from '../icon';
import { NickNeeded } from '../nick-needed';

/** The person's groups, the invitations waiting for an answer and the way to create one. */
@Component({
  imports: [Icon, NickNeeded, RouterLink],
  template: `
    <div class="page">
      <section class="panel stack">
        <div class="row between head">
          <h1>Grupos</h1>
          <button type="button" class="primary" (click)="openNew()">Crear grupo</button>
        </div>
        <p class="hint">Comparte lo que estudias y aprende con otras personas.</p>
        <p role="alert" class="error">{{ error() }}</p>

        @if (invites(); as waiting) {
          @if (waiting.length === 1) {
            @let one = waiting[0]!;
            <div class="invite">
              <div class="grow">
                <strong>{{ one.from }} te invita a «{{ one.name }}»</strong>
                <div class="hint">Grupo {{ kind(one.kind).name.toLowerCase() }} · {{ people(one.people) }}</div>
                @if (kind(one.kind).warning) { <div class="warn">{{ kind(one.kind).warning }}</div> }
              </div>
              <div class="row">
                <button type="button" [disabled]="busy()" (click)="answer(one, false)">Rechazar</button>
                <button type="button" class="primary" [disabled]="busy()" (click)="answer(one, true)">Unirme</button>
              </div>
              @if (!nick()) { <app-nick-needed /> }
            </div>
          } @else if (waiting.length) {
            <div class="invite">
              <div class="grow">
                <strong>Tienes {{ waiting.length }} invitaciones</strong>
                <div class="hint">{{ who() }}</div>
              </div>
              <div class="row"><button type="button" class="primary" (click)="invitesDialog.showModal()">Ver</button></div>
            </div>
          }
        }

        @if (groups(); as all) {
          @if (!all.length) {
            <p class="hint">Todavía no estás en ningún grupo. Crea uno e invita a quien quieras, o espera a que te inviten.</p>
          }
          <ul class="cards group-cards">
            @for (group of all; track group.id) {
              <li>
                <a [routerLink]="['/grupos', group.id]">
                  <img [src]="picture(group.picture)" alt="" width="340" height="221" />
                  <span class="card-text">
                    <span class="kind" [class]="group.kind"><app-icon [path]="kind(group.kind).icon" />{{ kind(group.kind).name }}</span>
                    <strong>{{ group.name }}</strong>
                    <span class="hint">{{ session.languageName(group.language) }} · {{ people(group.people) }}</span>
                    <small>{{ group.items === 1 ? '1 cosa compartida' : group.items + ' cosas compartidas' }}</small>
                  </span>
                </a>
              </li>
            }
          </ul>
        }
      </section>

      <dialog #invitesDialog class="sheet invites" closedby="any" aria-labelledby="invites-title">
        <div class="row between sheet-top">
          <h2 id="invites-title">Invitaciones</h2>
          <button type="button" class="round" aria-label="Cerrar" (click)="invitesDialog.close()"><app-icon [path]="icons.cross" /></button>
        </div>
        <p class="hint">Solo entras en un grupo si aceptas.</p>
        @if (!nick()) { <app-nick-needed /> }
        <p role="alert" class="error">{{ error() }}</p>
        <ul>
          @for (one of invites(); track one.id) {
            <li>
              <div>
                <span class="kind" [class]="one.kind"><app-icon [path]="kind(one.kind).icon" />{{ kind(one.kind).name }}</span>
                <strong>{{ one.name }}</strong>
                <div class="hint">Invita {{ one.from }} · {{ people(one.people) }}</div>
                @if (kind(one.kind).warning) { <div class="warn">{{ kind(one.kind).warning }}</div> }
              </div>
              <div class="row">
                <button type="button" [disabled]="busy()" (click)="answer(one, false)">Rechazar</button>
                <button type="button" class="primary" [disabled]="busy()" (click)="answer(one, true)">Unirme</button>
              </div>
            </li>
          }
        </ul>
      </dialog>

      <dialog #newDialog class="sheet new-group" closedby="any" aria-labelledby="new-title">
        <div class="row between sheet-top">
          <h2 id="new-title">{{ step() === 'kind' ? '¿Qué grupo quieres crear?' : 'Grupo normal' }}</h2>
          <button type="button" class="round" aria-label="Cerrar" (click)="newDialog.close()"><app-icon [path]="icons.cross" /></button>
        </div>
        @if (step() === 'kind') {
          <p class="hint">Nadie entra en un grupo sin aceptar antes la invitación.</p>
          <div class="plans">
            @for (plan of kinds; track plan.id) {
              <section class="plan">
                <img [src]="picture(plan.picture)" alt="" width="340" height="221" />
                <div class="plan-name">
                  <h3><app-icon [path]="plan.icon" />{{ plan.name }}</h3>
                  <p class="hint">{{ plan.what }}</p>
                </div>
                <ul>
                  @for (line of plan.does; track line) { <li><app-icon [path]="icons.grade" /><span>{{ line }}</span></li> }
                </ul>
                @if (plan.ready) { <button type="button" class="primary" (click)="step.set('details')">Elegir {{ plan.name }}</button> }
                @else { <button type="button" disabled [attr.aria-label]="plan.name + ': próximamente'">Próximamente</button> }
              </section>
            }
          </div>
        } @else {
          <form class="stack" (submit)="create($event)">
            <label class="field">
              <span>Nombre del grupo</span>
              <input name="name" maxlength="80" required data-ask="Ponle un nombre al grupo." />
            </label>
            <label class="field">
              <span>Idioma que se aprende</span>
              <select name="language">
                @for (language of session.targets(); track language.code) {
                  <option [value]="language.code" [selected]="language.code === session.profile()?.defaultLanguage">{{ language.name }}</option>
                }
              </select>
            </label>
            <fieldset class="pictures">
              <legend>Dibujo</legend>
              @for (one of pictures; track one.id) {
                <label>
                  <input type="radio" name="picture" [value]="one.id" [checked]="$first" />
                  <img [src]="picture(one.id)" alt="" width="170" height="110" />
                  <span>{{ one.name }}</span>
                </label>
              }
            </fieldset>
            @if (!nick()) { <app-nick-needed /> }
            <p role="alert" class="error">{{ error() }}</p>
            <div class="row end">
              <button type="button" (click)="step.set('kind')">Atrás</button>
              <button class="primary" [disabled]="busy() || !nick()">Crear grupo</button>
            </div>
          </form>
        }
      </dialog>
    </div>
  `,
})
export class GroupsPage {
  protected readonly session = inject(Session);
  private readonly api = inject(Groups);
  private readonly router = inject(Router);
  private readonly newDialog = viewChild.required<ElementRef<HTMLDialogElement>>('newDialog');
  private readonly invitesDialog = viewChild.required<ElementRef<HTMLDialogElement>>('invitesDialog');
  protected readonly icons = ICONS;
  protected readonly kinds = GROUP_KINDS;
  protected readonly pictures = GROUP_PICTURES;
  protected readonly kind = kindOf;
  protected readonly people = peopleCount;
  protected readonly picture = pictureOf;
  protected readonly groups = signal<GroupSummary[] | null>(null);
  protected readonly invites = signal<Invitation[]>([]);
  protected readonly step = signal<'kind' | 'details'>('kind');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly nick = computed(() => !!this.session.profile()?.publicName);
  protected readonly who = computed(() => {
    const names = [...new Set(this.invites().map((one) => one.from))];
    const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names.at(-1)}` : names[0];
    return names.length > 1 ? `${list} te invitan a sus grupos` : `${list} te invita a sus grupos`;
  });

  constructor() {
    this.session.course.set(null);
    void this.load();
  }

  private async load() {
    try {
      const { groups, invites } = await this.api.list();
      this.groups.set(groups);
      this.invites.set(invites);
      if (!invites.length) this.invitesDialog().nativeElement.close();
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  protected openNew() {
    this.step.set('kind');
    this.error.set('');
    this.newDialog().nativeElement.showModal();
  }

  protected async answer({ id }: Invitation, accept: boolean) {
    await this.run(async () => {
      await (accept ? this.api.accept(id) : this.api.decline(id));
      await this.load();
    });
  }

  protected async create(event: Event) {
    event.preventDefault();
    const data = new FormData(event.target as HTMLFormElement);
    await this.run(async () => {
      const { id } = await this.api.create({
        name: String(data.get('name')), language: String(data.get('language')), picture: String(data.get('picture')),
      });
      await this.router.navigate(['/grupos', id]);
    });
  }

  private async run(work: () => Promise<void>) {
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
