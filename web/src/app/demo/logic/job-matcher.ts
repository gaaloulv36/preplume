import { JobMatch, TopicHit } from '../../core/api.models';

export interface Topic {
  id: string;
  name: string;
  section: string;
  synonyms: string[];
  profileWeight: number;
}

const BEHAVIORAL_ID = 'behavioral';

function patternsFor(topic: Topic): RegExp[] {
  const seen = new Set<string>();
  const out: RegExp[] = [];
  for (const term of [...topic.synonyms, topic.name]) {
    if (!term || !term.trim()) continue;
    const key = term.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(new RegExp('(?<![\\w#+.])' + term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w#+])', 'gi'));
  }
  return out;
}

function count(p: RegExp, text: string): number {
  return Array.from(text.matchAll(p)).length;
}

/**
 * Port of the backend JobMatcher. `scope` (optional, a field plus core) holds topic ids, any case: topics outside it
 * are neither scored nor suggested.
 */
export function matchJob(topics: Topic[], jobDescription: string | null, scope?: ReadonlySet<string>): JobMatch {
  const text = jobDescription ?? '';
  const inScope = scope ? new Set([...scope].map((id) => id.toLowerCase())) : null;
  const hits: TopicHit[] = [];
  for (const topic of topics) {
    if (inScope && !inScope.has(topic.id.toLowerCase())) continue;
    const mentions = patternsFor(topic).reduce((sum, p) => sum + count(p, text), 0);
    if (mentions > 0) hits.push({ topicId: topic.id, name: topic.name, mentions, profileWeight: topic.profileWeight });
  }

  const byMentions = (a: TopicHit, b: TopicHit) => b.mentions - a.mentions;
  const strengths = hits.filter((h) => h.profileWeight > 0).sort(byMentions);
  const gaps = hits.filter((h) => h.profileWeight === 0).sort(byMentions);

  const studyTopicIds = [...hits]
    .sort((a, b) => b.mentions - a.mentions || a.profileWeight - b.profileWeight)
    .map((h) => h.topicId);
  if (!studyTopicIds.includes(BEHAVIORAL_ID) && (!inScope || inScope.has(BEHAVIORAL_ID))) studyTopicIds.push(BEHAVIORAL_ID);

  const total = strengths.length + gaps.length;
  const coveragePercent = total === 0 ? 0 : Math.round((100 * strengths.length) / total);
  return { strengths, gaps, studyTopicIds, coveragePercent };
}
