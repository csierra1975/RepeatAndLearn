import { Component, ElementRef, OnInit, inject, input, signal } from '@angular/core';

/** A short explanation at the top of a page: open until it is closed on this device, and always there to open again. */
@Component({
  selector: 'app-help',
  template: `
    <details class="help" [open]="open()" (toggle)="toggled($event)">
      <summary>{{ heading() }}</summary>
      <div class="stack">
        <ng-content />
        <button type="button" class="start" (click)="close()">Entendido</button>
      </div>
    </details>
  `,
})
export class Help implements OnInit {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly heading = input.required<string>();
  /** Which explanation this is, to remember that it was closed. */
  readonly name = input.required<string>();
  /** Folded until someone opens it, for explanations that must not push what is practised down. */
  readonly folded = input(false);
  protected readonly open = signal(true);

  ngOnInit() {
    try {
      this.open.set(!this.folded() && localStorage.getItem(`help-${this.name()}`) !== 'closed');
    } catch {
      // Without storage it opens as it comes.
      this.open.set(!this.folded());
    }
  }

  protected toggled(event: Event) {
    this.set((event.target as HTMLDetailsElement).open);
  }

  protected close() {
    this.set(false);
    // The button pressed disappears, so the focus goes to what opens the explanation again.
    this.host.nativeElement.querySelector('summary')!.focus();
  }

  private set(open: boolean) {
    this.open.set(open);
    try {
      // Only what the person has chosen is kept: open is how it comes.
      if (open) localStorage.removeItem(`help-${this.name()}`);
      else localStorage.setItem(`help-${this.name()}`, 'closed');
    } catch {
      // Nothing to remember it in.
    }
  }
}
