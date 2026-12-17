import { vi } from 'vitest';
import { AuthUser } from './auth.service';

/** An unsigned token with just the claims the web app reads. */
export function fakeToken(sub: string, exp = Date.now() / 1000 + 900): string {
  return `h.${btoa(JSON.stringify({ sub, exp }))}.s`;
}

/** A sign-in provider with the given session. */
export function fakeAuth(user: AuthUser | null) {
  return {
    user: vi.fn(async (): Promise<AuthUser | null> => user),
    token: vi.fn(async (): Promise<string | null> => (user ? fakeToken(user.id) : null)),
    signInWithGoogle: vi.fn(async (_returnUrl: string) => {}),
    sendCode: vi.fn(async (_email: string) => {}),
    signInWithCode: vi.fn(async (_email: string, _code: string) => {}),
    signOut: vi.fn(async () => {}),
  };
}
