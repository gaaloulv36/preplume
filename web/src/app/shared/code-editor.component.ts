import {
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  effect,
  inject,
  input,
  model,
} from '@angular/core';
import { Compartment, EditorState } from '@codemirror/state';
import { StreamLanguage } from '@codemirror/language';
import { csharp } from '@codemirror/legacy-modes/mode/clike';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView, basicSetup } from 'codemirror';

@Component({
  selector: 'app-code-editor',
  template: '',
  styles: `
    :host { display: block; border: 1px solid var(--border); border-radius: 6px; overflow: hidden; min-height: 200px; }
    :host ::ng-deep .cm-editor { height: 100%; min-height: 200px; font-size: 14px; }
    :host ::ng-deep .cm-scroller { font-family: ui-monospace, Consolas, 'Cascadia Code', monospace; }
  `,
})
export class CodeEditorComponent implements OnDestroy {
  readonly value = model<string>('');
  readonly readOnly = input(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly readOnlyCompartment = new Compartment();
  private view?: EditorView;
  private syncing = false;

  constructor() {
    afterNextRender(() => {
      this.view = new EditorView({
        parent: this.host.nativeElement,
        state: EditorState.create({
          doc: this.value() ?? '',
          extensions: [
            basicSetup,
            StreamLanguage.define(csharp),
            oneDark,
            this.readOnlyCompartment.of(this.readOnlyExtensions(this.readOnly())),
            EditorView.updateListener.of(update => {
              if (update.docChanged && !this.syncing) {
                this.value.set(update.state.doc.toString());
              }
            }),
          ],
        }),
      });
    });

    effect(() => {
      const next = this.value() ?? '';
      const view = this.view;
      if (!view) return;
      const current = view.state.doc.toString();
      if (current === next) return; // keep cursor/selection untouched
      this.syncing = true;
      try {
        view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: next } });
      } finally {
        this.syncing = false;
      }
    });

    effect(() => {
      const ro = this.readOnly();
      this.view?.dispatch({ effects: this.readOnlyCompartment.reconfigure(this.readOnlyExtensions(ro)) });
    });
  }

  private readOnlyExtensions(ro: boolean) {
    return [EditorState.readOnly.of(ro), EditorView.editable.of(!ro)];
  }

  ngOnDestroy(): void {
    this.view?.destroy();
    this.view = undefined;
  }
}
