import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { EnvironmentProviders, Provider } from '@angular/core';
import { DEMO_MODE } from './demo-mode';
import { demoApiInterceptor } from './demo-api.interceptor';

/** Demo build: answer every /api call in the browser instead of hitting a backend. */
export const demoProviders: (Provider | EnvironmentProviders)[] = [
  { provide: DEMO_MODE, useValue: true },
  provideHttpClient(withInterceptors([demoApiInterceptor])),
];
