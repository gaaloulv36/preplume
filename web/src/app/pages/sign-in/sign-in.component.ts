import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { IconComponent } from '../../shared/ui/icon.component';

/** Google, or a code sent by email. There are no passwords; a first sign-in creates the account. */
@Component({
  selector: 'app-sign-in',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sign-in">
      <img class="logo" src="favicon.svg" alt="" width="40" height="40" />
      <h1>Sign in to Preplume</h1>
      <p class="lead">Your progress is saved to your account. New here? Signing in creates it.</p>

      <div class="card">
        @if (sentTo(); as email) {
          <form (submit)="$event.preventDefault(); confirm(code.value)">
            <label for="code">Enter the code sent to {{ email }}</label>
            <input #code id="code" name="code" inputmode="numeric" autocomplete="one-time-code" required />
            <button type="submit" class="btn" [disabled]="busy()">Sign in</button>
            <button type="button" class="btn btn-ghost" [disabled]="busy()" (click)="startOver()">Use another email</button>
          </form>
        } @else {
          <button type="button" class="btn google" [disabled]="busy()" (click)="google()">Continue with Google</button>
          <div class="or">or</div>
          <form (submit)="$event.preventDefault(); sendCode(address.value)">
            <label for="email">Email</label>
            <input #address id="email" name="email" type="email" autocomplete="email" required />
            <button type="submit" class="btn btn-secondary" [disabled]="busy()">
              Email me a code <app-icon name="arrow-right" [size]="16" />
            </button>
          </form>
        }
        @if (error(); as message) {
          <p class="error" role="alert">{{ message }}</p>
        }
      </div>
    </div>
  `,
  styles: `
    :host { display: block; min-height: 100dvh; padding: var(--space-8) var(--space-4); }
    .sign-in { max-width: 400px; margin: 0 auto; display: flex; flex-direction: column; align-items: center; text-align: center; gap: var(--space-3); }
    .logo { border-radius: var(--radius-md); box-shadow: var(--shadow-sm); }
    h1 { margin: var(--space-2) 0 0; font-size: var(--text-2xl); letter-spacing: -0.02em; line-height: 1.2; }
    .lead { margin: 0 0 var(--space-3); color: var(--text-muted); }
    .card { width: 100%; display: flex; flex-direction: column; gap: var(--space-3); text-align: left; }
    form { display: flex; flex-direction: column; gap: var(--space-2); }
    label { font-size: var(--text-sm); font-weight: 600; overflow-wrap: anywhere; }
    .or { text-align: center; color: var(--text-muted); font-size: var(--text-sm); }
    .error { margin: 0; color: var(--bad); font-size: var(--text-sm); }
  `,
})
export class SignInComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly query = inject(ActivatedRoute).snapshot.queryParamMap;

  protected readonly busy = signal(false);
  protected readonly sentTo = signal<string | null>(null);
  protected readonly error = signal<string | null>(
    this.query.has('error') ? 'Google sign-in did not finish. Please try again.' : null,
  );

  /** Comes back to this page, whose route guard finishes the sign-in and opens the page the user wanted. */
  protected google(): Promise<void> {
    const back = this.router.createUrlTree(['/sign-in'], { queryParams: { to: this.query.get('to') } }).toString();
    return this.run(() => this.auth.signInWithGoogle(window.location.origin + back));
  }

  protected sendCode(value: string): Promise<void> {
    const email = value.trim();
    return this.run(async () => {
      await this.auth.sendCode(email);
      this.sentTo.set(email);
    });
  }

  protected confirm(code: string): Promise<void> {
    return this.run(async () => {
      if (!(await this.auth.signInWithCode(this.sentTo()!, code.trim()))) throw new Error('No session after sign-in.');
      await this.router.navigateByUrl(this.query.get('to') ?? '/');
    }, 'That code is wrong or has expired. Check it, or ask for a new one.');
  }

  protected startOver(): void {
    this.sentTo.set(null);
    this.error.set(null);
  }

  private async run(action: () => Promise<void>, refused = 'Sign-in was refused. Please try again.'): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    try {
      await action();
    } catch (e) {
      const status = (e as { status?: number }).status ?? 0;
      this.error.set(
        status === 429 ? 'Too many attempts. Wait a minute, then try again.'
          : status >= 400 && status < 500 ? refused
            : 'Could not reach the sign-in service. Please try again.',
      );
    } finally {
      this.busy.set(false);
    }
  }
}
