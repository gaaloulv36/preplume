import { applySm2, newState } from './sm2';

describe('sm2', () => {
  const today = '2026-01-01';

  it('first Good gives interval 1 and EF 2.5', () => {
    const s = applySm2(newState('c', today), 'Good', today);
    expect(s.intervalDays).toBe(1);
    expect(s.repetitions).toBe(1);
    expect(s.easeFactor).toBeCloseTo(2.5);
    expect(s.dueDate).toBe('2026-01-02');
  });

  it('second Good gives 6 and third gives 15', () => {
    let s = applySm2(newState('c', today), 'Good', today);
    s = applySm2(s, 'Good', today);
    expect(s.intervalDays).toBe(6);
    expect(s.dueDate).toBe('2026-01-07');
    s = applySm2(s, 'Good', today);
    expect(s.intervalDays).toBe(15);
  });

  it('Again from EF 2.5 lowers EF to 1.7 and resets', () => {
    const s = applySm2({ ...newState('c', today), repetitions: 3, intervalDays: 15 }, 'Again', today);
    expect(s.easeFactor).toBeCloseTo(1.7);
    expect(s.repetitions).toBe(0);
    expect(s.intervalDays).toBe(1);
  });

  it('floors EF at 1.3', () => {
    let s = newState('c', today);
    for (let i = 0; i < 10; i++) s = applySm2(s, 'Again', today);
    expect(s.easeFactor).toBe(1.3);
  });

  it('Easy adds 0.1', () => {
    expect(applySm2(newState('c', today), 'Easy', today).easeFactor).toBeCloseTo(2.6);
  });

  it('crosses month boundaries', () => {
    const s = applySm2({ ...newState('c', '2026-01-30'), repetitions: 1 }, 'Good', '2026-01-30');
    expect(s.dueDate).toBe('2026-02-05');
  });
});
