import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter } from '@angular/router';

import { routes } from './app.routes';
import { timeZoneInterceptor } from './core/time-zone.interceptor';
import { demoInterceptors, demoProviders } from './demo/no-demo.providers';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptors([timeZoneInterceptor, ...demoInterceptors])),
    provideRouter(routes),
    ...demoProviders,
  ],
};
