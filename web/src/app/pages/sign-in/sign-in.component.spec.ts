import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { NEVER, of, throwError } from 'rxjs';
import { routes } from '../../app.routes';
import { ApiService } from '../../core/api.service';
import { fakeAuth } from '../../core/auth.fixtures';
import { AUTH_CLIENT } from '../../core/auth.service';
import { TRACKS } from '../../core/field.fixtures';
import { FIELD_STORAGE_KEY } from '../../core/field.service';

async function open(url: string, client: ReturnType<typeof fakeAuth>, api: Partial<ApiService> = {}) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter(routes),
      { provide: AUTH_CLIENT, useValue: () => Promise.resolve(client) },
      { provide: ApiService, useValue: { getTracks: () => of(TRACKS), getSettings: () => of({ fieldId: 'software' }), getSections: () => of([]), getDueCards: () => NEVER, getCards: () => NEVER,
        getProgress: () => NEVER, getSessions: () => NEVER, getProblems: () => NEVER, getLessons: () => NEVER, getRewards: () => NEVER, ...api } },
    ],
  });
  const harness = await RouterTestingHarness.create(url);
  const page = () => harness.routeNativeElement as HTMLElement;
  const settle = async () => {
    await new Promise(resolve => setTimeout(resolve));
    await harness.fixture.whenStable();
    harness.detectChanges();
  };
  return {
    page, settle, url: () => TestBed.inject(Router).url,
    async submit(selector: string, value: string) {
      (page().querySelector(selector) as HTMLInputElement).value = value;
      page().querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await settle();
    },
  };
}

describe('Sign-in', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem(FIELD_STORAGE_KEY, 'software');
  });

  it('is where every page leads until somebody signs in', async () => {
    expect((await open('/questions?x=1', fakeAuth(null))).url()).toBe('/sign-in?to=%2Fquestions%3Fx%3D1');
    TestBed.resetTestingModule();
    expect((await open('/welcome', fakeAuth(null))).url()).toBe('/sign-in?to=%2Fwelcome');
  });

  it('goes straight on to the wanted page with an existing session', async () => {
    const app = await open('/sign-in?to=%2Fquestions%3Fx%3D1', fakeAuth({ id: 'u1', email: 'a@example.com' }));
    expect(app.url()).toBe('/questions?x=1');
  });

  it('shows the page, not an error loop, when the sign-in service is down', async () => {
    const client = fakeAuth(null);
    client.user.mockRejectedValue(new Error('offline'));
    const app = await open('/questions', client);
    expect(app.page().tagName.toLowerCase()).toBe('app-sign-in');
  });

  it('signs in with an emailed code and opens the wanted page', async () => {
    const client = fakeAuth({ id: 'u1', email: 'a@example.com' });
    client.user.mockResolvedValueOnce(null);
    const app = await open('/sign-in?to=%2Fquestions', client);
    await app.submit('#email', ' a@example.com ');
    expect(client.sendCode).toHaveBeenCalledWith('a@example.com');
    await app.submit('#code', '123456');
    expect(client.signInWithCode).toHaveBeenCalledWith('a@example.com', '123456');
    expect(app.url()).toBe('/questions');
  });

  const signedIn = () => fakeAuth({ id: 'u1', email: 'a@example.com' });

  it('asks a new user for a field, even when someone else chose one in this browser, and saves it on Continue', async () => {
    const saveSettings = vi.fn((s: { fieldId: string }) => of(s));
    const app = await open('/', signedIn(), { getSettings: () => of({ fieldId: null }), saveSettings });
    expect(app.url()).toBe('/welcome');
    expect(saveSettings).not.toHaveBeenCalled();
    await app.settle();
    app.page().querySelector<HTMLButtonElement>('button.continue')!.click();
    await app.settle();
    expect(saveSettings).toHaveBeenCalledWith({ fieldId: 'software' });
    expect(app.url()).toBe('/');
  });

  it('takes a returning user straight to the dashboard, also in a new browser', async () => {
    localStorage.clear();
    expect((await open('/sign-in', signedIn())).url()).toBe('/');
  });

  it('stays on the picker when the choice cannot be saved', async () => {
    const app = await open('/', signedIn(), { getSettings: () => of({ fieldId: null }), saveSettings: () => throwError(() => new Error('down')) });
    await app.settle();
    app.page().querySelector<HTMLButtonElement>('button.continue')!.click();
    await app.settle();
    expect(app.url()).toBe('/welcome');
    expect(app.page().querySelector('[role=alert]')!.textContent).toContain('Could not save');
  });

  it('does not ask a returning user again after the saved choice failed to load once', async () => {
    const getSettings = vi.fn(() => of<{ fieldId: string | null }>({ fieldId: 'software' }));
    getSettings.mockReturnValueOnce(throwError(() => new Error('down')));
    const app = await open('/', signedIn(), { getSettings });
    await app.settle();
    expect(app.url()).toBe('/');
  });

  it('explains a wrong code and lets the user try again', async () => {
    const client = fakeAuth(null);
    client.signInWithCode.mockRejectedValue({ status: 400 });
    const app = await open('/sign-in', client);
    await app.submit('#email', 'a@example.com');
    await app.submit('#code', '000000');
    expect(app.page().querySelector('[role=alert]')!.textContent).toContain('wrong or has expired');
    expect(app.page().querySelector<HTMLButtonElement>('button[type=submit]')!.disabled).toBe(false);
  });

  it('returns from Google to this page, keeping the wanted one', async () => {
    const client = fakeAuth(null);
    const app = await open('/sign-in?to=%2Franks', client);
    app.page().querySelector<HTMLButtonElement>('.google')!.click();
    await app.settle();
    expect(client.signInWithGoogle).toHaveBeenCalledWith(`${location.origin}/sign-in?to=%2Franks`);
  });
});
