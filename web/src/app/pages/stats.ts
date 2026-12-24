import { Component, OnInit, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Book, Books, Courses, PageState, PageStats, PhraseStats, Session, Stats, Tip, errorMessage } from '../api';
import { bookName } from '../book-name';
import { ChartPoint, LineChart } from '../line-chart';
import { Progress } from '../progress';

const STATES: Record<PageState, string> = {
  superada: 'Superada',
  empezando: 'Empezando',
  bien: 'Vas bien',
  cuesta: 'Te cuesta',
};
const TIPS: Record<Tip, [string, string]> = {
  superada: ['¡Página superada!', 'Todas las frases bien y sin pausas. Vuelve a ella cuando te toque el repaso.'],
  vuelven: ['Repasa las que se te han olvidado', 'Superaste la página, pero después han vuelto a fallar algunas frases.'],
  pocos: ['Hazla un par de veces más', 'Con 2 o 3 intentos ya se verá qué frases te cuestan de verdad.'],
  palabras: ['Lo que falla son algunas palabras', 'Lo que más puntos te quita son palabras que no se oyen, no las pausas ni las ayudas.'],
  pausas: ['Lo que te resta son las pausas', 'Sabes las frases, pero necesitas parar. Prueba un ritmo más lento y no pulses pausa.'],
  ayudas: ['Miras la traducción antes de hablar', 'Intenta decirla primero, aunque salga mal.'],
};
export const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
const times = (count: number) => plural(count, 'vez', 'veces');
export const shortDay = (date: string, timeZone?: string) =>
  new Date(date).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', timeZone });

/** The small line of a row, from 0 to `max`, and where it ends. */
export function sparkLine(values: number[], max: number) {
  const x = (index: number) => (values.length < 2 ? 154 : 6 + (index * 148) / (values.length - 1));
  const y = (value: number) => 35 - (value / max) * 30;
  return {
    line: values.map((value, index) => `${index ? 'L' : 'M'}${x(index)} ${y(value)}`).join(''),
    y: y(values.at(-1)!),
  };
}

interface Advice {
  kind: string;
  title: string;
  text: string;
  words: string[];
  wordsTitle: string;
  action: string;
  /** Opens the practice on a page, with some phrases only, or mixed. */
  query: { pagina?: number; frases?: string; orden?: string };
}

/** Two levels: the book, and one page of it (?pagina=2). */
@Component({
  imports: [RouterLink, LineChart],
  templateUrl: './stats.html',
})
export class StatsPage implements OnInit {
  protected readonly session = inject(Session);
  private readonly books = inject(Books);
  readonly id = input.required<string>();
  readonly pagina = input<string>();
  /** The aprendizaje whose statistics these are. */
  readonly aprendizaje = input<string>();
  private readonly courses = inject(Courses);
  private readonly progressApi = inject(Progress);
  /** Only some books have the mode «Variaciones», and so its statistics. */
  protected readonly hasVariations = signal(false);
  protected readonly hasConversations = signal(false);
  protected readonly states = STATES;
  protected readonly times = times;
  protected readonly book = signal<Book | null>(null);
  protected readonly stats = signal<Stats | null>(null);
  protected readonly error = signal('');
  protected readonly all = signal(false);

  protected readonly heading = computed(() => (this.book() ? bookName(this.book()!) : ''));
  protected readonly pair = computed(() => {
    const me = this.session.profile()!;
    const course = this.aprendizaje() ? this.session.course() : null;
    return `${course ? `«${course.title}», ` : ''}de ${this.session.languageName(me.speakLanguage).toLowerCase()} a ${this.session.languageName(me.learnLanguage).toLowerCase()}`;
  });
  protected readonly page = computed(() => this.stats()?.pages.find(({ page }) => page === Number(this.pagina())) ?? null);
  protected readonly hard = computed(() => {
    const failures = (phrase: PhraseStats) => phrase.marks.filter((mark) => mark < 80).length;
    return (this.page()?.phrases ?? []).filter((phrase) => phrase.hard).sort((a, b) => failures(b) - failures(a));
  });
  protected readonly listed = computed(() => (this.all() ? this.page()!.phrases : this.hard()));

  protected readonly bookLine = computed<ChartPoint[]>(() =>
    this.stats()!.line.map(({ day, good }) => {
      const label = shortDay(day, 'UTC');
      return { label, value: good, detail: `${label}: ${plural(good, 'frase bien', 'frases bien')}` };
    }),
  );
  protected readonly pageLine = computed<ChartPoint[]>(() =>
    this.page()!.attempts.map(({ date, score, good, total }) => {
      const label = shortDay(date);
      return { label, value: score, detail: `${label}: ${score} puntos, ${good} de ${total} frases bien` };
    }),
  );
  protected readonly bookText = computed(() => {
    const { weekAgo, pages, pageCount } = this.stats()!;
    const before = weekAgo === null ? '' : `Hace una semana ${weekAgo === 1 ? 'era' : 'eran'} ${weekAgo}. `;
    return `${before}Has hecho ${pages.length} de ${plural(pageCount, 'página', 'páginas')}.`;
  });
  protected readonly pageText = computed(() => {
    const scores = this.page()!.attempts.map((attempt) => attempt.score);
    if (scores.length === 1) return 'Cuando la repitas, aquí verás la línea de tu progreso.';
    const best = Math.max(...scores);
    const end = best > scores.at(-1)! ? `y tu mejor nota es ${best}` : 'y esta es tu mejor nota';
    return `La has hecho ${times(scores.length)}. Empezaste con ${scores[0]} ${end}.`;
  });

  /** Pages gone through with «Solo escuchar» that have no mark yet. */
  protected readonly onlyListened = computed(() => {
    const { pages, listened } = this.stats()!;
    return listened.filter((item) => !pages.some(({ page }) => page === item.page));
  });
  protected listens(page: number) {
    return this.stats()!.listened.find((item) => item.page === page)?.times ?? 0;
  }

  protected readonly advice = computed<Advice>(() => (this.page() ? this.pageAdvice(this.page()!) : this.bookAdvice(this.stats()!)));

  /** Pages without a complete attempt, joined in ranges: "2 y 4 a 8". */
  protected readonly pending = computed(() => {
    const { pages, pageCount } = this.stats()!;
    const done = new Set(pages.map(({ page }) => page));
    const ranges: [number, number][] = [];
    for (let page = 1; page <= pageCount; page++) {
      if (done.has(page)) continue;
      const last = ranges.at(-1);
      if (last?.[1] === page - 1) last[1] = page;
      else ranges.push([page, page]);
    }
    if (!ranges.length) return '';
    const texts = ranges.map(([from, to]) => (from === to ? `${from}` : `${from} a ${to}`));
    const list = new Intl.ListFormat('es').format(texts);
    return `${pageCount - pages.length === 1 ? 'Sin completar: página' : 'Sin completar: páginas'} ${list}.`;
  });

  constructor() {
    // Going from one level to the other starts at the top, like a new page.
    effect(() => {
      this.pagina();
      untracked(() => {
        this.all.set(false);
        window.scrollTo(0, 0);
      });
    });
  }

  ngOnInit() {
    this.progressApi.conversations(this.id()).then((list) => this.hasConversations.set(list.length > 0), () => {});
    this.progressApi.variations(this.id()).then((list) => this.hasVariations.set(list.length > 0), () => {});
    const course = this.aprendizaje();
    this.courses.enter(course).then(() => Promise.all([this.books.get(this.id()), this.books.stats(this.id(), course)])).then(
      ([book, stats]) => {
        this.book.set(book);
        this.stats.set(stats);
      },
      (error) => this.error.set(errorMessage(error)),
    );
  }

  private bookAdvice({ next, pages, words }: Stats): Advice {
    const base = { kind: 'Por dónde seguir', words, wordsTitle: 'Palabras que más se te escapan en el libro' };
    if (next.kind === 'done') {
      return { ...base, title: '¡Libro superado!', text: 'Mezcla las frases para no aprendértelas en orden.', action: 'Practicar al azar', query: { orden: 'azar' } };
    }
    const query = { pagina: next.page };
    if (next.kind === 'new') {
      return { ...base, title: `Haz la página ${next.page}`, text: 'Aún no la has completado con la corrección de voz.', action: `Practicar la página ${next.page}`, query };
    }
    const page = pages.find((item) => item.page === next.page)!;
    const hard = page.phrases.filter((phrase) => phrase.hard).length;
    const reason = hard
      ? plural(hard, 'frase se te resiste', 'frases se te resisten')
      : `sacaste ${page.attempts.at(-1)!.score} puntos${page.attempts.length > 1 ? ' la última' : ''}`;
    return {
      ...base,
      title: `Repasa la página ${next.page}`,
      text: `La has hecho ${times(page.attempts.length)} y ${reason}.`,
      action: `Practicar la página ${next.page}`,
      query,
    };
  }

  private pageAdvice(page: PageStats): Advice {
    const [title, text] = TIPS[page.tip];
    const hard = this.hard();
    return {
      kind: 'Qué mejorar',
      title,
      text,
      words: page.tip === 'superada' ? [] : page.words,
      wordsTitle: 'Las que más se te escapan',
      action: !hard.length ? 'Repetir la página' : hard.length === 1 ? 'Practicar la que se resiste' : `Practicar las ${hard.length} que se resisten`,
      query: { pagina: page.page, ...(hard.length && { frases: hard.map((phrase) => phrase.id).join(',') }) },
    };
  }

  protected spark(page: PageStats) {
    return sparkLine(page.attempts.slice(-10).map((attempt) => attempt.score), 100);
  }

  protected why(phrase: PhraseStats) {
    if (!phrase.marks.length) return 'Sin practicar';
    if (!phrase.hard && phrase.marks.at(-1)! >= 80) return 'Te sale bien';
    if (!phrase.missed.length) return 'Pierde puntos por pausa o ayuda';
    return `${phrase.often ? 'No se oye' : 'No se oyó'} «${phrase.missed.join('» ni «')}»`;
  }

  protected grade(mark: number) {
    return mark >= 80 ? 'bien' : mark >= 60 ? 'casi' : 'repetir';
  }

  protected summary(phrase: PhraseStats) {
    return `Bien ${phrase.marks.filter((mark) => mark >= 80).length} de ${phrase.marks.length}`;
  }
}
