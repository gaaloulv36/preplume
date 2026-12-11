import { TestBed } from '@angular/core/testing';
import { FieldService } from '../../core/field.service';
import { fieldStub } from '../../core/field.fixtures';
import { FieldRetryComponent } from './field-retry.component';

describe('FieldRetryComponent', () => {
  function setup() {
    const field = fieldStub(null);
    TestBed.configureTestingModule({ imports: [FieldRetryComponent], providers: [{ provide: FieldService, useValue: field }] });
    const f = TestBed.createComponent(FieldRetryComponent);
    f.detectChanges();
    return { f, field, el: f.nativeElement as HTMLElement };
  }

  it('shows nothing while the tracks are fine', () => {
    const { el } = setup();
    expect(el.querySelector('button')).toBeNull();
  });

  it('reloads the tracks and reports back when they failed', () => {
    const { f, field, el } = setup();
    let retried = 0;
    f.componentInstance.retried.subscribe(() => retried++);
    field.failed.set(true);
    f.detectChanges();
    el.querySelector<HTMLButtonElement>('button.field-retry')!.click();
    expect(field.loadCalls()).toBe(1);
    expect(retried).toBe(1);
  });
});
