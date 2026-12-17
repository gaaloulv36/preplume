import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { fakeAuth, fakeToken } from './auth.fixtures';
import { authInterceptor } from './auth.interceptor';
import { AUTH_CLIENT, AuthService } from './auth.service';

const settle = () => new Promise(resolve => setTimeout(resolve));

describe('authInterceptor', () => {
  let client: ReturnType<typeof fakeAuth>;
  let http: HttpClient;
  let ctrl: HttpTestingController;
  let navigate: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    client = fakeAuth({ id: 'u1', email: 'a@example.com' });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AUTH_CLIENT, useValue: () => Promise.resolve(client) },
      ],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await TestBed.inject(AuthService).restore();
  });

  afterEach(() => ctrl.verify());

  const get = (url: string) => firstValueFrom(http.get(url)).catch((e: HttpErrorResponse) => e.status);

  it('sends the token to the API only', async () => {
    void get('/api/progress');
    void get('https://example.com/x');
    await settle();
    const api = ctrl.expectOne('/api/progress');
    expect(api.request.headers.get('Authorization')).toMatch(/^Bearer h\./);
    api.flush({});
    const other = ctrl.expectOne('https://example.com/x');
    expect(other.request.headers.has('Authorization')).toBe(false);
    other.flush({});
  });

  it('replaces a refused token once and repeats the request', async () => {
    client.token.mockResolvedValueOnce(fakeToken('u1', Date.now() / 1000 + 800));
    const result = get('/api/progress');
    await settle();
    ctrl.expectOne('/api/progress').flush(null, { status: 401, statusText: 'Unauthorized' });
    await settle();
    ctrl.expectOne('/api/progress').flush({ ok: 1 });
    expect(await result).toEqual({ ok: 1 });
    expect(client.token).toHaveBeenCalledTimes(2);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('asks to sign in again when the session has ended', async () => {
    client.token.mockResolvedValue(null);
    expect(await get('/api/progress')).toBe(401);
    expect(navigate).toHaveBeenCalledWith(['/sign-in'], { queryParams: { to: '/' } });
    expect(TestBed.inject(AuthService).ready()).toBe(false);
  });

  it('reports a connection problem without signing the user out', async () => {
    client.token.mockRejectedValue(new Error('offline'));
    expect(await get('/api/progress')).toBe(0);
    expect(navigate).not.toHaveBeenCalled();
    expect(TestBed.inject(AuthService).ready()).toBe(true);
  });
});
