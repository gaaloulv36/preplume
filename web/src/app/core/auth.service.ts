import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';

export interface AuthUser {
  id: string;
  email: string;
}

/** What the app needs from the sign-in provider. Every call rejects when the provider refuses or cannot be reached. */
export interface AuthClient {
  user(): Promise<AuthUser | null>;
  /** A fresh API token, or null when the session has ended. */
  token(): Promise<string | null>;
  /** Leaves the page; the provider sends the browser back to `returnUrl`. */
  signInWithGoogle(returnUrl: string): Promise<void>;
  sendCode(email: string): Promise<void>;
  signInWithCode(email: string, code: string): Promise<void>;
  signOut(): Promise<void>;
}

/** Loads the sign-in provider. Null (the demo build, most tests) means the app has no login. */
export const AUTH_CLIENT = new InjectionToken<(() => Promise<AuthClient>) | null>('AUTH_CLIENT', {
  providedIn: 'root',
  factory: () => null,
});

/** Replace a token this long before it expires, so it cannot lapse on the way to the API. */
const EXPIRY_MARGIN_MS = 60_000;

interface CachedToken {
  value: string;
  expiresAt: number;
}

/** Who is signed in, and the short-lived token that proves it to the API. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly loadClient = inject(AUTH_CLIENT);
  private readonly _user = signal<AuthUser | null>(null);
  private client$: Promise<AuthClient> | null = null;
  private restored: Promise<boolean> | null = null;
  /** Kept after the session ends, to notice when somebody else signs in next. */
  private lastUserId: string | null = null;
  private cached: CachedToken | null = null;
  private fetching: Promise<string | null> | null = null;

  readonly required = this.loadClient !== null;
  readonly user = this._user.asReadonly();
  /** True when pages may load data: somebody is signed in, or this build has no login. */
  readonly ready = computed(() => !this.required || this._user() !== null);

  /** Picks up an existing session once. Rejects when the sign-in service cannot be reached; a later call retries. */
  restore(): Promise<boolean> {
    this.restored ??= this.loadUser().catch(e => {
      this.restored = null;
      throw e;
    });
    return this.restored;
  }

  /** The API token, fetched again shortly before it expires. Null when nobody is signed in. */
  token(): Promise<string | null> {
    if (this.cached && this.cached.expiresAt - EXPIRY_MARGIN_MS > Date.now()) return Promise.resolve(this.cached.value);
    this.fetching ??= this.fetchToken().finally(() => (this.fetching = null));
    return this.fetching;
  }

  /** Drops a token the API refused, unless it was already replaced. */
  discardToken(value: string): void {
    if (this.cached?.value === value) this.cached = null;
  }

  /** The session ended elsewhere (expired, or signed out in another tab). */
  sessionEnded(): void {
    this.cached = null;
    this._user.set(null);
    this.restored = Promise.resolve(false);
  }

  async signInWithGoogle(returnUrl: string): Promise<void> {
    await (await this.client()).signInWithGoogle(returnUrl);
  }

  async sendCode(email: string): Promise<void> {
    await (await this.client()).sendCode(email);
  }

  async signInWithCode(email: string, code: string): Promise<boolean> {
    await (await this.client()).signInWithCode(email, code);
    this.cached = null;
    this.restored = null;
    return this.restore();
  }

  /** Ends the session, then reloads so nothing of this user stays in memory. */
  async signOut(): Promise<void> {
    await (await this.client()).signOut();
    this.leave('/sign-in');
  }

  /** A full page load. Separate so tests can replace it. */
  protected leave(url: string): void {
    window.location.assign(url);
  }

  private client(): Promise<AuthClient> {
    if (!this.loadClient) return Promise.reject(new Error('This build has no login.'));
    this.client$ ??= this.loadClient().catch(e => {
      this.client$ = null;
      throw e;
    });
    return this.client$;
  }

  private async loadUser(): Promise<boolean> {
    const user = await (await this.client()).user();
    if (user && this.lastUserId && user.id !== this.lastUserId) {
      // The previous user's data is still in memory: reload, and stay pending until the page is gone.
      this.leave('/');
      return new Promise<never>(() => undefined);
    }
    if (user) this.lastUserId = user.id;
    this._user.set(user);
    return user !== null;
  }

  private async fetchToken(): Promise<string | null> {
    const value = await (await this.client()).token();
    if (!value) return null;
    const { sub, exp } = readClaims(value);
    const user = this._user();
    if (user && sub !== user.id) {
      // Another tab signed in as somebody else. Start over instead of mixing two people's data.
      this.leave('/');
      return null;
    }
    this.cached = { value, expiresAt: exp * 1000 };
    return value;
  }
}

function readClaims(token: string): { sub: string; exp: number } {
  return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
}
