import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from './api';
import { ICONS, Icon } from './icon';

export interface Assistant {
  id: string;
  name: string;
  /** Whether it can create things, besides reading. */
  create: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}
/** What an assistant asks for, before the person accepts it. */
export interface AssistantRequest {
  name: string;
  /** Where the person is sent back to. */
  host: string;
  /** It is a program on the person's own computer. */
  local: boolean;
  create: boolean;
}

@Injectable({ providedIn: 'root' })
export class Assistants {
  private readonly http = inject(HttpClient);

  list = () => firstValueFrom(this.http.get<{ allowed: boolean; address: string; assistants: Assistant[] }>('/api/assistants'));
  disconnect = (id: string) => firstValueFrom(this.http.delete(`/api/assistants/${id}`));
  request = (asked: Record<string, string>) => firstValueFrom(this.http.get<AssistantRequest>('/api/assistants/request', { params: asked }));
  /** Says yes or no, and gives the address to go back to. */
  answer = async (asked: Record<string, string>, allow: boolean, create: boolean) =>
    (await firstValueFrom(this.http.post<{ to: string }>('/api/assistants/request', { ...asked, allow, create }))).to;
}

/** The part of «Mi cuenta» with the AI assistants of the person. Not shown while they are turned off. */
@Component({
  selector: 'app-connected-assistants',
  imports: [DatePipe, Icon],
  template: `
    @if (state(); as current) {
      @if (current.allowed || current.assistants.length) {
        <section class="panel stack" aria-labelledby="assistants-title">
          <h2 id="assistants-title">Asistentes de IA</h2>
          @if (current.allowed) {
            <p>Conecta tu asistente, como Claude, y pídele que te prepare una lista de frases o que mire qué te cuesta más. Añade en él un conector con esta dirección:</p>
            <div class="row">
              <code class="address">{{ current.address }}</code>
              <button type="button" class="option" (click)="copy(current.address)"><app-icon [path]="icons.copy" />Copiar</button>
            </div>
            <p role="status" class="hint">{{ copied() ? 'Copiada.' : '' }}</p>
          } @else {
            <p class="hint">Ahora mismo los asistentes no están permitidos, así que los que tienes no funcionan.</p>
          }
          @if (current.assistants.length) {
            <ul class="connected">
              @for (assistant of current.assistants; track assistant.id) {
                <li class="row between">
                  <div>
                    <strong>{{ assistant.name }}</strong>
                    <p class="hint">
                      {{ assistant.create ? 'Lee y crea' : 'Solo lee' }} ·
                      {{ assistant.lastUsedAt ? 'Usado el ' + (assistant.lastUsedAt | date: 'd/M/yyyy, H:mm') : 'Sin usar todavía' }}
                    </p>
                  </div>
                  <button type="button" [attr.aria-label]="'Desconectar ' + assistant.name" [disabled]="busy()" (click)="disconnect(assistant)">Desconectar</button>
                </li>
              }
            </ul>
            <p class="hint">Si cambias la contraseña, se desconectan todos.</p>
          }
          <p role="alert" class="error">{{ error() }}</p>
        </section>
      }
    }
  `,
  styles: `
    .address { overflow-wrap: anywhere; user-select: all; padding: 8px 12px; border-radius: 10px; background: var(--bg); }
    .connected { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 14px; }
    .connected strong { overflow-wrap: anywhere; }
    .connected p { margin: 0; }
    :host:empty { display: none; }
  `,
})
export class ConnectedAssistants {
  private readonly assistants = inject(Assistants);
  protected readonly icons = ICONS;
  protected readonly state = signal<Awaited<ReturnType<Assistants['list']>> | null>(null);
  protected readonly copied = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  constructor() {
    // Without it the rest of the page works just the same.
    this.assistants.list().then((state) => this.state.set(state), () => {});
  }

  protected async copy(address: string) {
    this.error.set('');
    try {
      await navigator.clipboard.writeText(address);
      this.copied.set(true);
    } catch (error) {
      this.error.set(errorMessage(error, 'No se ha podido copiar. Selecciona la dirección y cópiala tú.'));
    }
  }

  protected async disconnect({ id }: Assistant) {
    this.busy.set(true);
    this.error.set('');
    try {
      await this.assistants.disconnect(id);
      this.state.update((state) => state && { ...state, assistants: state.assistants.filter((one) => one.id !== id) });
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.busy.set(false);
    }
  }
}
