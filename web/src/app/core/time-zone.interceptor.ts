import { HttpInterceptorFn } from '@angular/common/http';

/** Sends the browser's IANA time zone to the API, so "today" (due cards, streak, daily goal) is the user's own day. */
export const timeZoneInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/')) return next(req);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return next(zone ? req.clone({ setHeaders: { 'X-Time-Zone': zone } }) : req);
};
