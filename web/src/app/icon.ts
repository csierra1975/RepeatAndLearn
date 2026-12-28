import { Component, input } from '@angular/core';

export const ICONS = {
  help: 'M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2M12 17.5v.01M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z',
  stats: 'M4 20h16M7 16v-5M12 16V5M17 16V9',
  mode: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  edit: 'M4 20h4L19 9l-4-4L4 16z',
  listen: 'M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H4zM17 14h3v6h-3z',
  voice: 'M9 4a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3',
  ordered: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  random: 'M3 7h4l10 10h4M3 17h4L17 7h4M18 4l3 3-3 3M18 14l3 3-3 3',
  review: 'M4 12a8 8 0 1 1 3 6M4 20v-5h5',
  languages: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4',
  translations: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  phonetics: 'M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6',
  account: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20a8 8 0 0 1 16 0',
  exit: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
  grade: 'M5 12l5 5L20 7',
  market: 'M4 10v10h16V10M3 10l2-6h14l2 6zM10 20v-5h4v5',
  book: 'M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14',
  talk: 'M4 5h12v8H9l-4 3v-3H4zM19 9h1v8h-1v3l-4-3h-4',
  go: 'M9 5l7 7-7 7',
  gaps: 'M3 17h5M16 17h5M10 17h4M4 7h16M4 12h9',
  match: 'M4 6h.01M4 12h.01M4 18h.01M20 6h.01M20 12h.01M20 18h.01M7 6l10 6M7 12l10 6M7 18L17 6',
  order: 'M4 7h13M14 4l3 3-3 3M20 17H7M10 14l-3 3 3 3',
  transform: 'M4 12a8 8 0 0 1 14-5M18 3v4h-4M20 12a8 8 0 0 1-14 5M6 21v-4h4',
  sort: 'M3 13h5v7H3zM9.5 13h5v7h-5zM16 13h5v7h-5zM12 3v6M9 6l3 3 3-3',
  choose: 'M4 6h.01M4 12h.01M4 18h.01M9 6h11M9 12h11M9 18h11',
  hint: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z',
  cross: 'M6 6l12 12M18 6L6 18',
  up: 'M6 15l6-6 6 6',
  down: 'M6 9l6 6 6-6',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4',
  download: 'M12 4v11M7 11l5 5 5-5M4 20h16',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  plus: 'M12 5v14M5 12h14',
  play: 'M7 4l13 8-13 8z',
  dictionary: 'M19 17V3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12v-4H7a2 2 0 0 0-2 2M9.5 13l2.7-7 2.7 7M10.4 10.8h3.6',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5',
  library: 'M5 4h5v16H5zM10 4h4v16h-4zM15 5l4-1 3 15-4 1z',
  group: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20c0-4 3-6 7-6s7 2 7 6M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.4c2.5.7 4 2.5 4 5.6',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4',
  mail: 'M3 6h18v12H3zM3 7l9 6 9-6',
  share: 'M12 15V4M8 8l4-4 4 4M5 13v7h14v-7',
  phrases: 'M4 5h16v11H11l-4 4v-4H4z',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
};

/** One of the drawings above, in the colour of the text beside it. */
@Component({
  selector: 'app-icon',
  template: `
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path [attr.d]="path()" />
    </svg>
  `,
  styles: `:host { display: contents; } svg { flex: none; }`,
})
export class Icon {
  readonly path = input.required<string>();
}
