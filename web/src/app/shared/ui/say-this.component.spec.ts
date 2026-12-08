import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SayThisComponent } from './say-this.component';

@Component({
  imports: [SayThisComponent],
  template: `<app-say-this [text]="text()" />`,
})
class Host {
  readonly text = signal('Await pauses the method without blocking the thread.');
}

describe('SayThisComponent', () => {
  it('renders the "Say this" label and the text inside a note', () => {
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    const note = el.querySelector('[role="note"]')!;
    expect(note).toBeTruthy();
    expect(note.querySelector('.label')!.textContent?.trim()).toBe('Say this');
    expect(note.querySelector('.text')!.textContent?.trim()).toBe('Await pauses the method without blocking the thread.');
    const labelId = note.getAttribute('aria-labelledby')!;
    expect(labelId).toBeTruthy();
    expect(el.querySelector('#' + labelId)!.textContent?.trim()).toBe('Say this');
  });

  it('updates when the text changes', () => {
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    f.componentInstance.text.set('Something else.');
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).querySelector('.text')!.textContent?.trim()).toBe('Something else.');
  });

  it('renders the text as plain text, not HTML', () => {
    const f = TestBed.createComponent(Host);
    f.componentInstance.text.set('<b>bold</b>');
    f.detectChanges();
    const text = (f.nativeElement as HTMLElement).querySelector('.text')!;
    expect(text.querySelector('b')).toBeNull();
    expect(text.textContent).toBe('<b>bold</b>');
  });
});
