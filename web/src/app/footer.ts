import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Session } from './api';

interface FooterLink {
  path: string;
  name: string;
}

const LEGAL: FooterLink[] = [
  { path: '/aviso-legal', name: 'Aviso legal' },
  { path: '/privacidad', name: 'Privacidad' },
  { path: '/cookies', name: 'Cookies' },
  { path: '/condiciones', name: 'Condiciones de uso' },
];
const CONTACT: FooterLink = { path: '/contacto', name: 'Contacto' };

/** The foot of every page: the whole of it with an account, one line without. */
@Component({
  selector: 'app-footer',
  imports: [RouterLink],
  template: `
    <footer class="footer">
      @if (session.profile()) {
        <div class="footer-columns">
          <div class="footer-about">
            <span class="brand">RepeatAndLearn</span>
            <p>Repite la frase y aprende.</p>
          </div>
          @for (group of groups(); track group.title) {
            <nav [attr.aria-label]="group.title">
              <h2>{{ group.title }}</h2>
              <ul>
                @for (link of group.links; track link.path) {
                  <li><a [routerLink]="link.path">{{ link.name }}</a></li>
                }
              </ul>
            </nav>
          }
        </div>
        <div class="footer-end">
          <span>© {{ year }} RepeatAndLearn</span>
          <span>Solo usamos cookies necesarias. Sin publicidad ni seguimiento.</span>
        </div>
      } @else {
        <nav class="footer-line" aria-label="Legal y contacto">
          @for (link of brief; track link.path) {
            <a [routerLink]="link.path">{{ link.name }}</a>
          }
        </nav>
      }
    </footer>
  `,
})
export class Footer {
  protected readonly session = inject(Session);
  protected readonly year = new Date().getFullYear();
  protected readonly brief = [...LEGAL, CONTACT];
  protected readonly groups = computed(() => [
    {
      title: 'Aplicación',
      links: [
        { path: '/', name: 'Inicio' },
        { path: '/libros', name: 'Biblioteca' },
        { path: '/repaso', name: 'Repaso' },
        { path: '/cuaderno', name: 'Mi cuaderno' },
        ...(this.session.grammar() ? [{ path: '/gramatica', name: 'Gramática' }] : []),
        { path: '/cuenta', name: 'Mi cuenta' },
      ],
    },
    {
      title: 'Ayuda',
      links: [{ path: '/como-funciona', name: 'Cómo funciona' }, CONTACT, { path: '/creditos', name: 'Créditos y licencias' }],
    },
    { title: 'Legal', links: LEGAL },
  ]);
}
