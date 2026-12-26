import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Session, errorMessage } from '../api';
import { AssistantRequest, Assistants } from '../assistants';

const ASKED = ['client_id', 'redirect_uri', 'response_type', 'code_challenge', 'code_challenge_method', 'scope', 'state', 'resource'];

/** Where an AI assistant sends the person to accept that it uses their account. */
@Component({
  imports: [RouterLink],
  template: `
    <div class="page narrow">
      <span class="brand">RepeatAndLearn</span>
      <h1>Conectar un asistente</h1>
      @if (request(); as asked) {
        <p><strong class="name">{{ asked.name }}</strong> quiere usar tu cuenta <strong class="name">{{ session.profile()?.email }}</strong>.</p>
        <p class="callout"><span>
          @if (asked.local) { Es un programa de este mismo dispositivo. } @else { Volverás a <strong class="name">{{ asked.host }}</strong>. }
          Sigue solo si acabas de pedirlo tú desde tu asistente.
        </span></p>
        <form class="stack" (submit)="$event.preventDefault(); answer(true, create.checked)">
          <h2>Podrá</h2>
          <label class="tick">
            <input type="checkbox" checked disabled />
            <span>Leer tus listas de frases, actividades, aprendizajes, progreso y cuaderno</span>
          </label>
          <label class="tick" [hidden]="!asked.create">
            <input #create type="checkbox" [checked]="asked.create" />
            <span>Crear listas de frases en borrador, actividades, aprendizajes, palabras y notas</span>
          </label>
          <h2>No podrá</h2>
          <p>Cambiar ni borrar lo que ya tienes, publicar o valorar en el market, ni ver tu correo o tu contraseña.</p>
          <p class="hint">Lo que lea llegará a la empresa del asistente. Puedes desconectarlo cuando quieras en «Mi cuenta». Más detalles en <a routerLink="/privacidad" target="_blank">privacidad</a>.</p>
          <p role="alert" class="error">{{ error() }}</p>
          <div class="row">
            <button class="primary" [disabled]="busy()">Conectar</button>
            <button type="button" [disabled]="busy()" (click)="answer(false, false)">Cancelar</button>
          </div>
        </form>
      } @else if (error()) {
        <p role="alert" class="error">{{ error() }}</p>
        <a class="button" routerLink="/">Ir al inicio</a>
      }
    </div>
  `,
  styles: `
    .name { overflow-wrap: anywhere; }
    h2 { margin: 0; }
    [hidden] { display: none; }
  `,
})
export class ConnectPage {
  protected readonly session = inject(Session);
  private readonly assistants = inject(Assistants);
  private readonly asked: Record<string, string>;
  protected readonly request = signal<AssistantRequest | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  constructor() {
    const params = inject(ActivatedRoute).snapshot.queryParamMap;
    this.asked = Object.fromEntries(ASKED.flatMap((name) => (params.has(name) ? [[name, params.get(name)!]] : [])));
    if (!this.asked['client_id'] || !this.asked['redirect_uri']) {
      this.error.set('Este enlace no es válido. Vuelve a empezar la conexión desde tu asistente.');
      return;
    }
    this.assistants.request(this.asked).then(
      (request) => this.request.set(request),
      (error) => this.error.set(errorMessage(error)),
    );
  }

  protected async answer(allow: boolean, create: boolean) {
    this.busy.set(true);
    this.error.set('');
    try {
      // The server has checked that the address belongs to the assistant.
      location.assign(await this.assistants.answer(this.asked, allow, create));
    } catch (error) {
      this.error.set(errorMessage(error));
      this.busy.set(false);
    }
  }
}
