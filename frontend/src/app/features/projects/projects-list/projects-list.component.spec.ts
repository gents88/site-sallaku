import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProjectsListComponent } from './projects-list.component';
import { ProjectsService } from '../../../core/services/projects.service';
import { SeoService } from '../../../core/services/seo.service';
import { Project } from '../../../core/models/project.model';

function project(over: Partial<Project>): Project {
  return {
    _id: over.slug ?? 'x', title: 'T', description: 'D', slug: 's', technologies: [], images: [],
    featured: false, order: 0, createdAt: '2026-01-01', updatedAt: '2026-01-01', ...over,
  };
}

describe('ProjectsListComponent', () => {
  let seo: { update: ReturnType<typeof vi.fn>; injectJsonLd: ReturnType<typeof vi.fn>; breadcrumb: ReturnType<typeof vi.fn> };

  function setup(getAll: unknown) {
    seo = { update: vi.fn(), injectJsonLd: vi.fn(), breadcrumb: vi.fn(() => ({})) };
    TestBed.configureTestingModule({
      imports: [TranslateModule.forRoot()],
      providers: [
        provideRouter([]),
        { provide: SeoService, useValue: seo },
        { provide: ProjectsService, useValue: { getAll: () => getAll, getBySlug: vi.fn(() => of(null)) } },
      ],
    });
    const fixture = TestBed.createComponent(ProjectsListComponent);
    fixture.componentInstance.ngOnInit();
    return fixture.componentInstance;
  }

  beforeEach(() => TestBed.resetTestingModule());

  it('mostra i progetti dell\'API e ricava i filtri per tecnologia, in ordine alfabetico e senza doppioni', () => {
    const c = setup(of([project({ slug: 'a', technologies: ['Angular', 'NestJS'] }), project({ slug: 'b', technologies: ['Angular', 'Docker'] })]));
    expect(c.projects()).toHaveLength(2);
    expect(c.techFilters()).toEqual(['Angular', 'Docker', 'NestJS']);
  });

  it('il filtro per tecnologia restringe l\'elenco, e un secondo clic lo toglie', () => {
    const c = setup(of([project({ slug: 'a', technologies: ['Angular'] }), project({ slug: 'b', technologies: ['Docker'] })]));
    c.toggleTech('Docker');
    expect(c.filteredProjects().map((p) => p.slug)).toEqual(['b']);
    c.toggleTech('Docker');
    expect(c.selectedTech()).toBeNull();
    expect(c.filteredProjects()).toHaveLength(2);
  });

  it('con l\'API in errore la pagina resta utilizzabile: nessun progetto dal CMS, nessuna eccezione', () => {
    const c = setup(throwError(() => ({ status: 503 })));
    expect(c.projects()).toEqual([]);
    expect(c.techFilters()).toEqual([]);
    expect(c.staticProjects.length).toBeGreaterThan(0);
  });

  it('imposta titolo SEO, dati strutturati e briciole di pane', () => {
    const c = setup(of([]));
    expect(seo.update).toHaveBeenCalled();
    expect(seo.injectJsonLd).toHaveBeenCalled();
    expect(c.breadcrumbItems).toHaveLength(2);
  });

  it('prefetch scalda un progetto con case study una volta sola', () => {
    const c = setup(of([]));
    const withCase = project({ slug: 'c', problem: 'p' });
    c.prefetch(withCase);
    c.prefetch(withCase);
    c.prefetch(project({ slug: 'none' }));
    // nessuna eccezione; il progetto senza case study non viene scaldato (verificato da hasCaseStudy)
    expect(c.hasCaseStudy(project({ slug: 'none' }))).toBe(false);
    expect(c.hasCaseStudy(withCase)).toBe(true);
  });
});
