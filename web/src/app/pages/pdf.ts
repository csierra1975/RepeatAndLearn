import { track } from '../telemetry';
import { Location } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, afterNextRender, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';
import { Activities } from '../activities';
import { Books, Courses, Phrase, Session, ShownError, errorMessage } from '../api';
import { Cards } from '../cards-api';
import { Grammar } from '../grammar-api';
import { activityPages } from '../pdf/activity';
import { cardPages } from '../pdf/card';
import { grammarPages } from '../pdf/grammar';
import { chosenLanguages, exportLanguages } from '../pdf/languages';
import { phrasePages } from '../pdf/phrases';

/** Width of an A4 page on screen, in pixels, to make it fit a phone. */
const SHEET = 794;
/** The longest text whose phonetics can be asked for, and how many at a time. */
const LONGEST = 500;
const MOST = 100;

/**
 * What can be exported, as pages to look over and print or save as PDF. The address says what: `frases`,
 * `ficha`, `actividad`, `tema` (one of the grammar) or `gramatica` (a whole block of it).
 */
@Component({
  imports: [RouterLink],
  styles: `
    .pdf-bar { max-width: 794px; margin: 0 auto 16px; }
    .wrap { padding: 16px 12px 32px; }
  `,
  template: `
    <div class="wrap">
      <div class="pdf-bar stack">
        <div class="row between">
          <button type="button" (click)="location.back()">Volver</button>
          <button type="button" class="primary" [disabled]="!ready()" (click)="print()">Guardar como PDF</button>
        </div>
        @if (ready()) {
          <p class="hint">En la ventana que se abre, elige «Guardar como PDF». El estilo se cambia en <a routerLink="/cuenta">Mi cuenta</a>.</p>
        } @else if (!error()) {
          <p role="status">Preparando las páginas…</p>
        }
        <p role="alert" class="error">{{ error() }}</p>
      </div>
      <div #sheets></div>
    </div>
  `,
})
export class PdfPage {
  readonly tipo = input.required<string>();
  readonly id = input.required<string>();
  readonly aprendizaje = input<string>();
  readonly idioma = input<string>();
  /** The translations of a list of phrases, «en,fr». */
  readonly idiomas = input<string>();
  protected readonly location = inject(Location);
  private readonly session = inject(Session);
  private readonly books = inject(Books);
  private readonly courses = inject(Courses);
  private readonly cards = inject(Cards);
  private readonly grammar = inject(Grammar);
  private readonly activities = inject(Activities);
  private readonly http = inject(HttpClient);
  private readonly titles = inject(Title);
  private readonly sheets = viewChild.required<ElementRef<HTMLElement>>('sheets');
  protected readonly ready = signal(false);
  protected readonly error = signal('');

  constructor() {
    const sheet = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'pdf.css' });
    const styled = new Promise<void>((resolve, reject) => {
      sheet.onload = () => resolve();
      sheet.onerror = () => reject(new Error('pdf.css'));
    });
    document.head.append(sheet);
    const fit = () => this.sheets().nativeElement.style.setProperty('--fit', String(Math.min(1, (document.documentElement.clientWidth - 24) / SHEET)));
    addEventListener('resize', fit);
    inject(DestroyRef).onDestroy(() => {
      sheet.remove();
      removeEventListener('resize', fit);
    });
    afterNextRender(async () => {
      try {
        await styled;
        // The pages are measured, so the letters have to be there first.
        await Promise.all([
          ...['400', '600', '700', '800'].map((weight) => document.fonts.load(`${weight} 16px "Figtree Variable"`, 'aáñ')),
          document.fonts.load('400 16px "Noto Sans Variable"', 'aəˈː'),
        ]);
        const name = await this.build(this.sheets().nativeElement);
        await Promise.all([...this.sheets().nativeElement.querySelectorAll('img')].map((image) => image.decode().catch(() => {})));
        // The name the browser proposes for the file.
        this.titles.setTitle(name);
        fit();
        this.ready.set(true);
      } catch (error) {
        this.error.set(errorMessage(error, 'No se han podido preparar las páginas. Vuelve a intentarlo.'));
      }
    });
  }

  protected print() {
    track('pdf_exportado', { tipo: this.tipo(), estilo: this.session.profile()!.pdfStyle });
    print();
  }

  private async build(root: HTMLElement): Promise<string> {
    // Measured at full size.
    root.style.setProperty('--fit', '1');
    const style = this.session.profile()!.pdfStyle;
    const id = this.id();
    if (this.aprendizaje()) await this.courses.enter(this.aprendizaje());
    switch (this.tipo()) {
      case 'frases': {
        const book = await this.books.get(id);
        if (book.copied) throw new ShownError('Las frases del market no se pueden exportar: son de quien las publicó.');
        const phrases: Phrase[] = [];
        for (let page = 1, pages = 1; page <= pages; page++) {
          const got = await this.books.phrases(id, page);
          phrases.push(...got.phrases);
          pages = got.pages;
        }
        const choice = exportLanguages(book, this.session.profile()!, this.session.languages().map(({ code }) => code));
        const to = chosenLanguages(this.idiomas(), choice);
        const translations = [];
        for (const lang of to) {
          const sounds = await this.sounds(lang, phrases.map((phrase) => phrase.text[lang]).filter((text): text is string => !!text));
          translations.push({ lang, sounds });
        }
        return phrasePages(root, { book, phrases, from: choice.from, translations, style, languageName: (code) => this.session.languageName(code) });
      }
      case 'ficha': {
        const pair = this.aprendizaje() || !this.idioma() ? this.cards.practised() : this.cards.inLibrary(this.session.libraryLanguage(this.idioma()));
        const card = await this.cards.one(id, pair);
        const words = card.drawings.flatMap((drawing) => drawing.words.map((word) => word.text));
        return cardPages(root, card, pair.to, await this.sounds(pair.to, words), style);
      }
      case 'actividad': {
        const activity = await this.activities.get(id);
        if (!activity.downloadable) throw new ShownError('Las actividades que otros han publicado no se pueden exportar: son de quien las hizo.');
        return activityPages(root, activity, this.session.languageName(activity.language), style);
      }
      case 'tema': {
        const topic = await this.grammar.topic(id);
        return grammarPages(root, topic.es.title, [topic], style);
      }
      case 'gramatica': {
        const lang = this.session.grammar() ?? 'en';
        const block = (await this.grammar.guide(lang)).blocks.find((one) => one.id === id);
        if (!block) break;
        const topics = await Promise.all(block.topics.map((topic) => this.grammar.topic(topic.id)));
        return grammarPages(root, block.name, topics, style);
      }
    }
    throw new Error(`No se puede exportar: ${this.tipo()}`);
  }

  /** How each text sounds. Without it, the document is made all the same. */
  private async sounds(lang: string, texts: string[]) {
    const found = new Map<string, string>();
    const all = [...new Set(texts)].filter((text) => text.length <= LONGEST);
    try {
      for (let i = 0; i < all.length; i += MOST) {
        const some = all.slice(i, i + MOST);
        const { ipa } = await firstValueFrom(this.http.post<{ ipa: string[] }>('/api/transcriptions', { lang, texts: some }));
        some.forEach((text, j) => ipa[j] && found.set(text, ipa[j]));
      }
    } catch (error) {
      console.error(error);
    }
    return found;
  }
}
