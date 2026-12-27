/** The part of the application an address belongs to, as the path of its button in the menu; '' when it is in none. */
export function sectionOf(url: string): string {
  const [path = '', query = ''] = url.split('#')[0]!.split('?');
  // What is opened from an aprendizaje hangs from Inicio, where the aprendizajes are.
  if (path === '/' || path === '/progreso' || path.startsWith('/aprendizajes') || (path.startsWith('/libros/') && new URLSearchParams(query).has('aprendizaje'))) return '/';
  if (path === '/cuaderno/practicar/repaso') return '/repaso';
  if (path.startsWith('/market') || path.startsWith('/actividades') || path.startsWith('/fichas')) return '/libros';
  if (path === '/denuncias' || path === '/admin') return '/cuenta';
  const first = `/${path.split('/')[1]}`;
  return ['/libros', '/grupos', '/repaso', '/cuaderno', '/gramatica', '/cuenta'].includes(first) ? first : '';
}
