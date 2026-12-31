import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { ErrorHandler, Injectable } from '@angular/core';
import { tap } from 'rxjs';
import { reportError, track } from './telemetry';
import { answered, refused } from './usage-rules';

/** Counts, from the answers of the server, what is done with the web. */
export const usageInterceptor: HttpInterceptorFn = (request, next) =>
  next(request).pipe(
    tap({
      next: (response) => {
        if (!(response instanceof HttpResponse)) return;
        const found = answered(request.method, request.urlWithParams, request.body, response.body);
        if (found) track(found.event, found.data);
      },
      error: (error: HttpErrorResponse) => {
        const found = refused(request.method, request.url, error.status, error.error?.message ?? '', request.body);
        if (found) track(found.event, found.data);
      },
    }),
  );

/** What nobody caught, in the code or in the window. The failures of the server are already noted there. */
@Injectable()
export class ReportingErrorHandler implements ErrorHandler {
  handleError(error: unknown) {
    console.error(error);
    if (!(error instanceof HttpErrorResponse)) reportError(error);
  }
}
