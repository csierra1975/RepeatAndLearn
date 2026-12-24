import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { Session } from './api';

const signedIn: CanActivateFn = async () => {
  const router = inject(Router);
  return (await inject(Session).load()) || router.parseUrl('/entrar');
};

const grammar: CanActivateFn = async () => {
  const session = inject(Session);
  const router = inject(Router);
  return ((await session.load()) && session.hasGrammar()) || router.parseUrl('/');
};

const signedOut: CanActivateFn = async () => {
  const router = inject(Router);
  return (await inject(Session).load()) ? router.parseUrl('/') : true;
};

const courseForm = () => import('./pages/course-form').then((m) => m.CourseFormPage);

export const routes: Routes = [
  {
    path: 'entrar',
    title: 'Entrar · RepeatAndLearn',
    canActivate: [signedOut],
    loadComponent: () => import('./pages/auth').then((m) => m.AuthPage),
  },
  {
    path: 'olvidada',
    title: 'Recuperar la contraseña · RepeatAndLearn',
    loadComponent: () => import('./pages/forgotten').then((m) => m.ForgottenPage),
  },
  {
    path: 'restablecer',
    title: 'Contraseña nueva · RepeatAndLearn',
    loadComponent: () => import('./pages/reset').then((m) => m.ResetPage),
  },
  {
    path: '',
    canActivateChild: [signedIn],
    children: [
      { path: '', title: 'Inicio · RepeatAndLearn', loadComponent: () => import('./pages/library').then((m) => m.LibraryPage) },
      { path: 'aprendizajes/nuevo', title: 'Nuevo aprendizaje · RepeatAndLearn', loadComponent: courseForm },
      { path: 'aprendizajes/:id/editar', title: 'Cambiar el aprendizaje · RepeatAndLearn', loadComponent: courseForm },
      { path: 'aprendizajes/:id/estadisticas', title: 'Estadísticas · RepeatAndLearn', loadComponent: () => import('./pages/course-stats').then((m) => m.CourseStatsPage) },
      { path: 'aprendizajes/:id', title: 'Aprendizaje · RepeatAndLearn', loadComponent: () => import('./pages/course').then((m) => m.CoursePage) },
      { path: 'cuaderno', title: 'Mi cuaderno · RepeatAndLearn', loadComponent: () => import('./pages/notebook').then((m) => m.NotebookPage) },
      { path: 'cuaderno/practicar/:mezcla', title: 'Practicar · RepeatAndLearn', loadComponent: () => import('./pages/practice').then((m) => m.PracticePage) },
      { path: 'libros/nuevo', title: 'Crear un libro · RepeatAndLearn', loadComponent: () => import('./pages/new-book').then((m) => m.NewBookPage) },
      { path: 'libros/:id/editar', title: 'Libro · RepeatAndLearn', loadComponent: () => import('./pages/book').then((m) => m.BookPage),
        canDeactivate: [(page: { canLeave(): boolean | Promise<boolean> }) => page.canLeave()] },
      { path: 'libros/:id/anadir', redirectTo: 'libros/:id/editar' },
      { path: 'libros/:id/estadisticas', title: 'Estadísticas · RepeatAndLearn', loadComponent: () => import('./pages/stats').then((m) => m.StatsPage) },
      { path: 'libros/:id/progreso', redirectTo: 'libros/:id/estadisticas' },
      { path: 'libros/:id', title: 'Practicar · RepeatAndLearn', loadComponent: () => import('./pages/practice').then((m) => m.PracticePage) },
      { path: 'gramatica', canActivate: [grammar], title: 'Gramática · RepeatAndLearn', loadComponent: () => import('./pages/grammar').then((m) => m.GrammarPage) },
      { path: 'gramatica/irregulares', canActivate: [grammar], title: 'Verbos irregulares · RepeatAndLearn', loadComponent: () => import('./pages/grammar-verbs').then((m) => m.GrammarVerbsPage) },
      { path: 'gramatica/:tema', canActivate: [grammar], title: 'Gramática · RepeatAndLearn', loadComponent: () => import('./pages/grammar-topic').then((m) => m.GrammarTopicPage) },
      { path: 'cuenta', title: 'Mi cuenta · RepeatAndLearn', loadComponent: () => import('./pages/account').then((m) => m.AccountPage) },
    ],
  },
  { path: '**', redirectTo: '' },
];
