import { TestBed } from '@angular/core/testing';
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
});
