import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { timeZoneInterceptor } from './time-zone.interceptor';

describe('timeZoneInterceptor', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([timeZoneInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
  });

  afterEach(() => ctrl.verify());

  it('sends the browser time zone with API calls', () => {
    http.get('/api/progress').subscribe();
    const req = ctrl.expectOne('/api/progress');
    expect(req.request.headers.get('X-Time-Zone')).toBe(
      Intl.DateTimeFormat().resolvedOptions().timeZone,
    );
    req.flush({});
  });

  it('leaves other requests alone', () => {
    http.get('https://example.com/x').subscribe();
    const req = ctrl.expectOne('https://example.com/x');
    expect(req.request.headers.has('X-Time-Zone')).toBe(false);
    req.flush({});
  });
});
