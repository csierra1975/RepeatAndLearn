import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session, errorMessage, localDay } from '../api';
import { bookName } from '../book-name';
import { STUDY_NAMES } from '../study-kind';
import {
  Period, StudyData, StudyEntry, axisTop, daysOf, duration, level, minutes, rangeOf, shares, shift, streaks, weekday,
} from '../study-period';
import { StudyTime } from '../study-time';

const date = (day: string, options: Intl.DateTimeFormatOptions) => new Date(day).toLocaleDateString('es-ES', { ...options, timeZone: 'UTC' });
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const nameOf = (entry: StudyEntry) =>
  entry.title !== null || entry.number !== null ? bookName({ title: entry.title ?? '', number: entry.number ?? 0 }) : '';
const CHART = { left: 34, top: 18, height: 150, bottom: 22 };

/** A calendar of what has been studied: which days, what, and for how long. */
@Component({
  imports: [RouterLink],
  templateUrl: './my-progress.html',
  styleUrl: './my-progress.css',
})
export class MyProgressPage {
  protected readonly session = inject(Session);
  private readonly time = inject(StudyTime);
  protected readonly today = localDay();
  protected readonly periods: { id: Period; name: string }[] = [
    { id: 'semana', name: 'Semana' },
    { id: 'mes', name: 'Mes' },
    { id: 'ano', name: 'Año' },
  ];
  protected readonly period = signal<Period>('mes');
  /** Any day of the period on screen. */
  private readonly anchor = signal(this.today);
  protected readonly lang = signal('');
  protected readonly data = signal<StudyData | null>(null);
  protected readonly error = signal('');
  private readonly chosen = signal('');
  private asked = 0;

  protected readonly range = computed(() => rangeOf(this.period(), this.anchor()));
  protected readonly duration = duration;
  protected readonly isLast = computed(() => this.range().to >= this.today);
  protected readonly title = computed(() => {
    const { from, to } = this.range();
    if (this.period() === 'ano') return from.slice(0, 4);
    if (this.period() === 'mes') return capital(date(from, { month: 'long', year: 'numeric' }));
    return `${date(from, { day: 'numeric', month: 'short' })} – ${date(to, { day: 'numeric', month: 'short', year: 'numeric' })}`;
  });

  /** Seconds of each day with something studied. */
  private readonly seconds = computed(() => new Map(this.data()?.days.map(({ day, seconds }) => [day, seconds])));
  private readonly inRange = computed(() => daysOf(this.range()).filter((day) => this.seconds().has(day)));

  protected readonly tiles = computed(() => {
    const days = this.inRange();
    const total = days.reduce((all, day) => all + this.seconds().get(day)!, 0);
    const timed = days.filter((day) => this.seconds().get(day));
    const { from, to } = this.range();
    // Days that have gone by, today included.
    const gone = daysOf({ from, to: to < this.today ? to : this.today }).length;
    const { now, best } = streaks([...this.seconds().keys()], this.today);
    const these = { semana: 'esta semana', mes: 'este mes', ano: 'este año' }[this.period()];
    return [
      { value: duration(total), text: `estudiando ${this.isLast() ? these : 'en ese tiempo'}` },
      { value: `${days.length} de ${gone}`, text: 'días has estudiado' },
      { value: now === 1 ? '1 día' : `${now} días`, text: `seguidos · tu récord ${best === 1 ? 'es 1' : `son ${best}`}` },
      { value: duration(timed.length ? total / timed.length : 0), text: 'de media cada día que estudias' },
    ];
  });

  private cell(day: string) {
    const seconds = this.seconds().get(day);
    const what = seconds === undefined ? 'sin estudiar' : seconds ? `${minutes(seconds)} minutos` : 'estudiado';
    return {
      day,
      number: Number(day.slice(8)),
      level: level(seconds),
      text: seconds === undefined ? '' : seconds ? `${minutes(seconds)} min` : '✓',
      label: `${date(day, { day: 'numeric', month: 'long' })}: ${what}`,
      future: day > this.today,
    };
  }

  protected readonly calendar = computed(() => ({
    blanks: Array.from({ length: weekday(this.range().from) }),
    cells: daysOf(this.range()).map((day) => this.cell(day)),
  }));

  protected readonly months = computed(() => {
    const year = this.range().from.slice(0, 4);
    return Array.from({ length: 12 }, (_, index) => {
      const first = `${year}-${String(index + 1).padStart(2, '0')}-01`;
      const days = daysOf(rangeOf('mes', first)).filter((day) => this.seconds().has(day));
      const total = days.reduce((all, day) => all + this.seconds().get(day)!, 0);
      return {
        first,
        name: capital(date(first, { month: 'short' })),
        total,
        days: days.length,
        // A month is compared by its time a day.
        level: days.length ? level(total / 30) : 0,
        future: first > this.today,
      };
    });
  });

  /** The day told in detail: the one touched, or else the last one studied. */
  protected readonly day = computed(() => {
    const { from, to } = this.range();
    const touched = this.chosen();
    return touched >= from && touched <= to ? touched : (this.inRange().at(-1) ?? '');
  });

  protected readonly detail = computed(() => {
    const day = this.day();
    const data = this.data();
    if (!day || !data) return null;
    const seconds = this.seconds().get(day);
    const rows = data.entries
      .filter((entry) => entry.day === day)
      .map((entry) => {
        const name = nameOf(entry);
        const tries = entry.kind === 'hablar' ? data.attempts.find((one) => one.day === day && one.item === entry.item) : undefined;
        const marks = tries ? ` · ${tries.attempts === 1 ? '1 intento' : `${tries.attempts} intentos`} · nota ${tries.score}` : '';
        return {
          key: `${entry.kind} ${entry.item}`,
          title: name || STUDY_NAMES[entry.kind],
          text: (name ? STUDY_NAMES[entry.kind] : '') + marks,
          time: duration(entry.seconds),
        };
      });
    const count = data.practised.find((one) => one.day === day)?.count;
    const summary = [
      seconds ? `${duration(seconds)} de estudio` : seconds === 0 ? 'Estudiaste, pero entonces aún no se medía el tiempo' : 'No estudiaste',
      count ? (count === 1 ? '1 frase o palabra' : `${count} frases y palabras`) : '',
    ].filter(Boolean);
    return { title: capital(date(day, { weekday: 'long', day: 'numeric', month: 'long' })), summary: summary.join(' · '), rows };
  });

  protected readonly chart = computed(() => {
    const year = this.period() === 'ano';
    const bars = year
      ? this.months().map((month) => ({ key: month.first, label: month.name.charAt(0), value: minutes(month.total), name: month.name }))
      : daysOf(this.range()).map((day) => ({
          key: day,
          label: this.period() === 'semana' ? 'LMXJVSD'[weekday(day)]! : Number(day.slice(8)) % 7 === 1 ? String(Number(day.slice(8))) : '',
          value: minutes(this.seconds().get(day) ?? 0),
          name: date(day, { day: 'numeric', month: 'long' }),
        }));
    const most = Math.max(0, ...bars.map((bar) => bar.value));
    // A year is counted in hours.
    const unit = year && most >= 120 ? 60 : 1;
    const top = axisTop(Math.ceil(most / unit));
    // Drawn about as wide as it is shown, so its numbers keep their size.
    const width = matchMedia('(min-width: 800px)').matches ? 1000 : 320;
    const step = (width - CHART.left) / bars.length;
    const thick = Math.min(24, Math.max(2, step - 2));
    const base = CHART.top + CHART.height;
    const radius = Math.min(4, thick / 2);
    return {
      title: unit === 60 ? 'Horas cada mes' : year ? 'Minutos cada mes' : 'Minutos cada día',
      viewBox: `0 0 ${width} ${base + CHART.bottom}`,
      width,
      base,
      lines: [0, 1, 2, 3].map((n) => ({ y: base - (n / 3) * CHART.height, value: (top * n) / 3 })),
      bars: bars.map((bar, index) => {
        const x = CHART.left + index * step + (step - thick) / 2;
        const height = (bar.value / unit / top) * CHART.height;
        const r = Math.min(radius, height);
        return {
          key: bar.key,
          label: bar.label,
          middle: x + thick / 2,
          title: `${bar.name}: ${duration(bar.value * 60)}`,
          path: bar.value
            ? `M${x} ${base}v${r - height}q0 ${-r} ${r} ${-r}h${thick - 2 * r}q${r} 0 ${r} ${r}V${base}z`
            : '',
        };
      }),
    };
  });

  protected readonly byKind = computed(() =>
    shares((this.data()?.entries ?? []).map((entry) => ({ name: STUDY_NAMES[entry.kind], seconds: entry.seconds }))),
  );
  protected readonly byItem = computed(() =>
    shares((this.data()?.entries ?? []).filter((entry) => nameOf(entry)).map((entry) => ({ name: nameOf(entry), seconds: entry.seconds })), 5),
  );
  protected readonly shareParts = computed(() => [
    { title: 'A qué le dedicas más tiempo', rows: this.byKind() },
    { title: 'Listas y actividades en las que más estás', rows: this.byItem() },
  ]);

  constructor() {
    void this.load();
  }

  private async load() {
    const asked = ++this.asked;
    this.error.set('');
    try {
      const { from, to } = this.range();
      const data = await this.time.read(from, to, this.lang() || undefined);
      // An answer that arrives after a newer question is not shown.
      if (asked === this.asked) this.data.set(data);
    } catch (error) {
      if (asked === this.asked) this.error.set(errorMessage(error));
    }
  }

  protected setPeriod(period: Period) {
    this.period.set(period);
    void this.load();
  }

  protected move(step: 1 | -1) {
    const next = shift(this.period(), this.anchor(), step);
    this.anchor.set(next > this.today ? this.today : next);
    void this.load();
  }

  protected openMonth(first: string) {
    this.anchor.set(first);
    this.setPeriod('mes');
  }

  protected setLang(event: Event) {
    this.lang.set((event.target as HTMLSelectElement).value);
    void this.load();
  }

  protected choose(day: string) {
    this.chosen.set(day);
  }
}
