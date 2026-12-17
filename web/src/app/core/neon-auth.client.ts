import type { AuthClient } from './auth.service';

interface Reply<T> {
  data: T | null;
  error: { status?: number; message?: string } | null;
}

async function unwrap<T>(call: Promise<Reply<T>>): Promise<T | null> {
  const { data, error } = await call;
  if (error) throw error;
  return data;
}

/** Neon Auth. The address comes from the API, and the SDK loads separately from the rest of the app. */
export async function loadNeonAuth(): Promise<AuthClient> {
  const response = await fetch('/api/config');
  if (!response.ok) throw new Error(`/api/config answered ${response.status}`);
  const { authUrl } = (await response.json()) as { authUrl: string };
  const { createAuthClient } = await import('@neon/auth');
  const neon = createAuthClient(authUrl);

  return {
    async user() {
      const data = await unwrap(neon.getSession());
      return data?.user ? { id: data.user.id, email: data.user.email } : null;
    },
    async token() {
      try {
        return (await unwrap(neon.token()))?.token ?? null;
      } catch (e) {
        if ((e as { status?: number }).status === 401) return null;
        throw e;
      }
    },
    async signInWithGoogle(returnUrl) {
      await unwrap(neon.signIn.social({ provider: 'google', callbackURL: returnUrl, errorCallbackURL: returnUrl }));
    },
    async sendCode(email) {
      await unwrap(neon.emailOtp.sendVerificationOtp({ email, type: 'sign-in' }));
    },
    async signInWithCode(email, code) {
      await unwrap(neon.signIn.emailOtp({ email, otp: code }));
    },
    async signOut() {
      await unwrap(neon.signOut());
    },
  };
}
