import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApiService } from './api.service';
import { RunResult } from './api.models';

describe('ApiService', () => {
  let api: ApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(ApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('submit posts to /api/problems/{id}/submit', () => {
    const result: RunResult = { status: 'Passed', diagnostics: [], tests: [], stdout: '' };
    let got: RunResult | undefined;
    api.submit('two-sum', 'class A {}').subscribe(r => (got = r));
    const req = http.expectOne('/api/problems/two-sum/submit');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ code: 'class A {}' });
    req.flush(result);
    expect(got).toEqual(result);
  });

  it('getCards sends only provided query params', () => {
    api.getCards({ topicId: 'async', sectionId: 'dotnet', kind: 'Concept' }).subscribe();
    const req = http.expectOne(r => r.url === '/api/cards');
    expect(req.request.params.get('topicId')).toBe('async');
    expect(req.request.params.get('sectionId')).toBe('dotnet');
    expect(req.request.params.get('kind')).toBe('Concept');
    req.flush([]);
    api.getCards().subscribe();
    const bare = http.expectOne('/api/cards');
    expect(bare.request.params.keys()).toEqual([]);
    bare.flush([]);
  });

  it('reviewCard posts the grade', () => {
    api.reviewCard('c1', 'Good').subscribe();
    const req = http.expectOne('/api/cards/c1/review');
    expect(req.request.body).toEqual({ grade: 'Good' });
    req.flush({});
  });

  it('answer posts card, text and score to the session', () => {
    api.answer('s1', 'c1', 'text', 3).subscribe();
    const req = http.expectOne('/api/sessions/s1/answers');
    expect(req.request.body).toEqual({ cardId: 'c1', answerText: 'text', selfScore: 3 });
    req.flush({ shortAnswer: '', answerMarkdown: '' });
  });

  it('getDueCards sends sectionId and limit', () => {
    api.getDueCards({ sectionId: 'backend', limit: 20 }).subscribe();
    const req = http.expectOne(r => r.url === '/api/cards/due');
    expect(req.request.params.get('sectionId')).toBe('backend');
    expect(req.request.params.get('limit')).toBe('20');
    expect(req.request.params.has('topicId')).toBe(false);
    req.flush([]);
  });

  it('getSections and getSection hit /api/sections', () => {
    api.getSections().subscribe();
    http.expectOne('/api/sections').flush([]);
    api.getSection('a b').subscribe();
    http.expectOne('/api/sections/a%20b').flush({});
  });

  it('lesson endpoints map to /api/soft-skills/lessons', () => {
    api.getLessons().subscribe();
    http.expectOne('/api/soft-skills/lessons').flush([]);
    api.getLesson('star').subscribe();
    http.expectOne('/api/soft-skills/lessons/star').flush({});
    api.completeLesson('star').subscribe();
    const post = http.expectOne('/api/soft-skills/lessons/star/complete');
    expect(post.request.method).toBe('POST');
    post.flush({ reward: null });
    api.uncompleteLesson('star').subscribe();
    const del = http.expectOne('/api/soft-skills/lessons/star/complete');
    expect(del.request.method).toBe('DELETE');
    del.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('rewards endpoints map to /api/rewards and /api/ranks', () => {
    api.getRewards().subscribe();
    expect(http.expectOne('/api/rewards').request.method).toBe('GET');
    api.getRanks().subscribe();
    expect(http.expectOne('/api/ranks').request.method).toBe('GET');
  });

  describe('fields (tracks)', () => {
    it('getTracks reads /api/tracks', () => {
      api.getTracks().subscribe();
      const req = http.expectOne('/api/tracks');
      expect(req.request.method).toBe('GET');
      req.flush([]);
    });

    it('sends ?track= on the filtered GETs when given', () => {
      api.getSections('software').subscribe();
      api.getProgress('software').subscribe();
      api.getCards({ track: 'software', level: 'mid' }).subscribe();
      api.getDueCards({ track: 'software', limit: 5 }).subscribe();
      for (const url of ['/api/sections', '/api/progress', '/api/cards', '/api/cards/due']) {
        const req = http.expectOne((r) => r.url === url);
        expect(req.request.params.get('track')).toBe('software');
        req.flush(url === '/api/progress' ? {} : []);
      }
    });

    it('sends ?track= on match and session creation, keeping the body unchanged', () => {
      api.match('C# dev', 'software').subscribe();
      const match = http.expectOne((r) => r.url === '/api/match');
      expect(match.request.params.get('track')).toBe('software');
      expect(match.request.body).toEqual({ jobDescription: 'C# dev' });
      match.flush({});
      api.createSession({ topicIds: ['csharp'] }, 'software').subscribe();
      const session = http.expectOne((r) => r.url === '/api/sessions');
      expect(session.request.method).toBe('POST');
      expect(session.request.params.get('track')).toBe('software');
      expect(session.request.body).toEqual({ topicIds: ['csharp'] });
      session.flush({});
    });

    it('sends no track param when none is given', () => {
      api.getSections().subscribe();
      api.getProgress().subscribe();
      api.match('x').subscribe();
      api.createSession({ topicIds: ['a'] }).subscribe();
      for (const url of ['/api/sections', '/api/progress', '/api/match', '/api/sessions']) {
        const req = http.expectOne(url);
        expect(req.request.params.keys()).toEqual([]);
        req.flush({});
      }
    });
  });
});
