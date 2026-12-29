import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, ErrorHandler, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withRouterConfig, withViewTransitions } from '@angular/router';
import { sessionInterceptor } from './api';
import { routes } from './app.routes';
import { ReportingErrorHandler, usageInterceptor } from './usage';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: ErrorHandler, useClass: ReportingErrorHandler },
    provideRouter(routes, withComponentInputBinding(), withRouterConfig({ canceledNavigationResolution: 'computed' }),
      // A quick cross-fade says that the screen has changed. Browsers without it simply change.
      withViewTransitions({ skipInitialTransition: true })),
    provideHttpClient(withInterceptors([sessionInterceptor, usageInterceptor])),
  ],
};
