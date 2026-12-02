import { TestBed } from '@angular/core/testing';
import { TranslateModule } from '@ngx-translate/core';
import { of, throwError, Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NewsletterSignupComponent } from './newsletter-signup.component';
import { NewsletterService } from '../../../core/services/newsletter.service';

describe('NewsletterSignupComponent', () => {
  let subscribe: ReturnType<typeof vi.fn>;

  function setup(result = of({ ok: true })) {
    subscribe = vi.fn().mockReturnValue(result);
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot()],
      providers: [{ provide: NewsletterService, useValue: { subscribe } }],
    });
    return TestBed.createComponent(NewsletterSignupComponent).componentInstance;
  }

  beforeEach(() => TestBed.resetTestingModule());

  it('con l\'email vuota non invia nulla', () => {
    const c = setup();
    c.email = '   ';
    c.submit();
    expect(subscribe).not.toHaveBeenCalled();
    expect(c.state).toBe('idle');
  });

  it('invia l\'email ripulita, con il token Turnstile se c\'è', () => {
    const c = setup();
    c.email = '  a@b.it ';
    c.onTurnstileVerified('tok');
    c.submit();
    expect(subscribe).toHaveBeenCalledWith('a@b.it', undefined, 'tok');
    expect(c.state).toBe('success');
    expect(c.loading).toBe(false);
  });

  it('senza Turnstile passa undefined', () => {
    const c = setup();
    c.email = 'a@b.it';
    c.submit();
    expect(subscribe).toHaveBeenCalledWith('a@b.it', undefined, undefined);
  });

  it('non permette un secondo invio mentre il primo è in corso', () => {
    const pending = new Subject<{ ok: boolean }>();
    const c = setup(pending as never);
    c.email = 'a@b.it';
    c.submit();
    c.submit();
    expect(subscribe).toHaveBeenCalledTimes(1);
    expect(c.loading).toBe(true);
    pending.next({ ok: true });
    pending.complete();
    expect(c.state).toBe('success');
  });

  it('errore del server: messaggio tradotto della schermata, mai il testo inglese del server', () => {
    const c = setup(throwError(() => ({ status: 400, error: { message: 'Verification failed. Please try again.' } })) as never);
    c.email = 'a@b.it';
    c.submit();
    expect(c.state).toBe('error');
    expect(c.errorMessage).toBe('newsletter.subscribe_error');
    expect(c.loading).toBe(false);
  });

  it('rete assente o troppe richieste: messaggio specifico', () => {
    const c = setup(throwError(() => ({ status: 0 })) as never);
    c.email = 'a@b.it';
    c.submit();
    expect(c.errorMessage).toBe('errors.network');
  });
});
