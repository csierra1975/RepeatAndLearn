import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GuideMap } from '../guide-map';
import { ICONS, Icon } from '../icon';

/** What can be done with the application, drawn. Anybody can read it, with or without an account. */
@Component({
  imports: [GuideMap, Icon, RouterLink],
  template: `
    <div class="page guide">
      <a class="button go-back" routerLink="/">Volver al inicio</a>
      <div>
        <h1>¿Qué puedes hacer?</h1>
        <p class="lead">Hay cuatro caminos y todos llevan a practicar. Empieza por el que quieras: se pueden combinar.</p>
      </div>
      <app-guide-map />
      <section class="panel stack" aria-labelledby="phrase-title">
        <h2 id="phrase-title">Así se practica una frase</h2>
        <ol class="guide-phrase">
          <li><span class="g-dot"><app-icon [path]="icons.listen" /></span><p><span class="hint">Oyes</span><strong>¿Dónde está la estación?</strong></p></li>
          <li class="you"><span class="g-dot"><app-icon [path]="icons.voice" /></span><p><span class="hint">La dices tú en el idioma que aprendes</span><strong>Tienes unos segundos</strong></p></li>
          <li><span class="g-dot"><app-icon [path]="icons.grade" /></span><p><span class="hint">Comparas</span><strong lang="en">Where is the station?</strong></p></li>
        </ol>
      </section>
    </div>
  `,
})
export class GuidePage {
  protected readonly icons = ICONS;
}
