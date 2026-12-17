import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { toSignal } from '@angular/core/rxjs-interop';
import { IsActiveMatchOptions, NavigationEnd, Params, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from './core/auth.service';
import { RewardsService, formatXp } from './core/rewards.service';
import { CODE_JUDGE, FieldService, IL_EXPLORER } from './core/field.service';
import { ThemeService } from './core/theme.service';
import { DEMO_MODE } from './demo/demo-mode';
import { DemoBannerComponent } from './demo/demo-banner.component';
import { FieldSwitcherComponent } from './shared/ui/field-switcher.component';
import { IconComponent } from './shared/ui/icon.component';
import { LevelUpDialogComponent } from './shared/ui/level-up-dialog.component';
import { RankEmblemComponent } from './shared/ui/rank-emblem.component';
import { XpToastComponent } from './shared/ui/xp-toast.component';

interface NavItem {
  label: string;
  icon: string;
  link: string;
  queryParams?: Params;
  exact?: boolean;
  /** Extra path prefixes under which this item is also the current location. */
  alsoActive?: string[];
  /** Track feature the item needs; hidden in fields without it. */
  feature?: string;
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

// Match path and the section query param, so only the current section link is active.
const SECTION_MATCH: IsActiveMatchOptions = { paths: 'exact', queryParams: 'subset', fragment: 'ignored', matrixParams: 'ignored' };
const EXACT_MATCH: IsActiveMatchOptions = { paths: 'exact', queryParams: 'ignored', fragment: 'ignored', matrixParams: 'ignored' };
const PREFIX_MATCH: IsActiveMatchOptions = { paths: 'subset', queryParams: 'ignored', fragment: 'ignored', matrixParams: 'ignored' };

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet, RouterLink, IconComponent, FieldSwitcherComponent, DemoBannerComponent, RankEmblemComponent, XpToastComponent, LevelUpDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrls: ['./app.scss', './app.mobile.scss'],
  host: { '(document:keydown.escape)': 'closeNav()' },
})
export class App {
  protected readonly theme = inject(ThemeService);
  protected readonly demoMode = inject(DEMO_MODE);
  protected readonly auth = inject(AuthService);
  protected readonly rewards = inject(RewardsService);
  private readonly field = inject(FieldService);
  protected readonly fmt = formatXp;
  private readonly router = inject(Router);
  private readonly url = toSignal(
    this.router.events.pipe(filter(e => e instanceof NavigationEnd), map(() => this.router.url)),
    { initialValue: this.router.url },
  );

  private readonly allGroups: NavGroup[] = [
    {
      heading: 'Study',
      items: [
        { label: 'Dashboard', icon: 'layout-dashboard', link: '/', exact: true },
        { label: 'Questions', icon: 'library', link: '/questions' },
        { label: 'Soft Skills', icon: 'heart-handshake', link: '/soft-skills' },
        { label: 'Ranks', icon: 'trophy', link: '/ranks' },
      ],
    },
    {
      heading: 'Practice',
      items: [
        { label: 'Algorithms', icon: 'binary', link: '/problems', queryParams: { section: 'algorithms' }, feature: CODE_JUDGE },
        { label: '.NET Internals', icon: 'cpu', link: '/problems', queryParams: { section: 'dotnet-internals' }, feature: CODE_JUDGE },
        { label: 'IL Explorer', icon: 'file-code', link: '/il', feature: IL_EXPLORER },
      ],
    },
    {
      heading: 'Career',
      items: [
        { label: 'Job Match', icon: 'briefcase-business', link: '/job-match' },
        { label: 'Mock Interviews', icon: 'mic', link: '/interviews', alsoActive: ['/interview/'] },
      ],
    },
  ];

  /** The navigation for the current field: code tools only where the field has them; empty groups drop out. */
  protected readonly groups = computed(() => {
    this.field.current(); // re-evaluate when the field (or its tracks) change
    return this.allGroups
      .map(g => ({ ...g, items: g.items.filter(i => !i.feature || this.field.has(i.feature)) }))
      .filter(g => g.items.length > 0);
  });

  /** Signing in and the first-run picker take the whole screen, without the sidebar. */
  protected readonly bare = computed(() => !this.auth.ready() || ['/welcome', '/sign-in'].includes(this.url().split(/[?#]/)[0]));
  protected readonly signOutFailed = signal(false);

  /** Phone layout: whether the sidebar drawer is open (ignored on wider screens). */
  protected readonly navOpen = signal(false);

  constructor() {
    if (this.auth.ready()) this.loadShell();
    else {
      const waiting = effect(() => {
        if (!this.auth.ready()) return;
        waiting.destroy();
        untracked(() => this.loadShell());
      });
    }
    // Picking a destination in the drawer closes it.
    this.router.events
      .pipe(filter(e => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => this.navOpen.set(false));
  }

  private loadShell(): void {
    // Load the rank once for the sidebar chip; failures are quiet (the chip just stays hidden).
    this.rewards.refresh();
    // The field switcher and the adaptive navigation need the tracks.
    this.field.load().subscribe();
  }

  protected signOut(): void {
    this.signOutFailed.set(false);
    this.auth.signOut().catch(() => this.signOutFailed.set(true));
  }

  protected toggleNav(): void {
    this.navOpen.update(open => !open);
  }

  protected closeNav(): void {
    this.navOpen.set(false);
  }

  protected isActive(item: NavItem): boolean {
    const url = this.url(); // read so the template re-evaluates after each navigation
    if (item.alsoActive?.some(prefix => url.startsWith(prefix))) return true;
    const tree = this.router.createUrlTree([item.link], { queryParams: item.queryParams });
    return this.router.isActive(tree, this.matchOptions(item));
  }

  private matchOptions(item: NavItem): IsActiveMatchOptions {
    if (item.queryParams) return SECTION_MATCH;
    return item.exact ? EXACT_MATCH : PREFIX_MATCH;
  }
}
