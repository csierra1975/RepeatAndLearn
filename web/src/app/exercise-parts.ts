// One component for each type of exercise. All of them give their answers in the same way, as texts.
import { Directive, Component, ElementRef, Signal, afterRenderEffect, computed, inject, input, signal, viewChild, DestroyRef, OnInit, Type, forwardRef } from '@angular/core';
import { Marked, Of } from './activities';
import { ActivityMedia } from './activity-media';
import { ICONS, Icon } from './icon';
import { shuffled } from './shuffle';

@Directive()
export abstract class ExercisePart {
  protected readonly media = inject(ActivityMedia);
  protected readonly icons = ICONS;
  /** Of what is practised. */
  readonly lang = input('en');
  /** How it was marked, one for each answer; null while it is being done. */
  readonly marks = input<Marked[] | null>(null);
  /** One text for each thing to answer, empty while it is not answered. */
  abstract readonly answers: Signal<string[]>;
  /** Does a bit of what is left. */
  abstract hint(): void;
  /** The part of the exercise that is answered next, to say it aloud. */
  readonly next: Signal<number> = signal(0);
  /** Puts in place what was said aloud. */
  fill(_item: number, _said: string[]): void {}
  protected mark(index: number) {
    return this.marks()?.[index] ?? null;
  }
}
const provide = (part: () => unknown) => ({ provide: ExercisePart, useExisting: forwardRef(part as () => Type<ExercisePart>) });
const same = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();
const replace = <T>(list: readonly T[], index: number, value: T) => list.map((one, i) => (i === index ? value : one));

/** Where a mistake is in its sentence, not inside another word: «is» is not in «this». */
export function placeOf(text: string, wrong: string): number {
  const letter = /[\p{L}\p{N}]/u;
  for (let at = text.indexOf(wrong); at >= 0; at = text.indexOf(wrong, at + 1)) {
    if (!letter.test(text[at - 1] ?? ' ') && !letter.test(text[at + wrong.length] ?? ' ')) return at;
  }
  return text.indexOf(wrong);
}

interface Piece {
  text?: string;
  gap?: number;
  /** What goes beside the gap, such as the verb to change. */
  beside?: string;
}
/** A text cut at its gaps; `from` is the number of the first one. */
export function pieces(text: string, from = 0): Piece[] {
  const found: Piece[] = [];
  let at = 0;
  for (const match of text.matchAll(/___(?: ?\(([^)]*)\))?/g)) {
    if (match.index > at) found.push({ text: text.slice(at, match.index) });
    found.push({ gap: from++, beside: match[1] });
    at = match.index + match[0].length;
  }
  if (at < text.length) found.push({ text: text.slice(at) });
  return found;
}

@Component({
  selector: 'app-gaps-part',
  imports: [Icon],
  template: `
    @if (tiles().length) {
      <div class="bank" role="group" aria-label="Palabras">
        @for (tile of tiles(); track $index) {
          <button type="button" class="tok" [class.used]="placed().includes($index)" [disabled]="placed().includes($index) || !!marks()"
            draggable="true" (dragstart)="dragged = $index" (click)="put($index)" [lang]="lang()">{{ tile }}</button>
        }
      </div>
    }
    <ol class="ex-items">
      @for (item of items(); track $index) {
        <li>
          @if (item.from) { <p class="read" [lang]="lang()">{{ item.from }}</p> }
          @if (item.key) {
            <p><strong class="key" [lang]="lang()">{{ item.key }}</strong> <span class="hint">Usa esta palabra sin cambiarla.@if (item.words) { {{ item.words[0] === item.words[1] ? item.words[0] : 'De ' + item.words[0] + ' a ' + item.words[1] }} palabras en total. }</span></p>
          }
          <p class="sentence" [lang]="lang()">@for (piece of item.pieces; track $index) {@if (piece.gap === undefined) {<span>{{ piece.text }}</span>} @else {@let i = piece.gap;@let result = mark(i);@if (result) {<span class="gap" [class.good-m]="result.ok" [class.bad-m]="!result.ok"><app-icon [path]="result.ok ? icons.grade : icons.cross" /><span class="unseen">{{ result.ok ? 'Bien:' : 'Mal:' }}</span>{{ values()[i] || '—' }}</span>@if (!result.ok) { <strong class="fix">{{ result.answer }}</strong>}} @else if (tiles().length) {<button type="button" class="gap" [class.empty]="!values()[i]" [class.on]="i === focused()" [attr.aria-label]="'Hueco ' + (i + 1) + ': ' + (values()[i] || 'vacío')" (click)="take(i)" (dragover)="$event.preventDefault()" (drop)="drop(i, $event)">{{ values()[i] }}</button>} @else {<input class="gap" [attr.data-gap]="i" [value]="values()[i]" [style.width.ch]="width(i)" [attr.aria-label]="'Hueco ' + (i + 1)" maxlength="200" autocomplete="off" autocapitalize="off" spellcheck="false" (input)="write(i, $any($event.target).value)" (focus)="focused.set(i)" (keydown.enter)="onward(i, $event)" />}@if (piece.beside) { <span class="beside">({{ piece.beside }})</span>}}}</p>
          @if (marks() && item.why) { <p class="item-why">{{ item.why }}</p> }
        </li>
      }
    </ol>
  `,
  providers: [provide(() => GapsPart)],
  host: { class: 'part' },
})
export class GapsPart extends ExercisePart implements OnInit {
  readonly content = input.required<Of<'huecos'> | Of<'transformar'>>();
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly items = computed(() => {
    let from = 0;
    return this.content().items.map((item) => {
      const cut = pieces(item.text, from);
      const gaps = cut.flatMap(({ gap }) => (gap === undefined ? [] : [gap]));
      from += gaps.length;
      const more = 'key' in item ? { from: item.from, key: item.key, words: item.words } : { from: '', key: '', words: undefined };
      return { pieces: cut, gaps, why: item.why, ...more };
    });
  });
  /** The first right answer of each gap. */
  private readonly right = computed(() => {
    const content = this.content();
    return content.type === 'huecos' ? content.items.flatMap((item) => item.answers) : content.items.map((item) => item.answers);
  });
  protected readonly tiles = signal<string[]>([]);
  /** The tile in each gap. */
  protected readonly placed = signal<(number | null)[]>([]);
  private readonly written = signal<string[]>([]);
  protected readonly values = computed(() => (this.tiles().length ? this.placed().map((tile) => (tile === null ? '' : this.tiles()[tile]!)) : this.written()));
  readonly answers = this.values;
  protected readonly focused = signal(0);
  override readonly next = computed(() => Math.max(0, this.items().findIndex(({ gaps }) => gaps.includes(this.focused()))));
  protected dragged = -1;

  ngOnInit() {
    const content = this.content();
    if (content.type === 'huecos' && content.bank) this.tiles.set(shuffled([...content.bank, ...(content.extra ?? [])]));
    this.written.set(this.right().map(() => ''));
    this.placed.set(this.right().map(() => null));
  }

  protected width(gap: number) {
    return Math.min(28, Math.max(8, this.values()[gap]!.length + 3));
  }
  protected write(gap: number, text: string) {
    this.written.update((all) => replace(all, gap, text));
  }
  /** Enter goes to the next gap instead of sending. */
  protected onward(gap: number, event: Event) {
    const next = this.element.querySelector<HTMLElement>(`[data-gap="${gap + 1}"]`);
    if (!next) return;
    event.preventDefault();
    next.focus();
  }
  private place(gap: number, tile: number) {
    this.placed.update((all) => replace(all.map((one) => (one === tile ? null : one)), gap, tile));
    const empty = this.placed().indexOf(null);
    this.focused.set(empty < 0 ? gap : empty);
  }
  protected put(tile: number) {
    const gap = this.placed()[this.focused()] === null ? this.focused() : this.placed().indexOf(null);
    if (gap >= 0) this.place(gap, tile);
  }
  protected take(gap: number) {
    this.placed.update((all) => replace(all, gap, null));
    this.focused.set(gap);
  }
  protected drop(gap: number, event: Event) {
    event.preventDefault();
    if (this.dragged >= 0) this.place(gap, this.dragged);
    this.dragged = -1;
  }

  /** Puts a word of the list in its gap, or one more letter where it is written. */
  hint() {
    const wrong = (gap: number) => !this.right()[gap]!.some((way) => same(way, this.values()[gap]!));
    const gap = wrong(this.focused()) ? this.focused() : this.right().findIndex((_, i) => wrong(i));
    if (gap < 0) return;
    const right = this.right()[gap]!;
    if (this.tiles().length) {
      const kept = new Set(this.placed().filter((tile, i) => tile !== null && !wrong(i)));
      const tile = this.tiles().findIndex((word, i) => right.includes(word) && !kept.has(i));
      if (tile >= 0) this.place(gap, tile);
      return;
    }
    const written = this.values()[gap]!;
    let shared = 0;
    while (shared < written.length && same(written[shared]!, right[0]![shared] ?? '')) shared++;
    this.write(gap, right[0]!.slice(0, shared + 1));
    this.focused.set(gap);
  }

  override fill(item: number, said: string[]) {
    const { gaps } = this.items()[item]!;
    this.written.update((all) => all.map((text, gap) => (gaps.includes(gap) ? (said[gaps.indexOf(gap)] ?? text) : text)));
    this.focused.set(gaps.at(-1)! + 1 < this.right().length ? gaps.at(-1)! + 1 : this.focused());
  }
}

@Component({
  selector: 'app-choice-part',
  imports: [Icon],
  template: `
    @if (text(); as reading) {
      @if (listen()) {
        <div class="row">
          <button type="button" class="big-play" aria-label="Escuchar" (click)="hear()"><app-icon [path]="icons.play" /></button>
          <button type="button" class="option" (click)="hear(0.75)">Más despacio</button>
        </div>
      }
      @if (!listen() || marks()) { <p class="read" [lang]="lang()">{{ reading }}</p> }
    }
    <ol class="ex-items">
      @for (item of items(); track i; let i = $index) {
        @let result = mark(i);
        <li>
          <p class="sentence" [id]="'question-' + i" [lang]="lang()">@for (piece of item.pieces; track $index) {@if (piece.gap === undefined) {<span>{{ piece.text }}</span>} @else {<span class="gap" [class.empty]="!chosen()[i]" [class.good-m]="result?.ok" [class.bad-m]="result && !result.ok">{{ chosen()[i] }}</span>}}</p>
          <div class="opts" [class.short-opts]="item.short" role="group" [attr.aria-labelledby]="'question-' + i">
            @for (option of item.options; track option; let n = $index) {
              @let right = result?.answer === option;
              @let mine = chosen()[i] === option;
              <button type="button" class="opt" [attr.aria-pressed]="mine" [class.good-m]="right" [class.bad-m]="result && mine && !right"
                [disabled]="!!result || hidden().has(i + ':' + option)" (click)="choose(i, option)" [lang]="lang()">
                <b aria-hidden="true">@if (right) { <app-icon [path]="icons.grade" /> } @else if (result && mine) { <app-icon [path]="icons.cross" /> } @else { {{ letters[n] }} }</b>
                {{ option }}
                @if (result && (right || mine)) { <span class="unseen">{{ right ? '(correcta)' : '(la tuya, mal)' }}</span> }
              </button>
            }
          </div>
          @if (result && item.why) { <p class="item-why">{{ item.why }}</p> }
        </li>
      }
    </ol>
  `,
  providers: [provide(() => ChoicePart)],
  host: { class: 'part' },
})
export class ChoicePart extends ExercisePart implements OnInit {
  readonly content = input.required<Of<'elegir'> | Of<'comprender'>>();
  protected readonly letters = 'ABCDEFGH';
  protected readonly text = computed(() => { const content = this.content(); return content.type === 'comprender' ? content.text : ''; });
  protected readonly listen = computed(() => { const content = this.content(); return content.type === 'comprender' && !!content.listen; });
  protected readonly items = computed(() =>
    this.content().items.map((item) => ({
      pieces: pieces('text' in item ? item.text : item.question), options: item.options, answer: item.answer, why: item.why,
      short: item.options.every((option) => option.length < 16),
    })),
  );
  protected readonly chosen = signal<string[]>([]);
  readonly answers = this.chosen;
  /** Options taken away by a hint. */
  protected readonly hidden = signal<ReadonlySet<string>>(new Set());
  override readonly next = computed(() => Math.max(0, this.chosen().indexOf('')));
  /** Sentences of the text to hear, given by who knows how many there are. */
  readonly clips = input(0);

  ngOnInit() {
    this.chosen.set(this.content().items.map(() => ''));
  }
  protected hear(rate = 1) {
    void this.media.play(Array.from({ length: this.clips() }, (_, i) => i), rate);
  }
  protected choose(item: number, option: string) {
    this.chosen.update((all) => replace(all, item, option));
  }
  /** Takes away an option that is not right. */
  hint() {
    const items = this.items();
    const open = (i: number) => items[i]!.options.filter((option) => option !== items[i]!.answer && !this.hidden().has(`${i}:${option}`));
    const order = [this.next(), ...items.keys()];
    const item = order.find((i) => this.chosen()[i] !== items[i]!.answer && open(i).length);
    if (item === undefined) return;
    const gone = open(item)[0]!;
    this.hidden.update((all) => new Set([...all, `${item}:${gone}`]));
    if (this.chosen()[item] === gone) this.choose(item, '');
  }
  override fill(item: number, [option]: string[]) {
    if (option) this.choose(item, option);
  }
}

@Component({
  selector: 'app-match-part',
  template: `
    <div #board class="match" (pointermove)="move($event)" (pointerup)="end($event)" (pointerleave)="line.set(null)">
      <svg class="lines" aria-hidden="true">
        @for (path of paths(); track $index) { <path [attr.d]="path.d" [class.good-line]="path.ok === true" [class.bad-line]="path.ok === false" /> }
        @if (line(); as free) { <path class="free" [attr.d]="free" /> }
      </svg>
      @for (pair of content().pairs; track $index; let i = $index) {
        <button type="button" class="card l" [attr.data-left]="i" [class.linked]="links()[i] !== null" [class.sel]="selected() === i" [attr.aria-pressed]="selected() === i"
          [class.good-m]="mark(i)?.ok" [class.bad-m]="mark(i) && !mark(i)!.ok" [disabled]="!!marks()" (pointerdown)="start(i, $event)" (click)="pick(i)" [lang]="lang()">
          <span>{{ pair[0] }}@if (links()[i]; as to) { <span class="unseen">, unida con {{ content().pairs[to.pair]![1] }}</span> }
          @if (mark(i); as result) { @if (!result.ok) { <strong class="fix">{{ result.answer }}</strong> } }</span></button>
        @let right = order()[i]!;
        <button type="button" class="card r" [attr.data-right]="right" [class.linked]="taken().has(right)" [disabled]="!!marks()" (click)="link(right)" [lang]="lang()"><span>{{ content().pairs[right]![1] }}</span></button>
      }
    </div>
  `,
  providers: [provide(() => MatchPart)],
  host: { class: 'part' },
})
export class MatchPart extends ExercisePart implements OnInit {
  readonly content = input.required<Of<'unir'>>();
  private readonly board = viewChild.required<ElementRef<HTMLElement>>('board');
  /** The pairs whose right side is seen in each row. */
  protected readonly order = signal<number[]>([]);
  /** For each left side, the pair whose right side it is joined to. In an object, so that the first one is not taken for nothing. */
  protected readonly links = signal<({ pair: number } | null)[]>([]);
  protected readonly taken = computed(() => new Set(this.links().flatMap((link) => (link ? [link.pair] : []))));
  readonly answers = computed(() => this.links().map((link) => (link ? this.content().pairs[link.pair]![1] : '')));
  protected readonly selected = signal<number | null>(null);
  protected readonly paths = signal<{ d: string; ok: boolean | undefined }[]>([]);
  /** The line that follows the mouse. */
  protected readonly line = signal<string | null>(null);
  private dragging: number | null = null;
  private readonly size = signal(0);

  constructor() {
    super();
    afterRenderEffect(() => {
      this.size();
      const marks = this.marks();
      const paths = this.links().flatMap((link, i) => (link ? [{ d: this.path(this.dot(`[data-left="${i}"]`, 'right'), this.dot(`[data-right="${link.pair}"]`, 'left')), ok: marks?.[i]?.ok }] : []));
      this.paths.set(paths);
    });
    const observer = new ResizeObserver(() => this.size.update((times) => times + 1));
    const watch = afterRenderEffect(() => { observer.observe(this.board().nativeElement); watch.destroy(); });
    inject(DestroyRef).onDestroy(() => observer.disconnect());
  }
  ngOnInit() {
    const { pairs } = this.content();
    this.order.set(shuffled([...pairs.keys()]));
    this.links.set(pairs.map(() => null));
  }

  private dot(selector: string, side: 'left' | 'right') {
    const board = this.board().nativeElement;
    const from = board.getBoundingClientRect();
    const card = board.querySelector(selector)!.getBoundingClientRect();
    return { x: card[side] - from.left, y: card.top + card.height / 2 - from.top };
  }
  private path(a: { x: number; y: number }, b: { x: number; y: number }) {
    const bend = (b.x - a.x) * 0.45;
    return `M${a.x} ${a.y}C${a.x + bend} ${a.y} ${b.x - bend} ${b.y} ${b.x} ${b.y}`;
  }

  protected pick(left: number) {
    this.selected.update((now) => (now === left ? null : left));
    this.links.update((links) => replace(links, left, null));
  }
  protected link(right: number) {
    const left = this.selected();
    if (left === null) {
      // Without a left side chosen, a press takes the line off.
      this.links.update((links) => links.map((link) => (link?.pair === right ? null : link)));
      return;
    }
    this.join(left, right);
  }
  private join(left: number, right: number) {
    this.links.update((links) => links.map((link, i) => (i === left ? { pair: right } : link?.pair === right ? null : link)));
    this.selected.set(null);
  }

  // With the mouse the line can also be drawn from one side to the other. A finger scrolls the page.
  protected start(left: number, event: PointerEvent) {
    if (event.pointerType === 'mouse' && !this.marks()) this.dragging = left;
  }
  protected move(event: PointerEvent) {
    if (this.dragging === null) return;
    const from = this.board().nativeElement.getBoundingClientRect();
    const a = this.dot(`[data-left="${this.dragging}"]`, 'right');
    this.line.set(`M${a.x} ${a.y}L${event.clientX - from.left} ${event.clientY - from.top}`);
  }
  protected end(event: PointerEvent) {
    const left = this.dragging;
    this.dragging = null;
    this.line.set(null);
    const right = (event.target as HTMLElement).closest<HTMLElement>('[data-right]')?.dataset['right'];
    if (left !== null && right !== undefined) this.join(left, Number(right));
  }

  /** Joins a pair. */
  hint() {
    const { pairs } = this.content();
    const left = pairs.findIndex(([, right], i) => this.answers()[i] !== right);
    if (left >= 0) this.join(left, left);
  }
}

@Component({
  selector: 'app-order-part',
  template: `
    <ol class="ex-items">
      @for (item of content().items; track i; let i = $index) {
        @let result = mark(i);
        <li>
          @if (item.hint) { <p class="sentence">{{ item.hint }}</p> }
          <div class="slot" role="group" aria-label="Tu frase" [lang]="lang()">
            @for (tile of order()[i]; track tile) {
              <button type="button" class="tok" [class.good-m]="result?.ok || (result && item.answer[$index] === tiles()[i]![tile])" [class.bad-m]="result && !result.ok && item.answer[$index] !== tiles()[i]![tile]"
                [disabled]="!!result" (click)="take(i, tile)">{{ tiles()[i]![tile] }}</button>
            }
            <b>{{ item.end }}</b>
          </div>
          @if (result) {
            @if (!result.ok) { <p class="sentence" [lang]="lang()"><strong class="fix">{{ result.answer }}</strong></p> }
            @if (item.why) { <p class="item-why">{{ item.why }}</p> }
          } @else {
            <div class="bank" role="group" aria-label="Palabras" [lang]="lang()">
              @for (tile of tiles()[i]; track $index) {
                <button type="button" class="tok" [class.used]="order()[i]!.includes($index)" [disabled]="order()[i]!.includes($index)" (click)="put(i, $index)">{{ tile }}</button>
              }
            </div>
          }
        </li>
      }
    </ol>
  `,
  providers: [provide(() => OrderPart)],
  host: { class: 'part' },
})
export class OrderPart extends ExercisePart implements OnInit {
  readonly content = input.required<Of<'ordenar'>>();
  protected readonly tiles = signal<string[][]>([]);
  /** The tiles chosen in each sentence, in order. */
  protected readonly order = signal<number[][]>([]);
  readonly answers = computed(() => this.order().map((order, i) => order.map((tile) => this.tiles()[i]![tile]).join(' ')));
  override readonly next = computed(() => Math.max(0, this.order().findIndex((order, i) => order.length < this.content().items[i]!.answer.length)));

  ngOnInit() {
    const { items } = this.content();
    this.tiles.set(items.map((item) => shuffled([...item.answer, ...(item.extra ?? [])])));
    this.order.set(items.map(() => []));
  }
  protected put(item: number, tile: number) {
    this.order.update((all) => replace(all, item, [...all[item]!, tile]));
  }
  protected take(item: number, tile: number) {
    this.order.update((all) => replace(all, item, all[item]!.filter((one) => one !== tile)));
  }
  private set(item: number, words: string[]) {
    const order: number[] = [];
    for (const word of words) {
      const tile = this.tiles()[item]!.findIndex((one, i) => one === word && !order.includes(i));
      if (tile >= 0) order.push(tile);
    }
    this.order.update((all) => replace(all, item, order));
  }
  /** Keeps what is right from the start and puts the next piece. */
  hint() {
    const { items } = this.content();
    const item = items.findIndex(({ answer }, i) => this.answers()[i] !== answer.join(' '));
    if (item < 0) return;
    const { answer } = items[item]!;
    const now = this.order()[item]!.map((tile) => this.tiles()[item]![tile]);
    let right = 0;
    while (right < now.length && now[right] === answer[right]) right++;
    this.set(item, answer.slice(0, right + 1));
  }
  override fill(item: number, said: string[]) {
    this.set(item, said);
  }
}

@Component({
  selector: 'app-fix-part',
  template: `
    <ol class="ex-items">
      @for (item of content().items; track i; let i = $index) {
        @let result = mark(i);
        @let pick = picked()[i];
        <li>
          @if (result) {
            @let at = place(item.text, item.wrong);
            <p class="sentence" [lang]="lang()">{{ item.text.slice(0, at) }}<s class="struck">{{ item.wrong }}</s> <strong class="fix">{{ result.answer }}</strong>{{ item.text.slice(at + item.wrong.length) }}</p>
            <p class="item-why"><strong [class.good-text]="result.ok" [class.bad-text]="!result.ok">{{ result.ok ? '✓ Bien' : pick ? '✕ Tú: ' + answers()[i] : '✕ Sin contestar' }}</strong>@if (item.why) { · {{ item.why }} }</p>
          } @else {
            <p class="sentence tap" [lang]="lang()">@for (word of words()[i]; track $index) {<button type="button" class="word" [attr.aria-pressed]="!!pick && $index >= pick.from && $index <= pick.to" (click)="touch(i, $index)">{{ word }}</button>{{ ' ' }}}</p>
            @if (pick) {
              <label class="field fix-field"><span>En su lugar, escribe <span class="hint">(vacío si sobra)</span></span>
                <input type="text" [value]="pick.text" maxlength="200" autocomplete="off" autocapitalize="off" spellcheck="false" [lang]="lang()" (input)="write(i, $any($event.target).value)" /></label>
            }
          }
        </li>
      }
    </ol>
  `,
  providers: [provide(() => FixPart)],
  host: { class: 'part' },
})
export class FixPart extends ExercisePart implements OnInit {
  readonly content = input.required<Of<'corregir'>>();
  protected readonly place = placeOf;
  protected readonly words = computed(() => this.content().items.map(({ text }) => text.split(' ')));
  protected readonly picked = signal<({ from: number; to: number; text: string } | null)[]>([]);
  /** The whole sentences, as they are after the change. */
  readonly answers = computed(() =>
    this.picked().map((pick, i) => {
      if (!pick) return '';
      const words = this.words()[i]!;
      return [...words.slice(0, pick.from), pick.text.trim(), ...words.slice(pick.to + 1)].filter(Boolean).join(' ');
    }),
  );

  ngOnInit() {
    this.picked.set(this.content().items.map(() => null));
  }
  /** A word beside those chosen joins them; one of them leaves only itself, or nothing when it was alone. */
  protected touch(item: number, word: number) {
    this.picked.update((all) => {
      const now = all[item];
      const text = now?.text ?? '';
      if (now && word === now.from - 1) return replace(all, item, { ...now, from: word });
      if (now && word === now.to + 1) return replace(all, item, { ...now, to: word });
      if (now && now.from === now.to && word === now.from) return replace(all, item, null);
      return replace(all, item, { from: word, to: word, text: now && word >= now.from && word <= now.to ? text : '' });
    });
  }
  protected write(item: number, text: string) {
    this.picked.update((all) => replace(all, item, { ...all[item]!, text }));
  }
  /** Shows where the mistake is. */
  hint() {
    const { items } = this.content();
    const places = items.map(({ text, wrong }) => {
      const at = placeOf(text, wrong);
      const from = text.slice(0, at).split(' ').length - 1;
      return { from, to: from + wrong.split(' ').length - 1 };
    });
    const item = places.findIndex(({ from, to }, i) => this.picked()[i]?.from !== from || this.picked()[i]?.to !== to);
    if (item >= 0) this.picked.update((all) => replace(all, item, { ...places[item]!, text: '' }));
  }
}

@Component({
  selector: 'app-sort-part',
  imports: [Icon],
  template: `
    <div class="groups">
      @for (group of groups(); track group.name) {
        <div class="grp" [class.ready]="selected() !== null" (dragover)="$event.preventDefault()" (drop)="drop(group.name, $event)">
          <button type="button" class="grp-name" [disabled]="!!marks() || selected() === null" (click)="put(group.name)" [attr.aria-label]="'Poner en ' + group.name">{{ group.name }}</button>
          @for (word of placed().get(group.name); track word) {
            @let result = mark(word);
            <button type="button" class="tok" [class.good-m]="result?.ok" [class.bad-m]="result && !result.ok" [disabled]="!!result" (click)="take(word)" [lang]="lang()">
              {{ words()[word] }}@if (result && !result.ok) { <span class="goes">→ {{ result.answer }}</span> }
            </button>
          }
        </div>
      }
    </div>
    @if (waiting().length) {
      <div class="bank" role="group" aria-label="Palabras">
        @for (word of waiting(); track word) {
          <button type="button" class="tok" [class.bad-m]="!!marks()" [attr.aria-pressed]="selected() === word" [disabled]="!!marks()" draggable="true" (dragstart)="selected.set(word)" (click)="pick(word)" [lang]="lang()">
            @if (content().speak) { <app-icon [path]="icons.listen" /> }{{ words()[word] }}@if (mark(word); as result) { <span class="goes">→ {{ result.answer }}</span> }
          </button>
        }
      </div>
    }
  `,
  providers: [provide(() => SortPart)],
  host: { class: 'part' },
})
export class SortPart extends ExercisePart implements OnInit {
  readonly content = input.required<Of<'clasificar'>>();
  protected readonly groups = computed(() => Object.entries(this.content().groups).map(([name, words]) => ({ name, words })));
  protected readonly words = computed(() => this.groups().flatMap(({ words }) => words));
  private readonly right = computed(() => this.groups().flatMap(({ name, words }) => words.map(() => name)));
  private readonly order = signal<number[]>([]);
  private readonly where = signal<string[]>([]);
  readonly answers = this.where;
  protected readonly selected = signal<number | null>(null);
  protected readonly waiting = computed(() => this.order().filter((word) => !this.where()[word]));
  protected readonly placed = computed(() => new Map(this.groups().map(({ name }) => [name, this.order().filter((word) => this.where()[word] === name)])));

  ngOnInit() {
    this.order.set(shuffled([...this.words().keys()]));
    this.where.set(this.words().map(() => ''));
  }
  protected pick(word: number) {
    this.selected.update((now) => (now === word ? null : word));
    if (this.content().speak && this.selected() !== null) void this.media.play([word]);
  }
  protected put(group: string) {
    const word = this.selected();
    if (word === null) return;
    this.where.update((all) => replace(all, word, group));
    this.selected.set(null);
  }
  protected drop(group: string, event: Event) {
    event.preventDefault();
    this.put(group);
  }
  protected take(word: number) {
    this.where.update((all) => replace(all, word, ''));
  }
  /** Puts a word in its group. */
  hint() {
    const word = this.selected() ?? this.order().find((one) => this.where()[one] !== this.right()[one]);
    if (word === undefined) return;
    this.selected.set(word);
    this.put(this.right()[word]!);
  }
}

@Component({
  selector: 'app-dictation-part',
  imports: [Icon],
  template: `
    <ol class="ex-items">
      @for (item of content().items; track i; let i = $index) {
        @let result = mark(i);
        <li class="stack">
          <div class="row">
            <button type="button" class="big-play" [class.sounding]="media.playing() === i" [attr.aria-label]="'Escuchar la frase ' + (i + 1)" (click)="media.play([i])"><app-icon [path]="icons.play" /></button>
            <button type="button" class="option" (click)="media.play([i], 0.75)">Más despacio</button>
          </div>
          @if (result) {
            <p class="sentence" [lang]="lang()">@for (word of result.words; track $index) {<span [class.good-text]="word.ok" [class.missed-word]="!word.ok">{{ word.word }}</span>{{ ' ' }}}</p>
            @if (!result.ok) { <p>Has escrito: <span [lang]="lang()">{{ written()[i] || 'nada' }}</span></p> }
            @if (item.why) { <p class="item-why">{{ item.why }}</p> }
          } @else {
            <label class="field"><span>Escribe lo que oyes</span>
              <input type="text" [value]="written()[i]" maxlength="1000" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" [lang]="lang()" (input)="write(i, $any($event.target).value)" /></label>
          }
        </li>
      }
    </ol>
  `,
  providers: [provide(() => DictationPart)],
  host: { class: 'part' },
})
export class DictationPart extends ExercisePart implements OnInit {
  readonly content = input.required<Of<'dictado'>>();
  protected readonly written = signal<string[]>([]);
  readonly answers = this.written;

  ngOnInit() {
    this.written.set(this.content().items.map(() => ''));
  }
  protected write(item: number, text: string) {
    this.written.update((all) => replace(all, item, text));
  }
  /** Writes the next word. */
  hint() {
    const { items } = this.content();
    const bare = (text: string) => text.toLocaleLowerCase().replace(/[^\p{L}\p{N}' ]/gu, '').trim();
    const item = items.findIndex(({ text }, i) => bare(text) !== bare(this.written()[i]!));
    if (item < 0) return;
    const words = items[item]!.text.split(' ');
    const now = this.written()[item]!.trim().split(/\s+/);
    let right = 0;
    while (right < now.length && right < words.length && bare(now[right]!) === bare(words[right]!)) right++;
    this.write(item, `${words.slice(0, right + 1).join(' ')} `);
  }
}

@Component({
  selector: 'app-talk-part',
  imports: [Icon],
  template: `
    @if (!started()) {
      <button type="button" class="primary start" (click)="begin()"><app-icon [path]="icons.play" />Empezar la conversación</button>
    }
    @for (turn of shown(); track $index) {
      @if (turn.you === undefined) {
        <div class="bub" [lang]="lang()"><span>{{ turn.app }}</span>
          <button type="button" class="round" [attr.aria-label]="'Escuchar: ' + turn.app" (click)="media.play([$index])">▶</button></div>
      } @else {
        @let n = number($index);
        @let result = mark(n);
        @if (said()[n]; as text) {
          <div class="bub me"><span [lang]="lang()">{{ text }}</span>
            @if (result) {
              <span class="keys">@for (word of result.words; track $index) { <span [class.good-text]="word.ok" [class.missed-word]="!word.ok">{{ word.ok ? '✓' : '✕' }} {{ word.word }}</span> }</span>
            }
          </div>
        }
        @if (result) {
          @if (!result.ok || !said()[n]) { <p class="mine">Podías decir: <strong class="fix" [lang]="lang()">{{ turn.you }}</strong></p> }
        }
      }
    }
    @if (!marks()) {
      @if (asked(); as turn) {
        <div class="ask">
          <p class="sentence">{{ turn.ask }}</p>
          @if (peek()) { <p [lang]="lang()"><strong>{{ turn.you }}</strong></p> }
          <button type="button" class="big-play" [class.sounding]="media.state() === 'listening'" [attr.aria-label]="media.state() ? 'Parar' : 'Contestar en voz alta'" [disabled]="media.state() === 'thinking'" (click)="speak()"><app-icon [path]="icons.voice" /></button>
          <span class="hint" role="status">{{ media.state() === 'listening' ? 'Te escucho…' : media.state() === 'thinking' ? 'Un momento…' : 'Púlsalo y contesta' }}</span>
          <form class="row" (submit)="write($event)">
            <input name="text" type="text" class="grow" aria-label="O escríbelo" placeholder="O escríbelo" maxlength="500" autocomplete="off" spellcheck="false" [lang]="lang()" />
            <button>Enviar</button>
          </form>
        </div>
      }
      @if (last() >= 0) { <button type="button" class="link start" (click)="again()">Repetir mi última respuesta</button> }
    }
  `,
  providers: [provide(() => TalkPart)],
  host: { class: 'part talk-part' },
})
export class TalkPart extends ExercisePart implements OnInit {
  readonly content = input.required<Of<'hablar'>>();
  protected readonly started = signal(false);
  /** What the person said in each of their turns. */
  protected readonly said = signal<string[]>([]);
  readonly answers = this.said;
  protected readonly peek = signal(false);
  private readonly mine = computed(() => this.content().turns.flatMap((turn, i) => (turn.you === undefined ? [] : [i])));
  /** The person's turn that waits for an answer; the number of turns when there is none left. */
  private readonly at = computed(() => {
    const waiting = this.said().indexOf('');
    return waiting < 0 ? this.content().turns.length : this.mine()[waiting]!;
  });
  protected readonly shown = computed(() => (this.marks() ? this.content().turns : this.started() ? this.content().turns.slice(0, this.at()) : []));
  protected readonly asked = computed(() => {
    const turn = this.started() ? this.content().turns[this.at()] : undefined;
    return turn?.you === undefined ? null : turn;
  });
  protected readonly last = computed(() => this.said().map(Boolean).lastIndexOf(true));

  ngOnInit() {
    this.said.set(this.mine().map(() => ''));
  }
  protected number(turn: number) {
    return this.mine().indexOf(turn);
  }
  /** Says what the app has to say before the person's turn. */
  private lead() {
    const until = this.at();
    const from = this.mine().filter((turn) => turn < until).at(-1) ?? -1;
    const clips = Array.from({ length: until - from - 1 }, (_, i) => from + 1 + i);
    if (clips.length) void this.media.play(clips);
  }
  protected begin() {
    this.started.set(true);
    this.lead();
  }
  protected async speak() {
    if (this.media.state()) return this.media.stop();
    const heard = await this.media.listen({}, this.asked()!.you.split(' ').length);
    if (heard) this.answer(heard.heard);
  }
  protected write(event: Event) {
    event.preventDefault();
    const text = String(new FormData(event.target as HTMLFormElement).get('text')).trim();
    if (text) this.answer(text);
  }
  private answer(text: string) {
    this.said.update((all) => replace(all, all.indexOf(''), text));
    this.peek.set(false);
    this.lead();
  }
  protected again() {
    this.media.stop();
    this.said.update((all) => replace(all, this.last(), ''));
  }
  /** Shows what could be said. */
  hint() {
    if (this.started()) this.peek.set(true);
    else this.begin();
  }
}

