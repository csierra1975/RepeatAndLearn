import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { restoreLook } from './app/look';
import { markMissingFields } from './app/missing-fields';
import { loadTelemetry, reportError } from './app/telemetry';

void loadTelemetry();
restoreLook();
markMissingFields();

bootstrapApplication(App, appConfig).catch((err) => {
  console.error(err);
  reportError(err);
});
