import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { TrackPageViewDto } from './track-page-view.dto';

const check = (body: object) => validate(plainToInstance(TrackPageViewDto, body));

describe('TrackPageViewDto', () => {
  it('accetta la visita anonima senza visitorId', async () => {
    expect(await check({ anonymous: true, path: '/blog' })).toHaveLength(0);
  });

  it('senza il flag anonimo il visitorId resta obbligatorio', async () => {
    const errors = await check({ path: '/blog' });
    expect(errors.map((e) => e.property)).toContain('visitorId');
  });

  it('con il consenso accetta un visitorId valido', async () => {
    expect(await check({ path: '/blog', visitorId: '3b1f6c1e-5b8e-4f43-9a1e-0f3a3d2f6b11' })).toHaveLength(0);
  });
});
