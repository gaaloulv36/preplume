import { Track } from './api.models';
import { CODE_JUDGE, IL_EXPLORER } from './field.service';

/** Test fixtures for fields (tracks). */
export const track = (id: string, over: Partial<Track> = {}): Track => ({
  id,
  name: `Name ${id}`,
  icon: 'code-2',
  accent: 'violet',
  description: `About ${id}`,
  features: [],
  status: 'ready',
  cardCount: 0,
  dueCount: 0,
  ...over,
});

export const TRACKS: Track[] = [
  track('software', { name: 'Software Engineering', features: [CODE_JUDGE, IL_EXPLORER] }),
  track('mechanical', { name: 'Mechanical Engineering', icon: 'cog', accent: 'orange', status: 'coming-soon' }),
];
