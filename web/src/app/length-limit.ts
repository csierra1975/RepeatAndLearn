import { Directive, ElementRef, OnDestroy, OnInit, inject, input, DoCheck } from '@angular/core';

/** The same limits as the server: the sentence as written, and its translations, often longer. */
export const MAX_PHRASE = 300;
export const MAX_TRANSLATION = 400;

/** What is counted: as the server keeps it, without spaces at the ends or repeated. */
export const lengthOf = (value: string) => value.replace(/\s+/g, ' ').trim().length;

export const tooLong = (value: string, max: number) => {
  const over = lengthOf(value) - max;
  return over > 0 ? `Te pasas en ${over} ${over === 1 ? 'carácter' : 'caracteres'}. El máximo es ${max}.` : '';
};

/**
 * Counts what is written in a field under it. Unlike «maxlength», it cuts nothing when pasting: it says how
 * much is over, and the form is not sent until it fits.
 */
@Directive({ selector: 'textarea[appLimit]', host: { '(input)': 'count()' } })
export class LengthLimit implements OnInit, DoCheck, OnDestroy {
  readonly appLimit = input.required<number>();
  private readonly field = inject<ElementRef<HTMLTextAreaElement>>(ElementRef).nativeElement;
  private readonly counter = document.createElement('span');
  private counted?: string;

  ngOnInit() {
    this.counter.className = 'counter';
    this.field.after(this.counter);
  }

  /** The translator and the forms also write in the field. */
  ngDoCheck() {
    if (this.counter.isConnected && this.field.value !== this.counted) this.count();
  }

  ngOnDestroy() {
    this.counter.remove();
  }

  protected count() {
    this.counted = this.field.value;
    const max = this.appLimit();
    const problem = tooLong(this.field.value, max);
    this.counter.textContent = problem || `${lengthOf(this.field.value)} / ${max}`;
    this.counter.classList.toggle('over', !!problem);
    this.field.setCustomValidity(problem);
    this.field.dataset['over'] = problem;
  }
}
