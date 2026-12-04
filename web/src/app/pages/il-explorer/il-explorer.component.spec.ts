import { Component, input, model } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { CodeEditorComponent } from '../../shared/code-editor.component';
import { IlExplorerComponent } from './il-explorer.component';

@Component({ selector: 'app-code-editor', template: '' })
class StubEditor {
  value = model<string>('');
  readOnly = input(false);
}

function setup(api: Record<string, unknown>) {
  TestBed.configureTestingModule({
    imports: [IlExplorerComponent],
    providers: [{ provide: ApiService, useValue: api }],
  }).overrideComponent(IlExplorerComponent, {
    remove: { imports: [CodeEditorComponent] },
    add: { imports: [StubEditor] },
  });
  return TestBed.createComponent(IlExplorerComponent);
}
async function settle(f: { whenStable(): Promise<unknown>; detectChanges(): void }) {
  f.detectChanges();
  await f.whenStable();
  f.detectChanges();
}
const q = (f: { nativeElement: unknown }, sel: string) => (f.nativeElement as HTMLElement).querySelector(sel) as HTMLElement;

describe('IlExplorerComponent', () => {
  it('Debug/Release toggle exposes aria-pressed', async () => {
    const f = setup({ disassemble: () => of({ diagnostics: [], methods: [] }) });
    await settle(f);
    expect(q(f, 'button.debug').getAttribute('aria-pressed')).toBe('true');
    expect(q(f, 'button.release').getAttribute('aria-pressed')).toBe('false');
    q(f, 'button.release').click();
    await settle(f);
    expect(q(f, 'button.debug').getAttribute('aria-pressed')).toBe('false');
    expect(q(f, 'button.release').getAttribute('aria-pressed')).toBe('true');
  });

  it('il explorer toggles optimize flag in request', async () => {
    const disassemble = vi.fn((_code: string, _optimize: boolean) =>
      of({
        diagnostics: [{ line: 3, column: 5, message: 'oops' }],
        methods: [
          { typeName: 'Sample', methodName: 'Sum', il: 'IL_0000: ret' },
          { typeName: 'Sample', methodName: 'MakeAdder', il: 'IL_0001: ret' },
        ],
      }),
    );
    const f = setup({ disassemble });
    await settle(f);
    q(f, 'button.show').click();
    await settle(f);
    expect(disassemble.mock.calls[0]).toEqual([expect.stringContaining('DelayedDoubleAsync'), false]);
    q(f, 'button.release').click();
    await settle(f);
    q(f, 'button.show').click();
    await settle(f);
    expect(disassemble.mock.calls[1][1]).toBe(true);
    expect(f.nativeElement.querySelectorAll('pre.il').length).toBe(2);
    expect(f.nativeElement.querySelectorAll('.type').length).toBe(1);
    expect(q(f, '.diagnostics').textContent).toContain('3:5 oops');
  });
});
