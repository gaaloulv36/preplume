import { matchJob, Topic } from './job-matcher';

const topics: Topic[] = [
  { id: 'csharp-language', name: 'C# Language', section: 'dotnet', synonyms: ['c#', 'csharp', '.net'], profileWeight: 3 },
  { id: 'aspnet-core-webapi', name: 'ASP.NET Core Web API', section: 'dotnet', synonyms: ['asp.net core', 'asp.net', 'web api'], profileWeight: 2 },
  { id: 'docker-cicd', name: 'Docker and CI/CD', section: 'devops', synonyms: ['docker', 'ci/cd'], profileWeight: 1 },
  { id: 'kubernetes', name: 'Kubernetes', section: 'devops', synonyms: ['kubernetes', 'k8s'], profileWeight: 0 },
  { id: 'behavioral', name: 'Behavioral', section: 'soft', synonyms: ['behavioral'], profileWeight: 2 },
];

describe('matchJob', () => {
  it('handles real-world spellings', () => {
    const m = matchJob(topics, 'We need C# / .NET 8, ASP.NET Core Web API, CI/CD and K8s.');
    const ids = m.strengths.map((s) => s.topicId);
    expect(ids).toEqual(expect.arrayContaining(['csharp-language', 'aspnet-core-webapi', 'docker-cicd']));
    expect(m.gaps.map((g) => g.topicId)).toEqual(['kubernetes']);
    expect(m.coveragePercent).toBe(75);
  });

  it('does not count .net inside asp.net for csharp', () => {
    const m = matchJob(topics, 'asp.net');
    expect(m.strengths.map((s) => s.topicId)).not.toContain('csharp-language');
    expect(m.strengths.map((s) => s.topicId)).toContain('aspnet-core-webapi');
  });

  it.each(['', 'We sell bakery goods', null])('empty or irrelevant %s', (text) => {
    const m = matchJob(topics, text);
    expect(m.strengths).toEqual([]);
    expect(m.gaps).toEqual([]);
    expect(m.coveragePercent).toBe(0);
    expect(m.studyTopicIds).toEqual(['behavioral']);
  });

  it('orders study topics by mentions', () => {
    const m = matchJob(topics, 'docker docker docker, c#, c# and k8s');
    expect(m.studyTopicIds).toEqual(['docker-cicd', 'csharp-language', 'kubernetes', 'behavioral']);
  });

  it('with a topic scope, ignores topics outside it and adds behavioral only when in scope', () => {
    const m = matchJob(topics, 'C# with Docker and K8s', new Set(['csharp-language', 'behavioral']));
    expect(m.strengths.map((s) => s.topicId)).toEqual(['csharp-language']);
    expect(m.gaps).toEqual([]);
    expect(m.studyTopicIds).toEqual(['csharp-language', 'behavioral']);
    expect(m.coveragePercent).toBe(100);
    expect(matchJob(topics, 'K8s', new Set(['kubernetes'])).studyTopicIds).toEqual(['kubernetes']);
  });
});
