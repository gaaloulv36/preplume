import { HttpInterceptorFn } from '@angular/common/http';
import { EnvironmentProviders, Provider } from '@angular/core';
import { AUTH_CLIENT } from '../core/auth.service';
import { loadNeonAuth } from '../core/neon-auth.client';

/** Normal build: users sign in. The demo has no login, so the sign-in SDK stays out of it. Replaced by demo.providers.ts in the `demo` configuration. */
export const demoProviders: (Provider | EnvironmentProviders)[] = [{ provide: AUTH_CLIENT, useValue: loadNeonAuth }];

export const demoInterceptors: HttpInterceptorFn[] = [];
