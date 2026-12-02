import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, AfterViewInit, OnDestroy, ElementRef, inject, PLATFORM_ID } from '@angular/core';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { take } from 'rxjs/operators';
import { ContactService } from '../../core/services/contact.service';
import { AnalyticsTrackingService } from '../../core/services/analytics-tracking.service';
import { SeoService, SITE_ORIGIN } from '../../core/services/seo.service';
import { LanguageService, withLangPrefix } from '../../core/services/language.service';
import { loadStylesheetOnce } from '../../core/utils/load-stylesheet';
import { MATERIAL_CSS } from '../../core/utils/vendor-css.generated';
import { TurnstileWidgetComponent } from '../../shared/components/turnstile-widget/turnstile-widget.component';
import { LangUrlPipe } from '../../shared/pipes/lang-url.pipe';
import { FocusFirstInvalidDirective } from '../../shared/directives/focus-first-invalid.directive';
import { BreadcrumbComponent, BreadcrumbItem } from '../../shared/components/breadcrumb/breadcrumb.component';
import { FeatureFlagsService } from '../../core/services/feature-flags.service';

@Component({
  selector: 'app-contact',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule, TranslateModule,
    MatIconModule, MatSnackBarModule, TurnstileWidgetComponent,
    RouterLink, LangUrlPipe, BreadcrumbComponent, FocusFirstInvalidDirective,
  ],
  templateUrl: './contact.component.html',
  styleUrls: ['./contact.component.scss'],
})
export class ContactComponent implements OnInit, AfterViewInit, OnDestroy {
  breadcrumbItems: BreadcrumbItem[] = [];

  form = this.fb.group({
    name:    ['', [Validators.required, Validators.maxLength(80)]],
    email:   ['', [Validators.required, Validators.email]],
    subject: ['', [Validators.required, Validators.maxLength(150)]],
    message: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(2000)]],
    privacyAccepted: [false, [Validators.requiredTrue]],
  });

  sending = false;
  sent = false;
  turnstileToken = '';

  constructor(
    private fb: FormBuilder,
    private el: ElementRef,
    private contactService: ContactService,
    private analytics: AnalyticsTrackingService,
    private snackBar: MatSnackBar,
    private seo: SeoService,
    private langService: LanguageService,
    private translate: TranslateService,
    private cdr: ChangeDetectorRef,
  ) {}

  private readonly platformId = inject(PLATFORM_ID);
  readonly flags = inject(FeatureFlagsService);

  ngOnInit(): void {
    // MatSnackBar is the only themed Material component on a public page, and
    // it renders in the overlay container — outside the admin shell that
    // normally pulls the theme in. Fetch it on the user's first keystroke
    // rather than on load: by the time anyone submits it's ready, and
    // visitors who only read the page never pay for it.
    this.form.valueChanges
      .pipe(take(1))
      .subscribe(() => void loadStylesheetOnce(MATERIAL_CSS));

    const lang = this.langService.current();
    const pageUrl = `${SITE_ORIGIN}${withLangPrefix('/contact', lang)}`;
    const title = this.translate.instant('contact.title');
    const description = this.translate.instant('contact.info.desc');
    this.seo.update({
      title,
      description,
      url: pageUrl,
    });
    const homeLabel = this.translate.instant('nav.home');
    this.seo.injectJsonLd([
      {
        '@context': 'https://schema.org',
        '@type': 'ContactPage',
        url: pageUrl,
        name: title,
        description,
        author: {
          '@type': 'Person',
          '@id': 'https://gentsallaku.it/#person',
          name: 'Gent Sallaku',
        },
      },
      this.seo.breadcrumb([
        { name: homeLabel, url: `${SITE_ORIGIN}${withLangPrefix('/', lang)}` },
        { name: title, url: pageUrl },
      ]),
    ]);
    this.breadcrumbItems = [
      { label: homeLabel, path: '/' },
      { label: title },
    ];
  }

  private revealObserver: IntersectionObserver | null = null;

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const observer = new IntersectionObserver(
      (entries) => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('visible'); observer.unobserve(e.target); } }),
      { threshold: 0.12 }
    );
    this.revealObserver = observer;
    this.el.nativeElement.querySelectorAll('.reveal').forEach((el: Element) => observer.observe(el));
  }

  ngOnDestroy(): void {
    this.revealObserver?.disconnect();
  }

  onTurnstileVerified(token: string): void {
    this.turnstileToken = token;
  }

  send(): void {
    if (!this.flags.contactFormEnabled()) return;
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }

    this.sending = true;
    const { privacyAccepted, ...payload } = this.form.value as any;
    this.contactService.send({ ...payload, turnstileToken: this.turnstileToken }).subscribe({
      next: () => {
        this.sent = true;
        this.sending = false;
        this.form.reset();
        // Zoneless: nothing schedules change detection for a plain-property
        // mutation inside an HTTP callback, so the success state would never
        // reach the template without this.
        this.cdr.markForCheck();
        this.snackBar.open(this.translate.instant('contact.form_sent'), this.translate.instant('common.close'), { duration: 5000 });
        this.analytics.trackClick('lead', 'contact_form');
      },
      error: () => {
        this.sending = false;
        this.cdr.markForCheck();
        // Backend unavailable — fall back to mailto
        const v = this.form.value as any;
        const subject = encodeURIComponent(v.subject ?? '');
        const body = encodeURIComponent(`Name: ${v.name}\nEmail: ${v.email}\n\n${v.message}`);
        window.open(`mailto:gentsallaku@gmail.com?subject=${subject}&body=${body}`, '_blank');
        this.snackBar.open(this.translate.instant('contact.form_error'), this.translate.instant('common.close'), { duration: 5000 });
      },
    });
  }
}
