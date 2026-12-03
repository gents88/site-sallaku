import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageService, STORAGE_KEY, resolveInitialLanguage } from './language.service';
import { translationUrl } from '../i18n/translate-loader-options';

/** Lets pending microtask chains (fetch().then().then()) settle before assertions. */
const flushAsync = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe('LanguageService', () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  function configure(): void {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Router, useValue: { url: '/', navigateByUrl: vi.fn().mockResolvedValue(true) } },
        {
          provide: TranslateService,
          useValue: { addLangs: vi.fn(), reloadLang: vi.fn(() => of(null)), use: vi.fn(() => of(null)) },
        },
        { provide: PLATFORM_ID, useValue: 'browser' },
      ],
    });
  }

  beforeEach(() => {
    localStorage.clear();
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    // jsdom/this vitest environment doesn't implement matchMedia; ThemeService
    // (a sibling dependency pulled in via LanguageService's DI graph) calls it
    // on construction.
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    // La ricerca per IP all'avvio viene rimandata a "browser libero"; jsdom non
    // ha requestIdleCallback, quindi nei test parte subito (il rinvio ha il suo
    // test dedicato più sotto).
    window.requestIdleCallback = ((cb: IdleRequestCallback) => {
      cb({ didTimeout: false, timeRemaining: () => 50 });
      return 0;
    }) as typeof window.requestIdleCallback;
  });

  afterEach(() => {
    delete (window as { requestIdleCallback?: unknown }).requestIdleCallback;
    document.head.querySelectorAll('link[rel="preload"][as="fetch"]').forEach((l) => l.remove());
    localStorage.clear();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('non contatta nessun servizio esterno per scegliere la lingua (nemmeno con il consenso)', async () => {
    configure();
    TestBed.inject(LanguageService);
    TestBed.tick();

    await flushAsync();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('uses navigator.language when no preference is stored', async () => {
    vi.stubGlobal('navigator', { ...navigator, language: 'de-DE' });
    configure();
    const service = TestBed.inject(LanguageService);

    await flushAsync();

    expect(service.current()).toBe('de');
  });

  it('falls back to English when the device locale is unsupported', async () => {
    vi.stubGlobal('navigator', { ...navigator, language: 'ja-JP' });
    configure();
    const service = TestBed.inject(LanguageService);

    await flushAsync();

    expect(service.current()).toBe('en');
  });

  it('uses the stored preference when present', async () => {
    localStorage.setItem(STORAGE_KEY, 'fr');
    configure();
    const service = TestBed.inject(LanguageService);

    await flushAsync();

    expect(service.current()).toBe('fr');
  });

  it('forceLanguage() persists the choice', () => {
    configure();
    const service = TestBed.inject(LanguageService);

    service.forceLanguage('it');

    expect(service.current()).toBe('it');
    expect(localStorage.getItem(STORAGE_KEY)).toBe('it');
  });

  it('resetLanguagePreference() clears the stored choice and goes back to the browser language', () => {
    vi.stubGlobal('navigator', { ...navigator, language: 'es-ES' });
    configure();
    const service = TestBed.inject(LanguageService);
    service.forceLanguage('it');
    expect(localStorage.getItem(STORAGE_KEY)).toBe('it');

    service.resetLanguagePreference();

    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(service.current()).toBe('es');
  });

  describe('preload delle traduzioni nell\'HTML prerenderizzato', () => {
    function configureFor(platform: 'server' | 'browser'): void {
      TestBed.configureTestingModule({
        providers: [
          provideHttpClient(),
          provideHttpClientTesting(),
          { provide: Router, useValue: { url: '/', navigateByUrl: vi.fn().mockResolvedValue(true) } },
          {
            provide: TranslateService,
            useValue: { addLangs: vi.fn(), reloadLang: vi.fn(() => of(null)), use: vi.fn(() => of(null)) },
          },
          { provide: PLATFORM_ID, useValue: platform },
        ],
      });
    }
    const preloads = () => document.head.querySelectorAll('link[rel="preload"][as="fetch"]');

    it('lato server aggiunge il preload dello stesso URL che userà il loader', () => {
      configureFor('server');
      TestBed.inject(LanguageService).setLangFromUrl('en', true).subscribe();

      expect(preloads()).toHaveLength(1);
      const link = preloads()[0];
      expect(link.getAttribute('href')).toBe(translationUrl('en'));
      expect(link.getAttribute('crossorigin')).toBe('anonymous');
    });

    it('non duplica il link se la lingua viene impostata due volte', () => {
      configureFor('server');
      const service = TestBed.inject(LanguageService);
      service.setLangFromUrl('de', true).subscribe();
      service.setLangFromUrl('de', true).subscribe();

      expect(preloads()).toHaveLength(1);
    });

    it('nel browser non tocca il head', () => {
      configureFor('browser');
      TestBed.inject(LanguageService).setLangFromUrl('en', true).subscribe();

      expect(preloads()).toHaveLength(0);
    });
  });
});

describe('resolveInitialLanguage', () => {
  afterEach(() => { history.replaceState(null, '', '/'); localStorage.clear(); });

  it('su un indirizzo con prefisso usa la lingua dell\'indirizzo, anche se ne è salvata un\'altra', () => {
    localStorage.setItem(STORAGE_KEY, 'it');
    history.replaceState(null, '', '/es/blog');
    expect(resolveInitialLanguage()).toBe('es');
  });

  it('senza prefisso usa la lingua salvata', () => {
    history.replaceState(null, '', '/blog');
    localStorage.setItem(STORAGE_KEY, 'fr');
    expect(resolveInitialLanguage()).toBe('fr');
  });
});
