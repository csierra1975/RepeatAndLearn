import { Component, computed, input, output } from '@angular/core';
import { CardWord, bare, nearest } from './card-words';
import { CardDrawing } from './cards-api';

/** What each word shows on the drawing: its name, its number, only a point to press, or nothing. */
export type Marks = 'names' | 'numbers' | 'points';

/** How wide a drawing with names in columns is when they are only numbers. */
const ROOM = 580;

/** The drawing of a ficha with its words on it. Pressing one, or anywhere near it, chooses it. */
@Component({
  selector: 'app-card-picture',
  template: `
    <div class="picture" [class]="marks()" [class.sides]="sides()" [style.aspect-ratio]="ratio()" (click)="press($event)">
      <img [src]="image()" [alt]="name()" />
      <svg [attr.viewBox]="box().join(' ')" aria-hidden="true">
        @if (marks() !== 'points') {
          @for (word of drawing().words; track word.key) {
            @if (word.at; as at) {
              <path class="halo" [attr.d]="lead(word)" /><path [attr.d]="lead(word)" />
              <circle [class.on]="word.key === chosen()" [attr.cx]="at[0]" [attr.cy]="at[1]" r="5" />
            }
          }
        }
      </svg>
      @for (word of drawing().words; track word.key; let i = $index) {
        <button type="button" [class]="'mark ' + (states()[word.key] ?? '')" [class.on]="word.key === chosen()"
          [class.left]="word.side === 'L'" [class.right]="word.side === 'R'" [style.--x.%]="place(word)[0]" [style.--y.%]="place(word)[1]"
          [attr.lang]="showsName(word) ? lang() : null" [attr.aria-label]="showsName(word) ? null : (marks() === 'points' ? 'Punto ' : 'Palabra ') + (i + 1)"
          (click)="$event.stopPropagation(); choose.emit(word)">
          @if (showsName(word)) { {{ short(word.text) }} } @else if (marks() === 'numbers') { {{ i + 1 }} }
        </button>
      }
    </div>
  `,
})
export class CardPicture {
  readonly drawing = input.required<CardDrawing>();
  /** The language of the words. */
  readonly lang = input.required<string>();
  readonly name = input.required<string>();
  readonly marks = input<Marks>('names');
  readonly chosen = input<string | null>(null);
  /** Words shown as right or wrong, with their name, whatever the marks are. */
  readonly states = input<Record<string, 'good' | 'bad'>>({});
  readonly choose = output<CardWord>();

  protected readonly ratio = computed(() => `${this.box()[2]} / ${this.box()[3]}`);
  protected readonly sides = computed(() => this.drawing().words.some((word) => word.side));
  /** Without names there is no need of all the room left for them at the sides. */
  protected readonly box = computed((): CardDrawing['box'] => {
    const [x, y, width, height] = this.drawing().box;
    return this.sides() && this.marks() !== 'names' && width > ROOM ? [x + (width - ROOM) / 2, y, ROOM, height] : [x, y, width, height];
  });
  protected readonly image = computed(() => `fichas/${this.drawing().id}.svg#svgView(viewBox(${this.box().join(',')}))`);
  protected short = (text: string) => bare(text, this.lang());
  protected showsName = (word: CardWord) => this.marks() === 'names' || word.key in this.states();
  protected lead = ({ tag, at }: CardWord) => `M${tag}L${at}`;

  /** In hundredths of the drawing. While looking for a word its mark is on the thing, not where the name would go. */
  protected place(word: CardWord) {
    const [x, y, width, height] = this.box();
    const [left, top] = this.marks() === 'points' ? (word.at ?? word.tag) : word.tag;
    return [((left - x) / width) * 100, ((top - y) / height) * 100];
  }

  protected press(event: MouseEvent) {
    const area = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const [x, y, width, height] = this.box();
    const word = nearest(this.drawing().words, x + ((event.clientX - area.left) / area.width) * width, y + ((event.clientY - area.top) / area.height) * height);
    if (word) this.choose.emit(word);
  }
}
