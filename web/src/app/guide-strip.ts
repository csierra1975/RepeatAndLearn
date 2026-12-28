import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ICONS, Icon } from './icon';

/** Where creating an aprendizaje is in its three steps, over the form that creates it. */
@Component({
  selector: 'app-guide-strip',
  imports: [Icon, RouterLink],
  template: `
    <section class="guide-strip way-aprendizaje" aria-label="Los pasos">
      <ol class="g-stops">
        @for (stop of stops; track stop.text) {
          <li [class.now]="$first" [attr.aria-current]="$first ? 'step' : null"><span class="g-dot"><app-icon [path]="stop.icon" /></span><span>{{ stop.text }}</span></li>
        }
      </ol>
      <a routerLink="/como-funciona/aprendizaje">Ver los pasos</a>
    </section>
  `,
})
export class GuideStrip {
  protected readonly stops = [
    { icon: ICONS.book, text: 'Idioma y nivel' },
    { icon: ICONS.plus, text: 'Añade lo que quieras' },
    { icon: ICONS.voice, text: 'Practica' },
  ];
}
