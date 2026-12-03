import { TestBed } from '@angular/core/testing';
import { SkeletonComponent } from './skeleton.component';

describe('SkeletonComponent', () => {
  it('renders 3 lines by default and is hidden from assistive tech with a busy status', () => {
    const f = TestBed.createComponent(SkeletonComponent);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.line').length).toBe(3);
    expect(el.querySelector('[aria-busy="true"]')).toBeTruthy();
  });

  it('renders the requested number of lines', () => {
    const f = TestBed.createComponent(SkeletonComponent);
    f.componentRef.setInput('lines', 5);
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).querySelectorAll('.line').length).toBe(5);
  });
});
