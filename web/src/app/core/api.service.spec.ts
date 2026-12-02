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
    api.getCards('async', 'Concept').subscribe();
    const req = http.expectOne(r => r.url === '/api/cards');
    expect(req.request.params.get('topicId')).toBe('async');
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
    req.flush({ answerMarkdown: '' });
  });
});
