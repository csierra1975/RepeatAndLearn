import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withRouterConfig, withViewTransitions } from '@angular/router';
import { sessionInterceptor } from './api';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding(), withRouterConfig({ canceledNavigationResolution: 'computed' }),
      // A quick cross-fade says that the screen has changed. Browsers without it simply change.
      withViewTransitions({ skipInitialTransition: true })),
    provideHttpClient(withInterceptors([sessionInterceptor])),
  ],
};
