import { ICONS } from './icon';

export type WayId = 'biblioteca' | 'frases' | 'aprendizaje' | 'grupo';

export interface Stop {
  icon: string;
  text: string;
  /** Not made yet: it is shown, but as something to come. */
  soon?: boolean;
}

export interface Way {
  id: WayId;
  icon: string;
  name: string;
  /** What it is for, in the map of all of them. */
  when: string;
  stops: Stop[];
  /** What it is for, at the top of its own page. */
  lead: string;
  /** Where one starts. */
  go: { name: string; link: string; query?: Record<string, string> };
}

/** The ways of using the application. All of them end in practising. */
export const WAYS: Way[] = [
  {
    id: 'biblioteca', icon: ICONS.library, name: 'Practicar ya', when: 'Con situaciones preparadas, como «Hotel y alojamiento».',
    stops: [{ icon: ICONS.library, text: 'Abre la Biblioteca' }, { icon: ICONS.market, text: 'Elige una en Market' }, { icon: ICONS.plus, text: 'Pulsa «Añadir»' }],
    lead: 'Elige algo ya preparado y empieza, sin crear nada.',
    go: { name: 'Elegir una situación', link: '/libros', query: { ver: 'situaciones', de: 'market' } },
  },
  {
    id: 'frases', icon: ICONS.phrases, name: 'Usar tus propias frases', when: 'Las que tú necesitas, en listas o en situaciones.',
    stops: [{ icon: ICONS.edit, text: 'Crea una lista' }, { icon: ICONS.phrases, text: 'Escribe o importa frases' }, { icon: ICONS.languages, text: 'Tradúcelas' }],
    lead: 'Practica lo que de verdad vas a decir.',
    go: { name: 'Crear una lista de frases', link: '/libros/nuevo' },
  },
  {
    id: 'aprendizaje', icon: ICONS.book, name: 'Crear un aprendizaje', when: 'Todo lo que estudias de un idioma, junto.',
    stops: [{ icon: ICONS.book, text: 'Elige idioma y nivel' }, { icon: ICONS.plus, text: 'Añade lo que quieras' }, { icon: ICONS.calendar, text: 'Guía de estudio', soon: true }],
    lead: 'Junta en un sitio todo lo que estudias de un idioma.',
    go: { name: 'Crear un aprendizaje', link: '/aprendizajes/nuevo' },
  },
  {
    id: 'grupo', icon: ICONS.group, name: 'Aprender en grupo', when: 'Con amistades, familia o clase.',
    stops: [{ icon: ICONS.group, text: 'Crea un grupo' }, { icon: ICONS.mail, text: 'Invita a gente' }, { icon: ICONS.share, text: 'Comparte lo tuyo' }],
    lead: 'Compartes lo que estudias y cada persona lo practica.',
    go: { name: 'Ir a Grupos', link: '/grupos' },
  },
];
