import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyText } from './copy-text';

describe('copyText', () => {
  afterEach(() => vi.restoreAllMocks());

  it('usa gli appunti del browser', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    expect(await copyText('ciao')).toBe(true);
    expect(writeText).toHaveBeenCalledWith('ciao');
  });

  it('se gli appunti negano, prova il metodo di riserva', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockRejectedValue(new Error('negato')) }, configurable: true });
    (document as unknown as { execCommand: () => boolean }).execCommand = vi.fn(() => true);
    expect(await copyText('ciao')).toBe(true);
  });

  it('restituisce false se nulla funziona', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    (document as unknown as { execCommand: () => boolean }).execCommand = vi.fn(() => { throw new Error('no'); });
    expect(await copyText('ciao')).toBe(false);
  });
});
