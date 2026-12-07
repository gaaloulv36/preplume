import { TestBed } from '@angular/core/testing';
import { DemoStore } from './demo-store';

describe('DemoStore', () => {
  let store: DemoStore;
  beforeEach(() => {
    localStorage.clear();
    store = TestBed.inject(DemoStore);
  });
  afterEach(() => localStorage.clear());

  it('returns empty values when nothing is stored', () => {
    expect(store.getReviews()).toEqual({});
    expect(store.getLessons()).toEqual({});
    expect(store.getSessions()).toEqual([]);
  });

  it('round-trips each key under its preplume-demo: name', () => {
    store.setLessons({ a: '2026-01-01T00:00:00.000Z' });
    store.setSessions([]);
    store.setReviews({});
    expect(JSON.parse(localStorage.getItem('preplume-demo:lessons')!)).toEqual({ a: '2026-01-01T00:00:00.000Z' });
    expect(store.getLessons()).toEqual({ a: '2026-01-01T00:00:00.000Z' });
    expect(localStorage.getItem('preplume-demo:sessions')).toBe('[]');
    expect(localStorage.getItem('preplume-demo:reviews')).toBe('{}');
  });

  it('resets a key holding invalid JSON to the empty value, leaving others alone', () => {
    localStorage.setItem('preplume-demo:reviews', '{not json');
    localStorage.setItem('preplume-demo:sessions', '[]');
    store.setLessons({ x: 'y' });
    expect(store.getReviews()).toEqual({});
    expect(localStorage.getItem('preplume-demo:reviews')).toBe('{}');
    expect(store.getLessons()).toEqual({ x: 'y' });
  });

  it('resets a key holding the wrong shape', () => {
    localStorage.setItem('preplume-demo:sessions', '{"a":1}');
    localStorage.setItem('preplume-demo:lessons', '[1,2]');
    expect(store.getSessions()).toEqual([]);
    expect(store.getLessons()).toEqual({});
  });

  it('round-trips the xp ledger under preplume-demo:xp', () => {
    expect(store.hasXp()).toBe(false);
    expect(store.getXp()).toEqual({});
    store.setXp({ 'lesson:l1': { kind: 'lesson', xp: 25, occurredUtc: '2026-01-01T00:00:00.000Z', sourceId: 'l1' } });
    expect(store.hasXp()).toBe(true);
    expect(JSON.parse(localStorage.getItem('preplume-demo:xp')!)['lesson:l1'].xp).toBe(25);
    expect(store.getXp()['lesson:l1'].kind).toBe('lesson');
  });

  it('resets a corrupt xp ledger (bad JSON or bad shape)', () => {
    localStorage.setItem('preplume-demo:xp', '{nope');
    expect(store.getXp()).toEqual({});
    expect(localStorage.getItem('preplume-demo:xp')).toBe('{}');
    localStorage.setItem('preplume-demo:xp', '[1]');
    expect(store.getXp()).toEqual({});
    localStorage.setItem('preplume-demo:xp', '{"k":{"kind":"x","xp":"lots","occurredUtc":"z"}}');
    expect(store.getXp()).toEqual({});
  });
});
