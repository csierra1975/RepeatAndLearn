import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, inject, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withNavigationErrorHandler, withRouterConfig, withViewTransitions } from '@angular/router';
import { sessionInterceptor } from './api';
import { routes } from './app.routes';
import { NavigationTrouble } from './navigation-trouble';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding(), withRouterConfig({ canceledNavigationResolution: 'computed' }),
      withNavigationErrorHandler(({ url }) => void inject(NavigationTrouble).failed(url)),
      // A quick cross-fade says that the screen has changed. Browsers without it simply change.
      withViewTransitions({ skipInitialTransition: true })),
    provideHttpClient(withInterceptors([sessionInterceptor])),
  ],
};
