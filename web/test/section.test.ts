import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sectionOf } from '../src/app/section.ts';

test('every screen of the application belongs to a part of the menu', () => {
  const expected: [string, string][] = [
    ['/', '/'],
    ['/aprendizajes/1', '/'],
    ['/aprendizajes/nuevo', '/'],
    ['/libros/1?aprendizaje=2&pagina=3', '/'],
    ['/libros', '/libros'],
    ['/libros?ver=market', '/libros'],
    ['/libros/1/elegir', '/libros'],
    ['/market/1', '/libros'],
    ['/fichas', '/fichas'],
    ['/fichas/cocina?ver=cocina', '/fichas'],
    ['/repaso', '/repaso'],
    ['/cuaderno/practicar/repaso', '/repaso'],
    ['/cuaderno/practicar/favoritas', '/cuaderno'],
    ['/cuaderno?tab=notas', '/cuaderno'],
    ['/gramatica/present-simple', '/gramatica'],
    ['/cuenta', '/cuenta'],
    ['/denuncias', '/cuenta'],
    ['/admin?ver=libros', '/cuenta'],
    ['/privacidad', ''],
  ];
  for (const [url, section] of expected) assert.equal(sectionOf(url), section, url);
});
