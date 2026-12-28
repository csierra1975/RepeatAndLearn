import { Component, ElementRef, HostListener, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Courses, Session, ShownError, errorMessage, localDay } from '../api';
import {
  FIRST_MINUTE, LAST_MINUTE, STEP, STATES, Plan, PlanTask, Progress, State, View,
  clock, daysOf, defaultEnd, keyOf, lanes, minuteOf, minutesOf, missing, moved, planned, reorganized, repetitions, snap, taskId, toDate,
} from '../study-plan';
import { Groups } from '../groups';
import { PlanOf, StudyPlans } from '../study-plan-api';
import { GROUPS, Group, Item, groupItems, planItems } from '../study-items';
import { addDays, weekday } from '../study-period';

/** A bar on the screen; `id` tells apart two that are the same. */
type Bar = PlanTask & { id: number };

/** What the pointer is doing: bringing something from the list, moving a bar or stretching it. */
interface Drag {
  mode: 'new' | 'move' | 'resize';
  item: Item;
  bar?: Bar;
  x: number;
  y: number;
  /** Minutes from the top of the bar to where it was taken. */
  grab: number;
  moved: boolean;
  /** Where it would be left, when it is over the calendar. */
  day: string | null;
  minute: number;
}

const MARKS: Partial<Record<State, string>> = { 'a-tiempo': '✓ ', 'con-retraso': '✓ ', 'no-hecha': '✗ ', atrasada: '! ' };
const HOURS = (LAST_MINUTE - FIRST_MINUTE) / 60;
const DAY_NAMES = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-ES', { ...options, timeZone: 'UTC' });
const LONG = format({ weekday: 'long', day: 'numeric', month: 'long' });
const SHORT = format({ weekday: 'short', day: 'numeric', month: 'short' });
const DAY_MONTH = format({ day: 'numeric', month: 'long' });
const MONTH = format({ month: 'long', year: 'numeric' });
const MONTH_SHORT = format({ month: 'short' });
const date = (day: string) => new Date(`${day}T00:00:00Z`);
const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** The study guide of an aprendizaje or a group: what is done on each day, designed on a computer. */
@Component({
  imports: [RouterLink],
  styleUrls: ['./study-guide.css', './study-guide-calendar.css'],
  templateUrl: './study-guide.html',
})
export class StudyGuidePage implements OnInit {
  readonly id = input.required<string>();
  readonly scope = input.required<PlanOf>();
  private readonly shared = inject(Groups);
  private readonly courses = inject(Courses);
  private readonly plans = inject(StudyPlans);
  private readonly session = inject(Session);

  protected readonly groups = GROUPS;
  protected readonly views: { id: View; name: string }[] = [{ id: 'dia', name: 'Día' }, { id: 'semana', name: 'Semana' }, { id: 'mes', name: 'Mes' }, { id: 'ano', name: 'Año' }];
  protected readonly hours = Array.from({ length: HOURS + 1 }, (_, index) => ({ top: (index / HOURS) * 100, text: `${FIRST_MINUTE / 60 + index}:00` }));
  protected readonly clock = clock;
  /** How narrow and how wide, in pixels, the lists at the sides and the calendar can be made. */
  protected readonly sizes = { side: [180, 460], plan: [260, 900] } as const;

  /** The aprendizaje or the group: its title and what it has. */
  protected readonly content = signal<{ title: string; items: (pauses: number) => Item[] } | null>(null);
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly starts = signal('');
  protected readonly ends = signal('');
  protected readonly bars = signal<Bar[]>([]);
  private nextId = 0;
  /** What is kept in the server; null while there is no guide. */
  private readonly saved = signal<string | null>(null);
  protected readonly exists = computed(() => this.saved() !== null);
  protected readonly changed = computed(() => !!this.content() && this.text() !== (this.saved() ?? this.untouched));
  private untouched = '';

  protected readonly view = signal<View>('semana');
  protected readonly day = signal(localDay());
  protected readonly selectedId = signal<number | null>(null);
  protected readonly drag = signal<Drag | null>(null);
  protected readonly leftWidth = signal(260);
  protected readonly rightWidth = signal(290);
  protected readonly planHeight = signal(440);
  private readonly area = viewChild<ElementRef<HTMLElement>>('area');
  private readonly leaveDialog = viewChild.required<ElementRef<HTMLDialogElement>>('leaveDialog');
  private leaving?: (leave: boolean) => void;

  protected readonly items = computed(() => this.content()?.items(this.session.pauses()) ?? []);
  private readonly byKey = computed(() => new Map(this.items().map((item) => [item.key, item])));
  /** How the guide kept in the server is going. */
  private readonly progress = signal<Progress | null>(null);
  private readonly tracked = computed(() => new Map((this.progress()?.tasks ?? []).map((task) => [taskId(task), task])));
  protected readonly note = signal('');
  protected readonly percent = computed(() => {
    const progress = this.progress();
    return progress && toDate(progress.tasks, progress.today, (key) => this.byKey().get(key)?.seconds ?? 0);
  });
  protected readonly again = computed(() => repetitions(this.bars()));

  protected readonly days = computed(() => daysOf(this.view(), this.day()));
  protected readonly heads = computed(() => {
    const view = this.view();
    const days = this.days();
    if (view === 'ano') {
      return days.filter((day) => day.endsWith('-01')).map((day) => ({
        text: MONTH_SHORT.format(date(day)), short: '', grow: days.filter((one) => one.startsWith(day.slice(0, 7))).length,
      }));
    }
    return days.map((day) => ({
      text: view === 'mes' ? `${'LMXJVSD'[weekday(day)]}\n${date(day).getUTCDate()}` : `${DAY_NAMES[weekday(day)]} ${date(day).getUTCDate()}`,
      // Where the whole name does not fit.
      short: view === 'semana' ? `${'LMXJVSD'[weekday(day)]} ${date(day).getUTCDate()}` : '',
      grow: 1,
    }));
  });
  protected readonly period = computed(() => {
    const days = this.days();
    const view = this.view();
    if (view === 'dia') return LONG.format(date(days[0]!));
    if (view === 'semana') return `${DAY_MONTH.format(date(days[0]!))} a ${DAY_MONTH.format(date(days.at(-1)!))}`;
    if (view === 'mes') return MONTH.format(date(days[0]!)).replace(/^./, (first) => first.toUpperCase());
    return days[0]!.slice(0, 4);
  });
  /** Where the lines between days go, and the days that are outside the guide, as percents of the width. */
  protected readonly edges = computed(() => {
    const days = this.days();
    return days.flatMap((day, index) => (index && (this.view() !== 'ano' || day.endsWith('-01')) ? [(index / days.length) * 100] : []));
  });
  protected readonly outside = computed(() => {
    const days = this.days();
    const width = 100 / days.length;
    const before = days.filter((day) => day < this.starts()).length;
    const after = days.filter((day) => day > this.ends()).length;
    return [
      ...(before ? [{ left: 0, width: before * width }] : []),
      ...(after ? [{ left: 100 - after * width, width: after * width }] : []),
    ];
  });

  private readonly inView = computed(() => {
    const days = this.days();
    const column = new Map(days.map((day, index) => [day, index]));
    return this.bars().flatMap((bar) => {
      const item = this.byKey().get(keyOf(bar));
      const index = column.get(bar.day);
      return item && index !== undefined ? [{ bar, item, index, minutes: minutesOf(item.seconds, bar) }] : [];
    });
  });
  protected readonly blocks = computed(() => {
    const all = this.inView();
    const width = 100 / this.days().length;
    const height = (minutes: number) => (minutes / (HOURS * 60)) * 100;
    // Side by side those that would cover each other, counting the smallest height a bar is drawn with.
    const placed = new Map<(typeof all)[number], { lane: number; of: number }>();
    for (const day of new Set(all.map((one) => one.index))) {
      const spans = lanes(all.filter((one) => one.index === day), ({ bar, minutes }) => ({ start: bar.minute, end: bar.minute + Math.max(minutes, STEP * 2) }));
      for (const [one, place] of spans) placed.set(one, place);
    }
    return all.map((one) => {
      const { lane, of } = placed.get(one)!;
      return {
        ...one,
        left: (one.index + lane / of) * width,
        width: width / of,
        top: height(one.bar.minute - FIRST_MINUTE),
        height: Math.min(height(one.minutes), 100 - height(one.bar.minute - FIRST_MINUTE)),
        again: this.again().has(one.bar),
        mark: MARKS[this.tracked().get(taskId(one.bar))?.state ?? 'pendiente'] ?? '',
      };
    });
  });
  protected readonly rows = computed(() => {
    const view = this.view();
    const width = 100 / this.days().length;
    const inView = this.inView();
    return this.items().flatMap((item) => {
      const own = inView.filter((one) => one.item.key === item.key).sort((a, b) => a.index - b.index || a.bar.minute - b.bar.minute);
      if (!own.length) return [];
      return [{
        item,
        first: own[0]!.index * 1440 + own[0]!.bar.minute,
        chips: own.map(({ bar, index, minutes }) => ({
          bar,
          left: view === 'dia' ? ((bar.minute - FIRST_MINUTE) / (HOURS * 60)) * 100 : index * width,
          width: view === 'dia' ? (minutes / (HOURS * 60)) * 100 : width,
          text: view === 'semana' ? `${bar.from} a ${bar.to} %` : view === 'dia' || (view === 'mes' && bar.to - bar.from < 100) ? `${bar.to - bar.from}%` : '',
          again: this.again().has(bar),
        })),
      }];
    }).sort((a, b) => a.first - b.first);
  });
  protected readonly time = computed(() => {
    const minutes = this.inView().reduce((sum, one) => sum + one.minutes, 0);
    return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  });

  /** The bar chosen, with everything said about it on the right. */
  protected readonly chosen = computed(() => {
    const bar = this.bars().find((one) => one.id === this.selectedId());
    const item = bar && this.byKey().get(keyOf(bar));
    if (!bar || !item) return null;
    const minutes = minutesOf(item.seconds, bar);
    const all = this.bars().filter((one) => keyOf(one) === item.key).sort((a, b) => a.day.localeCompare(b.day) || a.minute - b.minute);
    const unit = (percent: number) => Math.round((item.total * percent) / 100);
    return {
      bar, item, minutes,
      type: GROUPS.find((group) => group.id === item.group)!.one,
      whole: this.minutes(item),
      end: clock(Math.min(bar.minute + minutes, 24 * 60 - 1)),
      part: `${item.unit[0]!.toUpperCase()}${item.unit.slice(1)} ${Math.min(unit(bar.from) + 1, item.total)} a ${unit(bar.to)}`,
      again: this.again().has(bar),
      state: STATES[this.tracked().get(taskId(bar))?.state ?? 'pendiente'],
      missing: missing(this.bars(), item.key),
      where: all.map((one) => ({ bar: one, when: SHORT.format(date(one.day)), what: `${one.from} a ${one.to} % · ${minutesOf(item.seconds, one)} min` })),
    };
  });

  ngOnInit() {
    void this.attempt(async () => {
      const [content, plan] = await Promise.all([this.load(), this.plans.get(this.scope(), this.id())]);
      // A new one starts tomorrow, unless another day is chosen.
      const tomorrow = addDays(localDay(), 1);
      this.starts.set(tomorrow);
      this.ends.set(defaultEnd(tomorrow));
      this.content.set(content);
      this.untouched = this.text();
      if (plan) {
        this.take(plan);
        this.progress.set(await this.plans.progress(this.scope(), this.id()));
      } else this.day.set(tomorrow);
    });
  }

  private async load() {
    if (this.scope() === 'groups') {
      const group = await this.shared.get(this.id());
      if (!group.mine) throw new ShownError('La guía de un grupo la diseña quien lo creó.');
      this.session.course.set(null);
      return { title: group.name, items: (pauses: number) => groupItems(group, pauses) };
    }
    const course = await this.courses.get(this.id());
    await this.session.practise(course.baseLanguage, course.language);
    this.session.course.set(course);
    return { title: course.title, items: (pauses: number) => planItems(course, pauses) };
  }

  /** What is not done, shared again among the days left until the end. It is seen before it is saved. */
  protected reorganize() {
    this.error.set('');
    this.note.set('');
    const today = localDay();
    const from = today > this.starts() ? today : this.starts();
    // In a group everybody follows it, each with their own progress: what is already past stays as it is.
    const done = (bar: Bar) => this.scope() === 'groups' ? (bar.day < today ? 100 : 0) : (this.tracked().get(taskId(bar))?.done ?? 0);
    const result = reorganized(this.bars(), done, from, this.ends(), (key) => this.byKey().get(key)?.seconds ?? 0);
    if (!result) return this.error.set('La fecha final ya ha pasado. Cámbiala y vuelve a reorganizar.');
    if (!result.moved) return this.note.set('No queda nada por hacer: no hay nada que reorganizar.');
    this.bars.set(result.tasks.map((bar) => ({ ...bar, id: ++this.nextId })));
    this.selectedId.set(null);
    this.day.set(from);
    this.note.set(result.most > result.before
      ? `No cabe con el mismo ritmo: para acabar en la fecha final hay días de ${result.most} min (antes, ${result.before} como mucho). Puedes alargar la fecha final y reorganizar otra vez.`
      : 'Reorganizada hasta la fecha final. Revísala y pulsa «Guardar guía».');
  }

  private take(plan: Plan) {
    this.starts.set(plan.starts);
    this.ends.set(plan.ends);
    this.bars.set(plan.tasks.map((task) => ({ ...task, id: ++this.nextId })));
    this.selectedId.set(null);
    this.saved.set(this.text());
    // Opened where today is, or where it starts.
    const today = localDay();
    this.day.set(today >= plan.starts && today <= plan.ends ? today : plan.starts);
  }

  private plan(): Plan {
    const tasks = this.bars().map(({ day, minute, kind, item, from, to }) => ({ day, minute, kind, item, from, to }));
    tasks.sort((a, b) => a.day.localeCompare(b.day) || a.minute - b.minute);
    return { starts: this.starts(), ends: this.ends(), tasks };
  }
  private text() {
    return JSON.stringify(this.plan());
  }

  protected of(group: Group) {
    return this.items().filter((item) => item.group === group);
  }
  protected minutes(item: Item) {
    return minutesOf(item.seconds, { from: 0, to: 100 });
  }
  protected amount(item: Item) {
    // «frases» and «palabras» lose the s; «ejercicios» too.
    return `${item.total} ${item.total === 1 ? item.unit.slice(0, -1) : item.unit}`;
  }
  protected dayName(day: string) {
    return SHORT.format(date(day));
  }
  protected covered(item: Item) {
    return planned(this.bars(), item.key);
  }

  protected setDate(which: 'starts' | 'ends', event: Event) {
    const box = event.target as HTMLInputElement;
    if (!box.value) box.value = this[which]();
    else {
      this[which].set(box.value);
      if (which === 'starts') this.day.set(box.value);
    }
  }
  protected move(step: -1 | 1) {
    this.day.set(moved(this.view(), this.day(), step));
  }

  private allowed(day: string) {
    return day >= this.starts() && day <= this.ends();
  }

  /** A new bar of something: what is not planned yet, or all of it again. */
  private add(item: Item, day: string, minute: number) {
    const part = missing(this.bars(), item.key) ?? { from: 0, to: 100 };
    const bar: Bar = { id: ++this.nextId, day, minute, kind: item.kind, item: item.id, ...part };
    this.bars.update((bars) => [...bars, bar]);
    this.selectedId.set(bar.id);
  }

  /** The button of the list, for who does not drag: on the first day in sight, after what it has. */
  protected put(item: Item) {
    const day = this.days().find((one) => this.allowed(one));
    if (!day) return this.error.set('Los días que ves están fuera de las fechas de la guía.');
    const ends = this.bars().filter((bar) => bar.day === day).map((bar) => {
      const other = this.byKey().get(keyOf(bar));
      return bar.minute + (other ? minutesOf(other.seconds, bar) : 0);
    });
    this.error.set('');
    this.add(item, day, snap(Math.ceil(Math.max(9 * 60, ...ends) / STEP) * STEP));
  }

  protected change(bar: Bar, what: Partial<PlanTask>) {
    this.bars.update((bars) => bars.map((one) => (one.id === bar.id ? { ...one, ...what } : one)));
  }
  protected setDay(bar: Bar, event: Event) {
    const box = event.target as HTMLInputElement;
    if (box.value && this.allowed(box.value)) {
      this.change(bar, { day: box.value });
      this.day.set(box.value);
    } else box.value = bar.day;
  }
  protected setTime(bar: Bar, event: Event) {
    const box = event.target as HTMLInputElement;
    const minute = minuteOf(box.value);
    if (minute === null) box.value = clock(bar.minute).padStart(5, '0');
    else this.change(bar, { minute });
  }
  protected setFrom(bar: Bar, event: Event) {
    const box = event.target as HTMLInputElement;
    const from = between(Math.round(box.valueAsNumber || 0), 0, 99);
    const size = bar.to - bar.from;
    box.value = String(from);
    this.change(bar, { from, to: Math.min(100, from + size) });
  }
  protected setSize(bar: Bar, event: Event) {
    const box = event.target as HTMLInputElement;
    const size = between(Math.round(box.valueAsNumber || 0), 1, 100 - bar.from);
    box.value = String(size);
    this.change(bar, { to: bar.from + size });
  }
  protected remove(bar: Bar) {
    this.bars.update((bars) => bars.filter((one) => one.id !== bar.id));
    this.selectedId.set(null);
  }
  /** The same bar, or what is left of it, on the day after. */
  protected copyNext(bar: Bar, part: { from: number; to: number }) {
    const day = addDays(bar.day, 1);
    if (!this.allowed(day)) return this.error.set('El día siguiente queda fuera de las fechas de la guía.');
    const copy = { ...bar, ...part, day, id: ++this.nextId };
    this.error.set('');
    this.bars.update((bars) => [...bars, copy]);
    this.selectedId.set(copy.id);
    if (!this.days().includes(day)) this.day.set(day);
  }
  /** What the week in sight has, also on the next one. */
  protected copyWeek() {
    const week = new Set(this.days());
    const same = (bar: PlanTask) => [bar.day, bar.minute, keyOf(bar), bar.from, bar.to].join(' ');
    const has = new Set(this.bars().map(same));
    const copies = this.bars()
      .filter((bar) => week.has(bar.day))
      .map((bar) => ({ ...bar, day: addDays(bar.day, 7) }))
      .filter((bar) => this.allowed(bar.day) && !has.has(same(bar)))
      .map((bar) => ({ ...bar, id: ++this.nextId }));
    this.bars.update((bars) => [...bars, ...copies]);
    this.move(1);
  }

  protected select(bar: Bar) {
    this.selectedId.set(bar.id);
    if (!this.days().includes(bar.day)) this.day.set(bar.day);
  }
  protected barKey(event: KeyboardEvent, bar: Bar) {
    if (event.key === 'Delete' || event.key === 'Backspace') this.remove(bar);
    else if (event.key === 'Enter' || event.key === ' ') this.selectedId.set(bar.id);
    else return;
    event.preventDefault();
  }

  // Dragging, with the pointer: from the list to the calendar, a bar to another time, or its lower edge.

  protected takeItem(event: PointerEvent, item: Item) {
    if (event.button || (event.target as HTMLElement).closest('button')) return;
    event.preventDefault();
    this.drag.set({ mode: 'new', item, x: event.clientX, y: event.clientY, grab: 0, moved: false, day: null, minute: FIRST_MINUTE });
  }
  protected takeBar(event: PointerEvent, bar: Bar, item: Item, mode: 'move' | 'resize') {
    if (event.button) return;
    event.preventDefault();
    event.stopPropagation();
    this.selectedId.set(bar.id);
    const at = this.minuteAt(event.clientY);
    this.drag.set({ mode, item, bar, x: event.clientX, y: event.clientY, grab: at - bar.minute, moved: false, day: bar.day, minute: bar.minute });
  }

  private minuteAt(y: number) {
    const box = this.area()!.nativeElement.getBoundingClientRect();
    return FIRST_MINUTE + ((y - box.top) / box.height) * HOURS * 60;
  }

  @HostListener('window:pointermove', ['$event'])
  protected dragged(event: PointerEvent) {
    const drag = this.drag();
    const area = this.area();
    if (!drag || !area) return;
    if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 4) return;
    if (drag.mode === 'resize') {
      const bar = this.bars().find((one) => one.id === drag.bar!.id)!;
      // By fives of percent, so what is left to plan is a round number.
      const percent = ((this.minuteAt(event.clientY) - bar.minute) * 60 * 100) / Math.max(1, drag.item.seconds);
      this.change(bar, { to: between(Math.round((bar.from + percent) / 5) * 5, Math.min(100, bar.from + 5), 100) });
      this.drag.set({ ...drag, moved: true });
      return;
    }
    const box = area.nativeElement.getBoundingClientRect();
    const inside = event.clientX >= box.left && event.clientX < box.right && event.clientY >= box.top - 10 && event.clientY <= box.bottom + 10;
    const days = this.days();
    const day = inside ? days[between(Math.floor(((event.clientX - box.left) / box.width) * days.length), 0, days.length - 1)]! : null;
    this.drag.set({
      ...drag, moved: true, x: event.clientX, y: event.clientY,
      day: day && this.allowed(day) ? day : null, minute: snap(this.minuteAt(event.clientY) - drag.grab),
    });
  }

  @HostListener('window:pointerup')
  protected dropped() {
    const drag = this.drag();
    if (!drag) return;
    this.drag.set(null);
    if (!drag.moved || !drag.day || drag.mode === 'resize') return;
    if (drag.mode === 'new') this.add(drag.item, drag.day, drag.minute);
    else this.change(drag.bar!, { day: drag.day, minute: drag.minute });
  }
  @HostListener('window:pointercancel')
  protected cancelled() {
    this.drag.set(null);
  }

  /** Where it would be left, drawn on the calendar. */
  protected readonly drop = computed(() => {
    const drag = this.drag();
    if (!drag?.moved || drag.mode === 'resize' || !drag.day) return null;
    const index = this.days().indexOf(drag.day);
    const minutes = minutesOf(drag.item.seconds, drag.bar ?? missing(this.bars(), drag.item.key) ?? { from: 0, to: 100 });
    const width = 100 / this.days().length;
    return {
      group: drag.item.group, left: index * width, width,
      top: ((drag.minute - FIRST_MINUTE) / (HOURS * 60)) * 100, height: (minutes / (HOURS * 60)) * 100,
      text: `${clock(drag.minute)} · ${minutes} min`,
    };
  });

  // The lines between the parts.

  protected split(event: PointerEvent, which: 'left' | 'right' | 'flat') {
    event.preventDefault();
    const line = event.target as HTMLElement;
    const size = this.size(which);
    const start = which === 'flat' ? event.clientY : event.clientX;
    line.setPointerCapture(event.pointerId);
    const move = (next: PointerEvent) => {
      const by = (which === 'flat' ? next.clientY : next.clientX) - start;
      this.resize(which, size + (which === 'right' ? -by : by));
    };
    const stop = () => {
      line.removeEventListener('pointermove', move);
      line.removeEventListener('pointerup', stop);
      line.removeEventListener('pointercancel', stop);
    };
    line.addEventListener('pointermove', move);
    line.addEventListener('pointerup', stop);
    line.addEventListener('pointercancel', stop);
  }
  protected splitKey(event: KeyboardEvent, which: 'left' | 'right' | 'flat') {
    const keys: Record<string, number> = which === 'flat' ? { ArrowUp: -20, ArrowDown: 20 } : { ArrowLeft: -20, ArrowRight: 20 };
    const by = keys[event.key];
    if (!by) return;
    event.preventDefault();
    this.resize(which, this.size(which) + (which === 'right' ? -by : by));
  }
  private size(which: 'left' | 'right' | 'flat') {
    return (which === 'left' ? this.leftWidth : which === 'right' ? this.rightWidth : this.planHeight)();
  }
  private resize(which: 'left' | 'right' | 'flat', size: number) {
    if (which === 'flat') this.planHeight.set(between(size, ...this.sizes.plan));
    else (which === 'left' ? this.leftWidth : this.rightWidth).set(between(size, ...this.sizes.side));
  }

  protected async save() {
    const outside = this.bars().filter((bar) => !this.allowed(bar.day)).length;
    if (outside) return this.error.set(`Hay ${outside} ${outside === 1 ? 'barra' : 'barras'} fuera de las fechas de la guía. Cambia las fechas o quítalas.`);
    this.busy.set(true);
    await this.attempt(async () => {
      const sent = this.plan();
      await this.plans.save(this.scope(), this.id(), sent);
      this.saved.set(JSON.stringify(sent));
      this.note.set('');
      this.progress.set(await this.plans.progress(this.scope(), this.id()));
    });
    this.busy.set(false);
  }

  protected async deleteGuide() {
    this.busy.set(true);
    await this.attempt(async () => {
      await this.plans.remove(this.scope(), this.id());
      this.saved.set(null);
      this.progress.set(null);
      this.note.set('');
      this.bars.set([]);
      this.selectedId.set(null);
      this.untouched = this.text();
    });
    this.busy.set(false);
  }

  private async attempt(work: () => Promise<unknown>) {
    this.error.set('');
    try {
      await work();
    } catch (error) {
      this.error.set(errorMessage(error));
    }
  }

  @HostListener('window:beforeunload', ['$event'])
  protected closing(event: BeforeUnloadEvent) {
    if (this.changed()) event.preventDefault();
  }
  /** Asked by the router. */
  canLeave(): boolean | Promise<boolean> {
    if (!this.changed()) return true;
    this.leaveDialog().nativeElement.showModal();
    return new Promise((resolve) => (this.leaving = resolve));
  }
  protected answerLeave(leave: boolean) {
    this.leaveDialog().nativeElement.close();
    this.leaving?.(leave);
    this.leaving = undefined;
  }
}
