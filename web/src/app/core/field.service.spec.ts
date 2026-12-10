import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ApiService } from './api.service';
import { TRACKS, track } from './field.fixtures';
import { CODE_JUDGE, DEFAULT_FIELD, FIELD_STORAGE_KEY, FieldService, IL_EXPLORER } from './field.service';

@Component({ template: '' })
class Stub {}

function setup(api: Partial<ApiService> = {}) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: '', component: Stub },
        { path: 'problems', component: Stub },
        { path: 'il', component: Stub },
        { path: 'questions/:id', component: Stub },
      ]),
      { provide: ApiService, useValue: { getTracks: () => of(TRACKS), getSections: () => of([]), ...api } },
    ],
  });
  return TestBed.inject(FieldService);
}

describe('FieldService', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('has no choice on first run and no track id until something is stored', () => {
    const f = setup();
    expect(f.hasChosen()).toBe(false);
    expect(f.trackId()).toBeUndefined();
    expect(f.current()).toBeNull();
  });

  it('reads the stored field and resolves it once the tracks load', () => {
    localStorage.setItem(FIELD_STORAGE_KEY, 'software');
    const f = setup();
    expect(f.hasChosen()).toBe(true);
    expect(f.trackId()).toBe('software');
    f.load().subscribe();
    expect(f.tracks().length).toBe(2);
    expect(f.current()?.name).toBe('Software Engineering');
  });

  it('falls back to the ready field when the stored one is unknown or coming soon', () => {
    localStorage.setItem(FIELD_STORAGE_KEY, 'mechanical');
    const f = setup();
    f.load().subscribe();
    expect(f.current()?.id).toBe('software');
    expect(f.trackId()).toBe('software');
  });

  it('survives storage that throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    const f = setup();
    expect(f.hasChosen()).toBe(false);
    f.load().subscribe();
    f.select('software');
    expect(f.hasChosen()).toBe(true);
    expect(f.trackId()).toBe('software');
  });

  it('select persists a ready field and ignores coming-soon ones', () => {
    const f = setup();
    f.load().subscribe();
    f.select('mechanical');
    expect(localStorage.getItem(FIELD_STORAGE_KEY)).toBeNull();
    f.select('software');
    expect(localStorage.getItem(FIELD_STORAGE_KEY)).toBe('software');
    expect(f.hasChosen()).toBe(true);
  });

  it('has() reports the current field features, and is permissive before the tracks load', () => {
    localStorage.setItem(FIELD_STORAGE_KEY, 'software');
    const f = setup({ getTracks: () => of([track('software', { features: [CODE_JUDGE] })]) });
    expect(f.has(IL_EXPLORER)).toBe(true);
    f.load().subscribe();
    expect(f.has(CODE_JUDGE)).toBe(true);
    expect(f.has(IL_EXPLORER)).toBe(false);
  });

  it('load completes quietly when /api/tracks fails', () => {
    const f = setup({ getTracks: () => throwError(() => new Error('down')) });
    let done = false;
    f.load().subscribe({ complete: () => (done = true) });
    expect(done).toBe(true);
    expect(f.tracks()).toEqual([]);
  });

  const two = () => of([track('software', { features: [CODE_JUDGE] }), track('data')]);

  it('switching on a section page outside the new field goes to the dashboard', async () => {
    localStorage.setItem(FIELD_STORAGE_KEY, 'software');
    const getSections = vi.fn(() => of([{ id: 'soft' }]));
    const f = setup({ getTracks: two, getSections } as unknown as Partial<ApiService>);
    f.load().subscribe();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/questions/dotnet');
    f.select('data');
    await new Promise(r => setTimeout(r));
    expect(getSections).toHaveBeenCalledWith('data');
    expect(router.url).toBe('/');
  });

  it('switching on a section page that is in the new field stays put', async () => {
    localStorage.setItem(FIELD_STORAGE_KEY, 'software');
    const f = setup({ getTracks: two, getSections: () => of([{ id: 'dotnet' }]) } as unknown as Partial<ApiService>);
    f.load().subscribe();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/questions/dotnet');
    f.select('data');
    await new Promise(r => setTimeout(r));
    expect(router.url).toBe('/questions/dotnet');
  });

  it('never sends a stale stored id before the tracks load', () => {
    localStorage.setItem(FIELD_STORAGE_KEY, 'mechanical');
    const f = setup();
    expect(f.trackId()).toBe(DEFAULT_FIELD);
  });

  it('switching to a field without the code judge leaves the problems page', async () => {
    localStorage.setItem(FIELD_STORAGE_KEY, 'software');
    const f = setup({ getTracks: () => of([track('software', { features: [CODE_JUDGE] }), track('plain')]) });
    f.load().subscribe();
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/problems?section=algorithms');
    f.select('plain');
    await new Promise(r => setTimeout(r));
    expect(router.url).toBe('/');
  });
});
