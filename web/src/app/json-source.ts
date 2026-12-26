import { Component, input, output, signal } from '@angular/core';
import { errorMessage } from './api';
import { ICONS, Icon } from './icon';

const MAX_BYTES = 1024 * 1024;

const PROMPT = `Prepara una actividad para practicar idiomas y dámela solo como JSON, sin nada más alrededor.
Cambia lo que va entre corchetes: tema [viajar], nivel [B1], idioma que se aprende [en], número de ejercicios [10].

Una actividad es un conjunto de ejercicios que se hacen en el orden de la lista «exercises». Lleva title, subtitle, description, level (A1, A2, B1, B2, C1 o C2), language (en, fr, de, nl o es) y color (verde, azul, morado, rosa, naranja o grafito).

Cada ejercicio lleva type, title, about (de qué se trata) e instruction (qué hay que hacer). Las explicaciones (about, instruction, why, hint y ask) van en español, y lo que se practica, en el idioma que se aprende. «why» explica la respuesta y es opcional.
- huecos: cada ___ del texto tiene su respuesta en «answers», en orden. Si valen varias, van en una lista. Con «bank» se elige de una lista de palabras, cada una una vez, y «extra» son las que sobran.
- elegir y comprender: «answer» tiene que ser igual que una de las «options».
- unir: «pairs» son parejas; la aplicación las mezcla. Cada una solo puede tener una respuesta posible.
- ordenar: «answer» son los trozos en orden.
- transformar: «answers» tiene que llevar la palabra de «key» y cumplir «words» (mínimo y máximo).
- corregir: «wrong» tiene que estar igual en «text».
- clasificar: «groups» tiene cada grupo con sus palabras, sin repetir ninguna.
- dictado: «text» es lo que se oye.
- hablar: en «turns» se alternan lo que dice la aplicación («app») y lo que contesta la persona («you», con «ask» en español y «must», las palabras que no pueden faltar y que están en «you»).

Este es un ejemplo con todos los tipos. Sigue el mismo formato:

`;

/** Where the JSON of an activity comes from: a file or a text that is pasted. */
@Component({
  selector: 'app-json-source',
  imports: [Icon],
  template: `
    <label class="drop" [class.over]="over()" (dragover)="$event.preventDefault(); over.set(true)" (dragleave)="over.set(false)" (drop)="drop($event)">
      <app-icon [path]="icons.file" />
      <strong>{{ fileName() || 'Elige tu fichero JSON' }}</strong>
      <span class="hint">o arrástralo aquí</span>
      <input class="unseen" type="file" accept=".json,application/json" (change)="pick($event)" />
    </label>
    <label class="field">
      <span>O pega aquí el texto</span>
      <textarea class="code" rows="10" spellcheck="false" autocapitalize="off" [value]="text()" (input)="write($any($event.target).value)"></textarea>
    </label>
    <p role="alert" class="error">{{ error() }}</p>
    <div class="row source-links">
      <a class="button option" href="/ejemplo-actividad.json" download="ejemplo-actividad.json"><app-icon [path]="icons.download" />Bajar un ejemplo</a>
      <button type="button" class="option" (click)="copy()"><app-icon [path]="icons.copy" />Copiar instrucciones para una IA</button>
    </div>
    <p role="status" class="hint">{{ copied() ? 'Copiadas. Pégalas en el asistente que uses, di el tema y el nivel, y trae aquí lo que te dé.' : '' }}</p>
  `,
  host: { class: 'stack' },
})
export class JsonSource {
  protected readonly icons = ICONS;
  readonly text = input('');
  readonly changed = output<string>();
  protected readonly fileName = signal('');
  protected readonly over = signal(false);
  protected readonly copied = signal(false);
  protected readonly error = signal('');

  protected write(text: string) {
    this.fileName.set('');
    this.error.set('');
    this.changed.emit(text);
  }

  protected pick(event: Event) {
    const field = event.target as HTMLInputElement;
    void this.read(field.files?.[0]);
    // The same file can be chosen again once it is corrected.
    field.value = '';
  }

  protected drop(event: DragEvent) {
    event.preventDefault();
    this.over.set(false);
    void this.read(event.dataTransfer?.files[0]);
  }

  private async read(file: File | undefined) {
    if (!file) return;
    this.error.set('');
    if (file.size > MAX_BYTES) return this.error.set('El fichero supera 1 MB.');
    try {
      const text = await file.text();
      this.changed.emit(text);
      this.fileName.set(file.name);
    } catch (error) {
      this.error.set(errorMessage(error, 'No se ha podido leer el fichero.'));
    }
  }

  protected async copy() {
    this.error.set('');
    try {
      const response = await fetch('/ejemplo-actividad.json');
      if (!response.ok) throw new Error(`The example answered ${response.status}`);
      await navigator.clipboard.writeText(PROMPT + (await response.text()));
      this.copied.set(true);
    } catch (error) {
      this.error.set(errorMessage(error, 'No se han podido copiar. Inténtalo otra vez.'));
    }
  }
}
