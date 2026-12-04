import { TestBed } from '@angular/core/testing';
import { ThemeService } from '../core/theme.service';
import { CodeEditorComponent } from './code-editor.component';

describe('CodeEditorComponent', () => {
  it('renders and reflects the initial value', async () => {
    const f = TestBed.createComponent(CodeEditorComponent);
    f.componentRef.setInput('value', 'int x = 1;');
    f.detectChanges();
    await f.whenStable();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.cm-editor')).toBeTruthy();
    expect(el.textContent).toContain('int x = 1;');
  });

  it('switches the CodeMirror theme live when the app theme toggles', async () => {
    localStorage.setItem('theme', 'dark');
    const f = TestBed.createComponent(CodeEditorComponent);
    f.detectChanges();
    await f.whenStable();
    const classes = () => ((f.nativeElement as HTMLElement).querySelector('.cm-editor') as HTMLElement).className;
    const dark = classes();
    TestBed.inject(ThemeService).toggle(); // dark -> light
    f.detectChanges();
    await f.whenStable();
    expect(classes()).not.toBe(dark);
    TestBed.inject(ThemeService).toggle(); // back to dark
    f.detectChanges();
    await f.whenStable();
    expect(classes()).toBe(dark);
    localStorage.removeItem('theme');
  });
});
