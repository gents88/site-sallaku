import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { AnalyticsTrackingService } from './analytics-tracking.service';
import { PageView } from '../schemas/page-view.schema';
import { AnalyticsStats } from '../schemas/analytics-stats.schema';
import { ClickEvent } from '../schemas/click-event.schema';
import { CacheService } from '../../common/services/cache.service';

describe('AnalyticsTrackingService', () => {
  let service: AnalyticsTrackingService;
  let mockPageViewModel: any;
  let mockAnalyticsStatsModel: any;
  let mockClickEventModel: any;
  let mockCache: any;

  beforeEach(async () => {
    mockPageViewModel = {
      create: jest.fn().mockResolvedValue({}),
      updateOne: jest.fn().mockReturnValue({ exec: jest.fn().mockResolvedValue({}) }),
    };
    mockAnalyticsStatsModel = {
      findOneAndUpdate: jest.fn().mockResolvedValue({}),
    };
    mockClickEventModel = {
      create: jest.fn().mockResolvedValue({}),
    };
    mockCache = {
      invalidatePrefix: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AnalyticsTrackingService,
        { provide: getModelToken(PageView.name), useValue: mockPageViewModel },
        { provide: getModelToken(AnalyticsStats.name), useValue: mockAnalyticsStatsModel },
        { provide: getModelToken(ClickEvent.name), useValue: mockClickEventModel },
        { provide: CacheService, useValue: mockCache },
      ],
    }).compile();

    service = module.get<AnalyticsTrackingService>(AnalyticsTrackingService);
  });

  describe('trackPageView', () => {
    it('persists the view, bumps the stats singleton and busts the analytics cache', async () => {
      const result = await service.trackPageView({ path: '/blog/my-post', visitorId: 'v1' } as any);

      expect(result).toEqual({ success: true });
      expect(mockPageViewModel.create).toHaveBeenCalledTimes(1);
      expect(mockAnalyticsStatsModel.findOneAndUpdate).toHaveBeenCalledTimes(1);
      expect(mockCache.invalidatePrefix).toHaveBeenCalledWith('analytics:');
    });

    describe('visita anonima (senza consenso agli analytics)', () => {
      const browserReq = (ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1') =>
        ({ headers: { 'user-agent': ua, 'x-forwarded-for': '203.0.113.77' }, socket: { remoteAddress: '203.0.113.77' } } as any);

      it('conta la pagina ma non salva id, IP né user-agent', async () => {
        const result = await service.trackPageView(
          { anonymous: true, path: '/blog/post?x=1', referrer: 'https://www.google.com/search?q=nome+cognome', language: 'it' } as any,
          browserReq(),
        );

        expect(result).toEqual({ success: true });
        const created = mockPageViewModel.create.mock.calls[0][0];
        expect(created).toMatchObject({
          anonymous: true,
          visitorId: '',
          sessionId: '',
          viewId: '',
          userAgent: '',
          ip: '',
          city: '',
          region: '',
          path: '/blog/post',
          deviceType: 'Mobile',
        });
        // Della provenienza resta solo indirizzo e percorso: la query può contenere dati personali.
        expect(created.referrer).toBe('https://www.google.com/search');
        expect(JSON.stringify(created)).not.toContain('203.0.113');
        expect(mockAnalyticsStatsModel.findOneAndUpdate).toHaveBeenCalledTimes(1);
      });

      it.each([
        'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
        'Mozilla/5.0 HeadlessChrome/120.0 Safari/537.36',
        'Lighthouse',
        '',
      ])('non conta robot e strumenti di misura (%s)', async (ua) => {
        const result = await service.trackPageView({ anonymous: true, path: '/' } as any, browserReq(ua));

        expect(result).toEqual({ success: true });
        expect(mockPageViewModel.create).not.toHaveBeenCalled();
        expect(mockAnalyticsStatsModel.findOneAndUpdate).not.toHaveBeenCalled();
      });

      it('una provenienza non valida diventa vuota', async () => {
        await service.trackPageView({ anonymous: true, path: '/', referrer: 'non-un-indirizzo' } as any, browserReq());

        expect(mockPageViewModel.create.mock.calls[0][0].referrer).toBe('');
      });
    });

    it('strips the query string from the tracked path', async () => {
      await service.trackPageView({ path: '/blog/post?utm_source=x', visitorId: 'v1' } as any);

      const created = mockPageViewModel.create.mock.calls[0][0];
      expect(created.path).toBe('/blog/post');
    });
  });

  describe('trackPageLeave', () => {
    it('is a no-op when no viewId is provided', async () => {
      const result = await service.trackPageLeave({} as any);

      expect(result).toEqual({ success: true });
      expect(mockPageViewModel.updateOne).not.toHaveBeenCalled();
    });

    it('updates dwell time for the matching view', async () => {
      await service.trackPageLeave({ viewId: 'abc', durationMs: 4200 } as any);

      expect(mockPageViewModel.updateOne).toHaveBeenCalledWith(
        { viewId: 'abc' },
        { $max: { durationMs: 4200 } },
      );
    });
  });

  describe('trackClickEvent', () => {
    it('persists the click and busts the click-stats cache', async () => {
      const result = await service.trackClickEvent({
        visitorId: 'v1',
        eventType: 'cta',
        label: 'hero-cta',
        path: '/',
      } as any);

      expect(result).toEqual({ success: true });
      expect(mockClickEventModel.create).toHaveBeenCalledTimes(1);
      expect(mockCache.invalidatePrefix).toHaveBeenCalledWith('analytics:clicks:');
    });
  });
});
