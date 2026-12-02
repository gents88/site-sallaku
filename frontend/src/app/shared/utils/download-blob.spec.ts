import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { downloadBlob } from './download-blob';

describe('downloadBlob', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    URL.createObjectURL = vi.fn(() => 'blob:test');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => vi.useRealTimers());

  it('avvia il download con il nome scelto', () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    let name = '';
    let href = '';
    click.mockImplementation(function (this: HTMLAnchorElement) { name = this.download; href = this.href; });
    downloadBlob(new Blob(['x']), 'file.pdf');
    expect(name).toBe('file.pdf');
    expect(href).toContain('blob:test');
  });

  it('non revoca l\'URL subito (Safari/iOS) ma dopo il ritardo', () => {
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    downloadBlob(new Blob(['x']), 'a.txt');
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(4000);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test');
  });
});
