import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import {
  ArrowRight,
  BookOpen,
  Binary,
  BrainCircuit,
  Briefcase,
  BriefcaseBusiness,
  CalendarCheck,
  Check,
  ChevronRight,
  CircleCheck,
  CircleQuestionMark,
  Clock,
  Cloud,
  CodeXml,
  Cpu,
  Database,
  Factory,
  FileCode,
  Flame,
  Globe,
  GraduationCap,
  Handshake,
  HeartHandshake,
  History,
  Inbox,
  Info,
  Layers,
  LayoutDashboard,
  Library,
  ListChecks,
  LucideAngularModule,
  LucideIconData,
  MessageSquareText,
  Mic,
  Moon,
  Play,
  Plug,
  Server,
  Sparkles,
  Sun,
  Target,
  Timer,
  TriangleAlert,
  Trophy,
  Users,
} from 'lucide-angular';

const FALLBACK = 'circle-question-mark';

/**
 * The icons the app can render, by lucide kebab-case name. Only icons listed here end up in the
 * bundle; section icons come from content/sections.json, so keep those names covered.
 */
const ICONS: Record<string, LucideIconData> = {
  'arrow-right': ArrowRight,
  'book-open': BookOpen,
  binary: Binary,
  'brain-circuit': BrainCircuit,
  briefcase: Briefcase,
  'briefcase-business': BriefcaseBusiness,
  'calendar-check': CalendarCheck,
  check: Check,
  'chevron-right': ChevronRight,
  'circle-check': CircleCheck,
  [FALLBACK]: CircleQuestionMark,
  clock: Clock,
  cloud: Cloud,
  'code-2': CodeXml,
  'code-xml': CodeXml,
  cpu: Cpu,
  database: Database,
  factory: Factory,
  'file-code': FileCode,
  flame: Flame,
  globe: Globe,
  'graduation-cap': GraduationCap,
  handshake: Handshake,
  'heart-handshake': HeartHandshake,
  history: History,
  inbox: Inbox,
  layers: Layers,
  'layout-dashboard': LayoutDashboard,
  library: Library,
  'list-checks': ListChecks,
  'message-square-text': MessageSquareText,
  mic: Mic,
  moon: Moon,
  play: Play,
  plug: Plug,
  server: Server,
  sparkles: Sparkles,
  sun: Sun,
  target: Target,
  info: Info,
  timer: Timer,
  'triangle-alert': TriangleAlert,
  trophy: Trophy,
  users: Users,
};

/** Decorative lucide icon by kebab-case name; unknown names fall back to a question-mark icon. */
@Component({
  selector: 'app-icon',
  imports: [LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', '[attr.data-icon]': 'resolved()' },
  template: `<lucide-icon [img]="data()" [size]="size()" [strokeWidth]="strokeWidth()" />`,
  styles: `
    :host { display: inline-flex; flex: none; line-height: 0; }
    lucide-icon { display: inline-flex; }
  `,
})
export class IconComponent {
  readonly name = input.required<string>();
  readonly size = input(18);
  readonly strokeWidth = input(2);

  protected readonly resolved = computed(() => (Object.hasOwn(ICONS, this.name()) ? this.name() : FALLBACK));
  protected readonly data = computed(() => ICONS[this.resolved()]);
}
