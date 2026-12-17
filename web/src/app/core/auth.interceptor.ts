import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

/** Proves to the API who is asking. A refused token is replaced once; after that the user has to sign in again. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  if (!auth.required || !req.url.startsWith('/api/')) return next(req);
  const router = inject(Router);

  const signInAgain = () => {
    auth.sessionEnded();
    const to = router.url;
    if (!to.startsWith('/sign-in')) void router.navigate(['/sign-in'], { queryParams: { to } });
    return throwError(() => new HttpErrorResponse({ status: 401, url: req.url }));
  };

  const send = (retry: boolean): ReturnType<typeof next> =>
    from(auth.token()).pipe(
      catchError(error => throwError(() => new HttpErrorResponse({ status: 0, url: req.url, error }))),
      switchMap(token => {
        if (!token) return signInAgain();
        return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })).pipe(
          catchError((e: unknown) => {
            if (!(e instanceof HttpErrorResponse) || e.status !== 401) return throwError(() => e);
            auth.discardToken(token);
            return retry ? send(false) : signInAgain();
          }),
        );
      }),
    );

  return send(true);
};
