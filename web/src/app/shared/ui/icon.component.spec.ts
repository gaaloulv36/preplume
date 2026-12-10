import { TestBed } from '@angular/core/testing';
import { IconComponent } from './icon.component';

function render(name: string) {
  const f = TestBed.createComponent(IconComponent);
  f.componentRef.setInput('name', name);
  f.detectChanges();
  return f.nativeElement as HTMLElement;
}

describe('IconComponent', () => {
  it('renders a lucide svg for a known kebab-case name, hidden from assistive tech', () => {
    const el = render('layout-dashboard');
    expect(el.querySelector('svg')).toBeTruthy();
    expect(el.getAttribute('aria-hidden')).toBe('true');
    expect(el.getAttribute('data-icon')).toBe('layout-dashboard');
  });

  it('resolves section icon names from content (e.g. code-2)', () => {
    expect(render('code-2').getAttribute('data-icon')).toBe('code-2');
  });

  it.each(['code-2', 'cog', 'zap', 'megaphone'])('resolves the field icon %s from tracks.json', name => {
    expect(render(name).getAttribute('data-icon')).toBe(name);
  });

  it('falls back to a generic icon for unknown names', () => {
    const el = render('does-not-exist');
    expect(el.querySelector('svg')).toBeTruthy();
    expect(el.getAttribute('data-icon')).toBe('circle-question-mark');
  });

  it('does not resolve inherited object keys as icons', () => {
    expect(render('constructor').getAttribute('data-icon')).toBe('circle-question-mark');
    expect(render('toString').getAttribute('data-icon')).toBe('circle-question-mark');
  });

  it('covers the system design section icon (network)', () => {
    expect(render('network').getAttribute('data-icon')).toBe('network');
  });

  it('covers every rank icon of content/ranks.json', () => {
    for (const name of ['user', 'shield', 'swords', 'feather', 'hammer', 'sun', 'crosshair', 'waves', 'brain', 'zap', 'trophy']) {
      expect(render(name).getAttribute('data-icon')).toBe(name);
    }
  });
});
