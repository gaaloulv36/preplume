import { TestBed } from '@angular/core/testing';
import { AUTH_CLIENT, AuthService } from './auth.service';
import { fakeAuth, fakeToken } from './auth.fixtures';

function service(client: ReturnType<typeof fakeAuth>) {
  TestBed.configureTestingModule({ providers: [{ provide: AUTH_CLIENT, useValue: () => Promise.resolve(client) }] });
  return TestBed.inject(AuthService);
}

describe('AuthService', () => {
  afterEach(() => vi.useRealTimers());

  it('needs no login when no sign-in provider is set (demo)', () => {
    const auth = TestBed.inject(AuthService);
    expect(auth.required).toBe(false);
    expect(auth.ready()).toBe(true);
  });

  it('restores a session once and is ready only then', async () => {
    const client = fakeAuth({ id: 'u1', email: 'a@example.com' });
    const auth = service(client);
    expect(auth.ready()).toBe(false);
    expect(await Promise.all([auth.restore(), auth.restore()])).toEqual([true, true]);
    expect(auth.ready()).toBe(true);
    expect(client.user).toHaveBeenCalledTimes(1);
  });

  it('tries again after the sign-in service was unreachable', async () => {
    const client = fakeAuth({ id: 'u1', email: 'a@example.com' });
    client.user.mockRejectedValueOnce(new Error('offline'));
    const auth = service(client);
    await expect(auth.restore()).rejects.toThrow('offline');
    expect(await auth.restore()).toBe(true);
  });

  it('reuses a token until a minute before it expires, and shares one request', async () => {
    vi.useFakeTimers();
    const client = fakeAuth({ id: 'u1', email: 'a@example.com' });
    client.token.mockImplementation(async () => fakeToken('u1', Date.now() / 1000 + 900));
    const auth = service(client);
    await Promise.all([auth.token(), auth.token()]);
    vi.advanceTimersByTime(800_000);
    await auth.token();
    expect(client.token).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(50_000);
    await auth.token();
    expect(client.token).toHaveBeenCalledTimes(2);
  });

  it('starts over when another tab signed in as somebody else', async () => {
    const client = fakeAuth({ id: 'u1', email: 'a@example.com' });
    client.token.mockResolvedValue(fakeToken('u2'));
    const auth = service(client);
    const leave = vi.spyOn(auth as unknown as { leave(url: string): void }, 'leave').mockReturnValue();
    await auth.restore();
    expect(await auth.token()).toBeNull();
    expect(leave).toHaveBeenCalledWith('/');
  });

  it('reloads when somebody else signs in after the session ended, so no data is carried over', async () => {
    const client = fakeAuth({ id: 'u1', email: 'a@example.com' });
    const auth = service(client);
    const leave = vi.spyOn(auth as unknown as { leave(url: string): void }, 'leave').mockReturnValue();
    await auth.restore();
    auth.sessionEnded();
    client.user.mockResolvedValue({ id: 'u2', email: 'b@example.com' });
    void auth.signInWithCode('b@example.com', '123456');
    await vi.waitFor(() => expect(leave).toHaveBeenCalledWith('/'));
    expect(auth.user()).toBeNull();
  });

  it('reloads the app after signing out, and stays when that fails', async () => {
    const client = fakeAuth({ id: 'u1', email: 'a@example.com' });
    const auth = service(client);
    const leave = vi.spyOn(auth as unknown as { leave(url: string): void }, 'leave').mockReturnValue();
    client.signOut.mockRejectedValueOnce(new Error('offline'));
    await expect(auth.signOut()).rejects.toThrow();
    expect(leave).not.toHaveBeenCalled();
    await auth.signOut();
    expect(leave).toHaveBeenCalledWith('/sign-in');
  });
});
