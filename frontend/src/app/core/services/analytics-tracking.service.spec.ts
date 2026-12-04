import { PLATFORM_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NavigationEnd, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AnalyticsTrackingService } from './analytics-tracking.service';
import { AuthService } from './auth.service';
import { ConsentService } from './consent.service';

describe('AnalyticsTrackingService — conteggio con e senza consenso', () => {
  const analyticsAllowed = signal(false);
  const isAdmin = signal(false);
  const events = new Subject<NavigationEnd>();
  let router: { url: string; events: Subject<NavigationEnd> };
  let http: HttpTestingController;
  let service: AnalyticsTrackingService;

  const go = (url: string) => {
    router.url = url;
    events.next(new NavigationEnd(1, url, url));
  };
  const posts = () => http.match((r) => r.url.endsWith('/analytics/page-view'));

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    analyticsAllowed.set(false);
    isAdmin.set(false);
    router = { url: '/', events };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: Router, useValue: router },
        { provide: ConsentService, useValue: { analyticsAllowed } },
        { provide: AuthService, useValue: { isAdmin: () => isAdmin() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(AnalyticsTrackingService);
    service.init();
  });

  afterEach(() => http.verify());

  it('senza consenso manda solo un conteggio anonimo: nessun id, nessun user-agent, nulla sul dispositivo', () => {
    go('/blog/articolo?utm_source=newsletter');

    const reqs = posts();
    expect(reqs).toHaveLength(1);
    const body = reqs[0].request.body as Record<string, unknown>;
    expect(body['anonymous']).toBe(true);
    expect(body['path']).toBe('/blog/articolo');
    expect(body['navigationType']).toBe('entry');
    expect(body['utmSource']).toBe('newsletter');
    for (const key of ['visitorId', 'sessionId', 'viewId', 'userAgent']) expect(body).not.toHaveProperty(key);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
  });

  it('senza consenso la pagina successiva è «internal» e non si ripete lo stesso indirizzo', () => {
    go('/blog');
    go('/blog');
    go('/contact');

    const bodies = posts().map((r) => r.request.body as Record<string, unknown>);
    expect(bodies.map((b) => b['path'])).toEqual(['/blog', '/contact']);
    expect(bodies[1]['navigationType']).toBe('internal');
    expect(bodies[1]['referrer']).toBe('');
  });

  it('con il consenso il tracciamento completo ha gli identificativi', () => {
    analyticsAllowed.set(true);
    go('/projects');

    const body = posts()[0].request.body as Record<string, unknown>;
    expect(body['anonymous']).toBeUndefined();
    expect(body['visitorId']).toEqual(expect.any(String));
    expect(body['viewId']).toEqual(expect.any(String));
    expect(body['sessionId']).toEqual(expect.any(String));
    expect(localStorage.getItem('gs-visitor-id')).toBeTruthy();
  });

  it('l\'amministratore non viene contato, né con né senza consenso', () => {
    isAdmin.set(true);
    go('/blog');
    analyticsAllowed.set(true);
    go('/contact');

    expect(posts()).toHaveLength(0);
  });

  it('l\'area /dashboard non viene mai contata', () => {
    go('/dashboard/library');
    analyticsAllowed.set(true);
    go('/dashboard/tools');

    expect(posts()).toHaveLength(0);
  });

  it('i click non vengono mandati senza consenso', () => {
    service.trackClick('cta', 'hero_contact_btn');

    expect(http.match((r) => r.url.endsWith('/analytics/click-event'))).toHaveLength(0);
  });
});
