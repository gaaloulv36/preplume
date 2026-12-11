import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { Router, provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { Track } from './api.models';
import { ApiService } from './api.service';
import { TRACKS, track } from './field.fixtures';
import { CODE_JUDGE, FIELD_STORAGE_KEY, FieldService, IL_EXPLORER } from './field.service';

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

  it('has no choice on first run; the track id waits for the tracks, then is the first ready one', () => {
    const f = setup();
    expect(f.hasChosen()).toBe(false);
    expect(f.ready()).toBe(false);
    expect(f.trackId()).toBeNull();
    expect(f.current()).toBeNull();
    f.load().subscribe();
    expect(f.ready()).toBe(true);
    expect(f.trackId()).toBe('software');
  });

  it('reads the stored field and sends it only once the tracks load and confirm it', () => {
    localStorage.setItem(FIELD_STORAGE_KEY, 'software');
    const f = setup();
    expect(f.hasChosen()).toBe(true);
    expect(f.trackId()).toBeNull();
    f.load().subscribe();
    expect(f.tracks().length).toBe(2);
    expect(f.current()?.name).toBe('Software Engineering');
    expect(f.trackId()).toBe('software');
  });

  it('keeps a stored ready field other than the first one, with no request for another field first', () => {
    localStorage.setItem(FIELD_STORAGE_KEY, 'mechanical');
    const tracks = new Subject<Track[]>();
    const f = setup({ getTracks: () => tracks });
    f.load().subscribe();
    const seen: (string | null)[] = [f.trackId()];
    tracks.next([track('software', { features: [CODE_JUDGE] }), track('mechanical')]);
    tracks.complete();
    seen.push(f.trackId());
    expect(seen).toEqual([null, 'mechanical']);
    expect(f.current()?.id).toBe('mechanical');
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

  it('load completes quietly when /api/tracks fails, flags it, and a retry clears the flag', () => {
    let fail = true;
    const f = setup({ getTracks: () => (fail ? throwError(() => new Error('down')) : of(TRACKS)) });
    let done = false;
    f.load().subscribe({ complete: () => (done = true) });
    expect(done).toBe(true);
    expect(f.tracks()).toEqual([]);
    expect(f.failed()).toBe(true);
    expect(f.ready()).toBe(false);
    expect(f.trackId()).toBeNull();
    fail = false;
    f.load().subscribe();
    expect(f.failed()).toBe(false);
    expect(f.trackId()).toBe('software');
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

  it('never sends a stale stored id: a coming-soon choice is null until load, then falls back', () => {
    localStorage.setItem(FIELD_STORAGE_KEY, 'mechanical');
    const f = setup();
    expect(f.trackId()).toBeNull();
    f.load().subscribe();
    expect(f.trackId()).toBe('software');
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
