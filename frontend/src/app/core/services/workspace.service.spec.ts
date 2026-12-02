import { TestBed } from '@angular/core/testing';
import { describe, expect, it, beforeEach } from 'vitest';
import { WorkspaceService } from './workspace.service';

describe('WorkspaceService', () => {
  let service: WorkspaceService;
  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(WorkspaceService);
  });

  it('parte vuoto', () => {
    expect(service.current()).toBeNull();
    expect(service.hasItem()).toBe(false);
    expect(service.history()).toEqual([]);
  });

  it('send() rende disponibile l\'elemento con la data e lo mette in cronologia', () => {
    service.send({ kind: 'text', text: 'ciao', filename: 'a.txt', fromTool: 'ocr' });
    expect(service.hasItem()).toBe(true);
    expect(service.current()?.createdAt).toBeGreaterThan(0);
    expect(service.history()).toHaveLength(1);
    expect(service.history()[0]).toMatchObject({ filename: 'a.txt', fromTool: 'ocr', kind: 'text' });
  });

  it('peek() non consuma, take() sì (l\'elemento non si offre due volte)', () => {
    service.send({ kind: 'file', blob: new Blob(['x']), filename: 'a.pdf', fromTool: 'scanner' });
    expect(service.peek()?.filename).toBe('a.pdf');
    expect(service.hasItem()).toBe(true);
    expect(service.take()?.filename).toBe('a.pdf');
    expect(service.take()).toBeNull();
  });

  it('clear() svuota l\'elemento ma lascia la cronologia', () => {
    service.send({ kind: 'text', text: 'x', filename: 'a.txt', fromTool: 'ocr' });
    service.clear();
    expect(service.current()).toBeNull();
    expect(service.history()).toHaveLength(1);
  });

  it('la cronologia tiene solo gli ultimi 5, il più recente per primo', () => {
    for (let i = 1; i <= 7; i++) service.send({ kind: 'text', text: 'x', filename: `f${i}.txt`, fromTool: 'ocr' });
    expect(service.history()).toHaveLength(5);
    expect(service.history()[0].filename).toBe('f7.txt');
    expect(service.history()[4].filename).toBe('f3.txt');
  });
});
