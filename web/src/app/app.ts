import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { toSignal } from '@angular/core/rxjs-interop';
import { IsActiveMatchOptions, NavigationEnd, Params, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { RewardsService, formatXp } from './core/rewards.service';
import { ThemeService } from './core/theme.service';
import { DEMO_MODE } from './demo/demo-mode';
import { DemoBannerComponent } from './demo/demo-banner.component';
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
    RouterOutlet, RouterLink, IconComponent, DemoBannerComponent, RankEmblemComponent, XpToastComponent, LevelUpDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrls: ['./app.scss', './app.mobile.scss'],
  host: { '(document:keydown.escape)': 'closeNav()' },
})
export class App {
  protected readonly theme = inject(ThemeService);
  protected readonly demoMode = inject(DEMO_MODE);
  protected readonly rewards = inject(RewardsService);
  protected readonly fmt = formatXp;
  private readonly router = inject(Router);
  private readonly url = toSignal(
    this.router.events.pipe(filter(e => e instanceof NavigationEnd), map(() => this.router.url)),
    { initialValue: this.router.url },
  );

  protected readonly groups: NavGroup[] = [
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
        { label: 'Algorithms', icon: 'binary', link: '/problems', queryParams: { section: 'algorithms' } },
        { label: '.NET Internals', icon: 'cpu', link: '/problems', queryParams: { section: 'dotnet-internals' } },
        { label: 'IL Explorer', icon: 'file-code', link: '/il' },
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

  /** Phone layout: whether the sidebar drawer is open (ignored on wider screens). */
  protected readonly navOpen = signal(false);

  constructor() {
    // Load the rank once for the sidebar chip; failures are quiet (the chip just stays hidden).
    this.rewards.refresh();
    // Picking a destination in the drawer closes it.
    this.router.events
      .pipe(filter(e => e instanceof NavigationEnd), takeUntilDestroyed())
      .subscribe(() => this.navOpen.set(false));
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
