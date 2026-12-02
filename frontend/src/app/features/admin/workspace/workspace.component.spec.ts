import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkspaceComponent } from './workspace.component';
import { WorkspaceService } from '../../../core/services/workspace.service';
import { SeoService } from '../../../core/services/seo.service';

describe('WorkspaceComponent', () => {
  let workspace: WorkspaceService;
  let component: WorkspaceComponent;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot()],
      providers: [
        provideRouter([]),
        { provide: SeoService, useValue: { update: vi.fn(), injectJsonLd: vi.fn(), breadcrumb: vi.fn(() => ({})) } },
      ],
    });
    workspace = TestBed.inject(WorkspaceService);
    component = TestBed.createComponent(WorkspaceComponent).componentInstance;
  });
  afterEach(() => vi.restoreAllMocks());

  it('senza elemento non propone strumenti successivi', () => {
    expect(component.nextSteps()).toEqual([]);
  });

  it('per un file propone gli strumenti che lo accettano, senza quello da cui arriva', () => {
    workspace.send({ kind: 'file', blob: new Blob(['x']), filename: 'a.pdf', fromTool: 'ocr' });
    const ids = component.nextSteps().map((t) => t.id);
    expect(ids).toContain('pdf_summary');
    expect(ids).toContain('convert');
    expect(ids).not.toContain('ocr');
  });

  it('per un testo propone solo gli strumenti di testo', () => {
    workspace.send({ kind: 'text', text: 'ciao', filename: 'a.txt', fromTool: 'ai_formatter' });
    expect(component.nextSteps().map((t) => t.id)).toEqual(['editor']);
  });

  /** Intercetta il download: nome del file e tipo del Blob. */
  function captureDownloads(): { names: string[]; blobs: Blob[] } {
    const out = { names: [] as string[], blobs: [] as Blob[] };
    URL.createObjectURL = vi.fn((b: Blob | MediaSource) => { out.blobs.push(b as Blob); return 'blob:test'; });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { out.names.push(this.download); });
    return out;
  }

  it('downloadCurrent scarica un file con il suo nome e mostra la conferma', () => {
    const got = captureDownloads();
    workspace.send({ kind: 'file', blob: new Blob(['x']), filename: 'a.pdf', fromTool: 'ocr' });
    component.downloadCurrent();
    expect(got.names).toEqual(['a.pdf']);
    expect(component.feedback()).toBe('downloaded');
  });

  it('downloadCurrent scarica un testo come file .txt', () => {
    const got = captureDownloads();
    workspace.send({ kind: 'text', text: 'ciao', filename: 'a.txt', fromTool: 'ocr' });
    component.downloadCurrent();
    expect(got.names).toEqual(['a.txt']);
    expect(got.blobs[0].type).toContain('text/plain');
  });

  it('downloadCurrent non fa niente senza elemento o con un elemento vuoto', () => {
    const got = captureDownloads();
    component.downloadCurrent();
    workspace.send({ kind: 'text', text: '', filename: 'a.txt', fromTool: 'ocr' });
    component.downloadCurrent();
    expect(got.names).toEqual([]);
    expect(component.feedback()).toBeNull();
  });

  it('clearCurrent svuota il Workspace e mostra la conferma', () => {
    workspace.send({ kind: 'text', text: 'x', filename: 'a.txt', fromTool: 'ocr' });
    component.clearCurrent();
    expect(workspace.hasItem()).toBe(false);
    expect(component.feedback()).toBe('cleared');
  });

  it('timeAgo: secondi, minuti, ore', () => {
    const now = Date.now();
    expect(component.timeAgo(now - 5_000)).toBe('5s');
    expect(component.timeAgo(now - 3 * 60_000)).toBe('3m');
    expect(component.timeAgo(now - 2 * 3_600_000)).toBe('2h');
  });
});
