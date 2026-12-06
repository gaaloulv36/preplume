import { InjectionToken } from '@angular/core';

/** True only in the public demo build (set by demo.providers.ts). */
export const DEMO_MODE = new InjectionToken<boolean>('DEMO_MODE', { providedIn: 'root', factory: () => false });
