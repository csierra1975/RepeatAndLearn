import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { Session } from './api';

const signedIn: CanActivateFn = async () => {
  const router = inject(Router);
  return (await inject(Session).load()) || router.parseUrl('/entrar');
};

/** Comes from an assistant: whoever has to sign in returns here afterwards. */
const connecting: CanActivateFn = async (_route, { url }) => {
  const router = inject(Router);
  return (await inject(Session).load()) || router.createUrlTree(['/entrar'], { queryParams: { volver: url } });
};

const grammar: CanActivateFn = async () => {
  const session = inject(Session);
  const router = inject(Router);
  return ((await session.load()) && !!session.grammar()) || router.parseUrl('/');
};

const admin: CanActivateFn = async () => {
  const session = inject(Session);
  const router = inject(Router);
  return ((await session.load()) && !!session.profile()?.admin) || router.parseUrl('/');
};

const signedOut: CanActivateFn = async () => {
  const router = inject(Router);
  return (await inject(Session).load()) ? router.parseUrl('/') : true;
};

/** Pages anybody can read; the account is loaded, if there is one, so the footer has its links. */
const anybody: CanActivateFn = async () => {
  await inject(Session).load().catch(() => {});
  return true;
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
    path: 'confirmar',
    title: 'Confirmar la cuenta · RepeatAndLearn',
    loadComponent: () => import('./pages/confirm').then((m) => m.ConfirmPage),
  },
  {
    path: 'conectar',
    data: { footer: false, nav: false },
    title: 'Conectar un asistente · RepeatAndLearn',
    canActivate: [connecting],
    loadComponent: () => import('./pages/connect').then((m) => m.ConnectPage),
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
      { path: 'pdf/:tipo/:id', data: { footer: false, nav: false }, title: 'Exportar a PDF · RepeatAndLearn', loadComponent: () => import('./pages/pdf').then((m) => m.PdfPage) },
      { path: 'progreso', title: 'Mi progreso · RepeatAndLearn', loadComponent: () => import('./pages/my-progress').then((m) => m.MyProgressPage) },
      { path: 'grupos', title: 'Grupos · RepeatAndLearn', loadComponent: () => import('./pages/groups').then((m) => m.GroupsPage) },
      { path: 'grupos/:id', title: 'Grupo · RepeatAndLearn', loadComponent: () => import('./pages/group').then((m) => m.GroupPage) },
      { path: 'repaso', title: 'Repaso de hoy · RepeatAndLearn', loadComponent: () => import('./pages/review').then((m) => m.ReviewPage) },
      { path: 'libros', title: 'Biblioteca · RepeatAndLearn', loadComponent: () => import('./pages/books').then((m) => m.BooksPage) },
      { path: 'libros/:id/elegir', title: 'Elegir modo · RepeatAndLearn', loadComponent: () => import('./pages/choose').then((m) => m.ChoosePage) },
      { path: 'libros/:id/oido', data: { footer: false }, title: 'Oído · RepeatAndLearn', loadComponent: () => import('./pages/ear').then((m) => m.EarPage) },
      { path: 'libros/:id/variaciones', data: { footer: false }, title: 'Variaciones · RepeatAndLearn', loadComponent: () => import('./pages/variations').then((m) => m.VariationsPage) },
      { path: 'libros/:id/variaciones/estadisticas', data: { mode: 'variaciones' }, title: 'Estadísticas de Variaciones · RepeatAndLearn', loadComponent: () => import('./pages/ear-stats').then((m) => m.EarStatsPage) },
      { path: 'libros/:id/conversacion', data: { footer: false }, title: 'Conversación · RepeatAndLearn', loadComponent: () => import('./pages/conversation').then((m) => m.ConversationPage) },
      { path: 'libros/:id/conversacion/estadisticas', data: { mode: 'conversacion' }, title: 'Estadísticas de Conversación · RepeatAndLearn', loadComponent: () => import('./pages/ear-stats').then((m) => m.EarStatsPage) },
      { path: 'libros/:id/oido/estadisticas', data: { mode: 'oido' }, title: 'Estadísticas de Oído · RepeatAndLearn', loadComponent: () => import('./pages/ear-stats').then((m) => m.EarStatsPage) },
      { path: 'aprendizajes/nuevo', title: 'Nuevo aprendizaje · RepeatAndLearn', loadComponent: courseForm },
      { path: 'aprendizajes/:id/editar', title: 'Cambiar el aprendizaje · RepeatAndLearn', loadComponent: courseForm },
      { path: 'aprendizajes/:id/estadisticas', title: 'Estadísticas · RepeatAndLearn', loadComponent: () => import('./pages/course-stats').then((m) => m.CourseStatsPage) },
      { path: 'aprendizajes/:id/anadir/:tipo', title: 'Añadir al aprendizaje · RepeatAndLearn', loadComponent: () => import('./pages/course-add').then((m) => m.CourseAddPage) },
      { path: 'aprendizajes/:id/tarjetas', data: { footer: false }, title: 'Tarjetas · RepeatAndLearn', loadComponent: () => import('./pages/course-study').then((m) => m.CourseStudyPage) },
      { path: 'aprendizajes/:id/guia', data: { footer: false, scope: 'courses' }, title: 'Guía de estudio · RepeatAndLearn', loadComponent: () => import('./pages/study-guide').then((m) => m.StudyGuidePage),
        canDeactivate: [(page: { canLeave(): boolean | Promise<boolean> }) => page.canLeave()] },
      { path: 'grupos/:id/guia', data: { footer: false, scope: 'groups' }, title: 'Guía de estudio · RepeatAndLearn', loadComponent: () => import('./pages/study-guide').then((m) => m.StudyGuidePage),
        canDeactivate: [(page: { canLeave(): boolean | Promise<boolean> }) => page.canLeave()] },
      { path: 'aprendizajes/:id', title: 'Aprendizaje · RepeatAndLearn', loadComponent: () => import('./pages/course').then((m) => m.CoursePage) },
      { path: 'fichas', title: 'Fichas · RepeatAndLearn', loadComponent: () => import('./pages/cards').then((m) => m.CardsPage) },
      { path: 'fichas/:id', title: 'Ficha · RepeatAndLearn', loadComponent: () => import('./pages/card').then((m) => m.CardPage) },
      { path: 'cuaderno', title: 'Mi cuaderno · RepeatAndLearn', loadComponent: () => import('./pages/notebook').then((m) => m.NotebookPage) },
      { path: 'cuaderno/practicar/:mezcla', data: { footer: false }, title: 'Practicar · RepeatAndLearn', loadComponent: () => import('./pages/practice').then((m) => m.PracticePage) },
      { path: 'market/:id', title: 'Market · RepeatAndLearn', loadComponent: () => import('./pages/market-book').then((m) => m.MarketBookPage) },
      { path: 'admin', canActivate: [admin], title: 'Administración · RepeatAndLearn', loadComponent: () => import('./pages/admin').then((m) => m.AdminPage) },
      // The address in the emails sent before there was an administration.
      { path: 'denuncias', redirectTo: () => inject(Router).parseUrl('/admin?ver=denuncias') },
      { path: 'libros/nuevo', title: 'Nueva lista de frases · RepeatAndLearn', loadComponent: () => import('./pages/new-book').then((m) => m.NewBookPage) },
      { path: 'libros/:id/editar', title: 'Lista de frases · RepeatAndLearn', loadComponent: () => import('./pages/book').then((m) => m.BookPage),
        canDeactivate: [(page: { canLeave(): boolean | Promise<boolean> }) => page.canLeave()] },
      { path: 'libros/:id/anadir', redirectTo: 'libros/:id/editar' },
      { path: 'libros/:id/estadisticas', title: 'Estadísticas · RepeatAndLearn', loadComponent: () => import('./pages/stats').then((m) => m.StatsPage) },
      { path: 'libros/:id/progreso', redirectTo: 'libros/:id/estadisticas' },
      { path: 'libros/:id', data: { footer: false }, title: 'Practicar · RepeatAndLearn', loadComponent: () => import('./pages/practice').then((m) => m.PracticePage) },
      { path: 'actividades', pathMatch: 'full', redirectTo: () => inject(Router).parseUrl('/libros?ver=actividades') },
      { path: 'actividades/nueva', title: 'Crear una actividad · RepeatAndLearn', loadComponent: () => import('./pages/activity-new').then((m) => m.ActivityNewPage) },
      { path: 'actividades/:id', title: 'Actividad · RepeatAndLearn', loadComponent: () => import('./pages/activity').then((m) => m.ActivityPage) },
      { path: 'actividades/:id/hacer', data: { footer: false }, title: 'Actividad · RepeatAndLearn', loadComponent: () => import('./pages/activity-do').then((m) => m.ActivityDoPage) },
      { path: 'actividades/:id/editar', title: 'Editar la actividad · RepeatAndLearn', loadComponent: () => import('./pages/activity-edit').then((m) => m.ActivityEditPage) },
      { path: 'actividades/:id/ejercicios/:ejercicio', title: 'Editar un ejercicio · RepeatAndLearn', loadComponent: () => import('./pages/exercise-edit').then((m) => m.ExerciseEditPage),
        canDeactivate: [(page: { canLeave(): boolean | Promise<boolean> }) => page.canLeave()] },
      { path: 'gramatica', canActivate: [grammar], title: 'Gramática · RepeatAndLearn', loadComponent: () => import('./pages/grammar').then((m) => m.GrammarPage) },
      { path: 'gramatica/irregulares', canActivate: [grammar], title: 'Verbos irregulares · RepeatAndLearn', loadComponent: () => import('./pages/grammar-verbs').then((m) => m.GrammarVerbsPage) },
      { path: 'gramatica/fonetica/:sonido', canActivate: [grammar], title: 'Fonética · RepeatAndLearn', loadComponent: () => import('./pages/grammar-sound').then((m) => m.GrammarSoundPage) },
      { path: 'gramatica/:tema', canActivate: [grammar], title: 'Gramática · RepeatAndLearn', loadComponent: () => import('./pages/grammar-topic').then((m) => m.GrammarTopicPage) },
      { path: 'cuenta', title: 'Mi cuenta · RepeatAndLearn', loadComponent: () => import('./pages/account').then((m) => m.AccountPage) },
    ],
  },
  // After the group above, which has the page for «/».
  {
    path: '',
    canActivateChild: [anybody],
    children: [
      { path: 'aviso-legal', title: 'Aviso legal · RepeatAndLearn', loadComponent: () => import('./pages/legal').then((m) => m.LegalNoticePage) },
      { path: 'privacidad', title: 'Privacidad · RepeatAndLearn', loadComponent: () => import('./pages/legal').then((m) => m.PrivacyPage) },
      { path: 'cookies', title: 'Cookies · RepeatAndLearn', loadComponent: () => import('./pages/legal').then((m) => m.CookiesPage) },
      { path: 'condiciones', title: 'Condiciones de uso · RepeatAndLearn', loadComponent: () => import('./pages/legal').then((m) => m.TermsPage) },
      { path: 'contacto', title: 'Contacto · RepeatAndLearn', loadComponent: () => import('./pages/about').then((m) => m.ContactPage) },
      { path: 'creditos', title: 'Créditos y licencias · RepeatAndLearn', loadComponent: () => import('./pages/about').then((m) => m.CreditsPage) },
      { path: 'como-funciona', title: 'Qué puedes hacer · RepeatAndLearn', loadComponent: () => import('./pages/guide').then((m) => m.GuidePage) },
      { path: 'como-funciona/biblioteca', data: { way: 'biblioteca' }, title: 'Practicar ya · RepeatAndLearn', loadComponent: () => import('./pages/guide-way').then((m) => m.GuideWayPage) },
      { path: 'como-funciona/frases', data: { way: 'frases' }, title: 'Usar tus propias frases · RepeatAndLearn', loadComponent: () => import('./pages/guide-way').then((m) => m.GuideWayPage) },
      { path: 'como-funciona/aprendizaje', data: { way: 'aprendizaje' }, title: 'Crear un aprendizaje · RepeatAndLearn', loadComponent: () => import('./pages/guide-way').then((m) => m.GuideWayPage) },
      { path: 'como-funciona/grupo', data: { way: 'grupo' }, title: 'Aprender en grupo · RepeatAndLearn', loadComponent: () => import('./pages/guide-way').then((m) => m.GuideWayPage) },
    ],
  },
  { path: '**', redirectTo: '' },
];
