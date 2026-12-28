import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { WAYS } from './guide-ways';
import { ICONS, Icon } from './icon';

/** The ways of using the application, each with its steps, and how all of them end in practising. */
@Component({
  selector: 'app-guide-map',
  imports: [Icon, RouterLink],
  template: `
    <div class="guide-map">
      @for (way of ways; track way.id) {
        <section [class]="'lane way-' + way.id" [attr.aria-labelledby]="'way-' + way.id">
          <div class="lane-name">
            <h2 [id]="'way-' + way.id"><a [routerLink]="['/como-funciona', way.id]">{{ way.name }}</a></h2>
            <p class="hint">{{ way.when }}</p>
            <span class="more" aria-hidden="true"><span>Ver los pasos</span><app-icon [path]="icons.go" /></span>
          </div>
          <ol class="g-stops">
            @for (stop of way.stops; track stop.text) {
              <li [class.g-maybe]="stop.soon"><span class="g-dot"><app-icon [path]="stop.icon" /></span>
                <span>{{ stop.text }}@if (stop.soon) { <span class="g-soon">Próximamente</span> }</span></li>
            }
          </ol>
        </section>
      }
      <section class="lanes-end" aria-labelledby="way-end">
        <h2 id="way-end">Practicar</h2>
        <p>Eliges cómo:</p>
        <ul>
          @for (mode of modes; track mode.name) { <li><app-icon [path]="mode.icon" />{{ mode.name }}</li> }
        </ul>
        <span class="g-then"><app-icon [path]="icons.down" /></span>
        <p>Y después:</p>
        <ul>
          @for (next of after; track next.name) { <li class="after"><app-icon [path]="next.icon" />{{ next.name }}</li> }
        </ul>
      </section>
    </div>
  `,
})
export class GuideMap {
  protected readonly icons = ICONS;
  protected readonly ways = WAYS;
  protected readonly modes = [
    { name: 'Repetir', icon: ICONS.voice },
    { name: 'Oído', icon: ICONS.listen },
    { name: 'Conversación', icon: ICONS.talk },
    { name: 'Variaciones', icon: ICONS.random },
  ];
  protected readonly after = [
    { name: 'Repaso', icon: ICONS.review },
    { name: 'Mi progreso', icon: ICONS.stats },
  ];
}
