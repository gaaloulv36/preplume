import { HttpInterceptorFn } from '@angular/common/http';
import { EnvironmentProviders, Provider } from '@angular/core';

/** Normal build: no demo providers. Replaced by demo.providers.ts in the `demo` configuration. */
export const demoProviders: (Provider | EnvironmentProviders)[] = [];

export const demoInterceptors: HttpInterceptorFn[] = [];
