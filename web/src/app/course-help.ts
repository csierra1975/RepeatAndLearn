import { Component } from '@angular/core';
import { Help } from './help';

/** What an aprendizaje is, where they are chosen and where they are created. Closing it in one closes it in both. */
@Component({
  selector: 'app-course-help',
  imports: [Help],
  template: `
    <app-help name="aprendizaje" heading="Qué es un aprendizaje">
      <p>Un aprendizaje es tu plan para un idioma: reúne frases, situaciones, actividades, fichas y expresiones.</p>
      <ul>
        <li><strong>Puedes tener varios:</strong> uno por idioma, o varios del mismo con distinto tema o nivel, como «Inglés para viajar» e «Inglés para el trabajo».</li>
        <li><strong>Lo que practicas cuenta en todos</strong> los aprendizajes del mismo idioma que lo tengan.</li>
        <li><strong>Mi cuaderno es de cada idioma:</strong> tus notas, vocabulario y favoritas, y también el repaso de hoy, son los mismos en todos los aprendizajes de ese idioma.</li>
      </ul>
    </app-help>
  `,
})
export class CourseHelp {}
