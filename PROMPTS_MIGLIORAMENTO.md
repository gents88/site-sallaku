# PROMPTS_MIGLIORAMENTO — analisi del sito e prompt per sezione

> Documento generato dall'audit del 2026-12-01 sul repo `gents88/site-sallaku` (branch `seo-local`). **Non è stato modificato nessun file del progetto**: questo è l'unico file creato.

## 0. Come leggere questo documento (metodo e limiti)

**Cosa è stato misurato davvero**
- Build di produzione e servizio statico locale; **58 rotte pubbliche** aperte in Chromium a **320 px (touch)** e **1280 px** con API simulata: errori JavaScript, scroll orizzontale, numero di H1, controlli sotto 44×44 px, nodi DOM, tempo di caricamento a rete ferma. Risultato: nessun errore JS, nessuno scroll orizzontale, un solo H1 in ogni pagina.
- Analisi statica su **115 componenti** (`*.component.ts` + template): OnPush, sottoscrizioni, timer, `any`, `<button>` senza `type`, test presenti, stato a signal o a campi.
- Parità delle traduzioni (2994 chiavi × 7 lingue), dimensioni dei bundle, `ng lint`, workflow CI.
- Dati precedenti della sessione: 136 test e2e verdi (accessibilità axe in chiaro/scuro su circa 30 rotte), 1578 test unitari, 937 test backend.

**Cosa NON è stato misurato** (e quindi nei prompt compare come «da verificare»)
- L'**area amministrativa a runtime** (serve un login): per `/dashboard/*` ho solo analisi statica del codice.
- Core Web Vitals reali (Lighthouse/CrUX), Safari e telefoni veri, rete lenta, consumo di memoria con file grandi.
- Le risposte reali dell'API e delle fonti esterne (qui la rete esterna non è raggiungibile).
- Nessun uso di **WebGL/3D**: cercato nel codice, non esiste nel frontend, quindi non c'è nulla da «distruggere» in quel senso; i visualizzatori che esistono (pdf.js, fotocamera) hanno la pulizia verificata caso per caso nei prompt.

**Cose che sono emerse e che ti chiedo di decidere** (le stesse compaiono nei prompt come «domande aperte»):
- (T1) Vuoi che la voce «Testimonianze» resti condizionata dal fatto che esistano testimonianze pubbliche?
- (T5) Posso aggiungere `angular-eslint` (dipendenza di sviluppo) o devo usare solo script?
- (T6) Per il form di registrazione e di login i messaggi del server sono già in italiano o devono essere tradotti dal frontend?
- (L1) `/lab/open-file` è un punto d'ingresso pubblico voluto?
- (P1) Le rotte /about, /tech-stack, /services, /experience, /skills devono restare sezioni della stessa pagina oppure diventare pagine proprie?
- (P3) Gli avvisi H1/alt degli articoli di `check-dist` devono diventare errori dopo la pulizia?
- (P6) Chi approva eventuali correzioni al testo legale?
- (A11) Hai un account di prova per verificare il login a mano senza toccare dati veri?

---

## FASE 1 — Analisi del progetto

### 1.1 Stack, versioni e convenzioni (da `package.json`, `app.config.ts`, `angular.json`)

| Ambito | Dato verificato |
|---|---|
| Framework | Angular `~21.2.25`, componenti **standalone**, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), `zone.js ~0.15` ancora tra le dipendenze (non rimuoverlo senza verifica) |
| Rendering | SSR + prerender (`@angular/ssr ^21.2.19`, `app.routes.server.ts`, 399 rotte prerenderizzate in locale, circa 1179 in CI con gli articoli), `provideClientHydration(withEventReplay())` (`app.config.ts:62`) |
| Router | rotte pubbliche duplicate sotto `:lang` (7 lingue, `langCanMatchGuard`), `withViewTransitions`, `withPreloading(SelectivePreloadStrategy)`, area `/dashboard` con `authGuard` e `unsavedChangesGuard` |
| UI | Angular Material/CDK `^21.2.14`, stili per componente in SCSS, tema chiaro/scuro con variabili CSS |
| i18n | `@ngx-translate/core 17` + http-loader; 7 file `frontend/public/i18n/*.json` (2994 chiavi, nessuna mancante) |
| Librerie pesanti (tutte lazy) | `pdfjs-dist ^6.2.108`, `pdf-lib 1.17.1` (import dinamico), `heic2any 0.0.4` (chunk da 1,3 MB), `driver.js`, `prismjs`, `socket.io-client 4.8.3` (nel chunk del chatbot), `dompurify`, `qrcode-generator` |
| Altro | `@sentry/angular`, service worker `sw-custom.js`, `rxjs ~7.8`, TypeScript `~5.9` |
| Test | vitest `4.1` (182 file, 1578 test), Playwright (136 test: axe, giro su 17 pagine × 4 larghezze, tastiera, mobile admin), backend Jest (937 test) |
| Backend | NestJS `^11` in `backend/`, API `/api/v1`, MongoDB, proxy e shell SEO su Apache (`frontend/public/.htaccess`) |
| Bundle iniziale | `main` 186 kB (39 kB trasferiti), iniziale totale 781 kB (202 kB trasferiti); stile globale 42 kB |

**Convenzioni osservate**
- Struttura: `core/` (servizi, guardie, navigazione), `shared/` (componenti, pipe, direttive), `features/` per area. **Attenzione:** la cartella `features/admin/` contiene sia l'area amministrativa (`/dashboard/*`) sia gli **strumenti pubblici del Lab** (`/lab/*`): il nome non dice cosa contiene.
- **Un solo registro di navigazione** (`core/navigation/nav-registry.json`, 70 voci) da cui derivano navbar, sidebar, ricerca, prerender e sitemap (`generate-sitemap.js`).
- 115 componenti, **tutti `OnPush`**. Stato: i componenti del Lab usano i signal; i componenti più vecchi (blog, chatbot, dashboard, form di amministrazione) usano campi + `markForCheck`. Iniezione: 67 componenti usano `inject()`, 53 hanno un costruttore.
- Testi: sempre `translate`, URL sempre con `| langUrl`; i lab «per ricerca» sono dati (`lab-intents.ts` + `lab_intents.*`).
- Test accanto al file (`*.spec.ts`); controlli di build in `scripts/` (`check-dist.js`, `blog-redirects.js`, `modulepreload-all.js`, …).

### 1.2 Tutte le voci di menu (anche condizionali e nascoste)

| Dove | Voci | Condizione |
|---|---|---|
| **Navbar desktop** (`navbar.component.ts:87-90`) | Chi sono, Tech Stack, Progetti, Servizi, Esperienza, Soft Skills, Contatti, Blog, Testimonianze, Dashboard | Testimonianze solo se `hasPublic()`; Dashboard solo se admin loggato. Il logo porta alla home |
| **Tab bar mobile** | Home, Progetti, Servizi, Altro (apre il drawer), Login/Account | solo sotto 900 px (`navbar.component.scss`, `.bottom-tabbar`) |
| **Drawer / sidebar** (`sidebar.component.ts`, `nav-registry` `sidebar:true`) — Lab | **AI & documenti**: Ricerca PDF, Libreria, Riassunto PDF, AI Formatter, Traduci PDF, AI PPT · **Workspace** · **Account**: I miei file · **Strumenti**: PDF Editor, Firma PDF, Comprimi PDF, Immagini, QR Code, Visualizzatore, Editor, Convertitore, OCR, Scanner | pubblico |
| **Drawer / sidebar** — Admin | **Panoramica**: Dashboard, Live chat, Contatti, Utenti, Assistente AI · **Contenuti**: Progetti, Blog, Esperienze, Chi sono, Testimonianze, Newsletter, Note | solo admin (`sidebarGroups(isAdmin)`) |
| **Footer** | Privacy, Cookie, Termini, LinkedIn, GitHub | sempre |
| **Palette Ctrl/Cmd+K** | le voci pubbliche con `search:true` del registro (comprese le 26 pagine «per ricerca») + azioni (installa app, cambio lingua); l'admin vede anche la dashboard | `searchableEntries()` |
| **Voci nascoste / senza menu** | `/lab` (indice, raggiunto da Lab), 26 pagine «per ricerca» `/lab/<intento>` (solo ricerca e sitemap), `/lab/open-file` (NON nel registro), `/search`, `/newsletter/confirm`, `/newsletter/unsubscribe`, `/dashboard/login`, `/dashboard/login/otp`, `/dashboard/register`, `/dashboard/blog/preview/:id`, `/dashboard/live-chat/:sessionId`, `/projects/:slug`, `/blog/:slug`, pagina 404 (`**`) | vedi rotte |
| **Condizioni globali** | chatbot (flag `chatbotEnabled`), passaggio a persona (`liveHandoffEnabled`), modulo contatti (`contactFormEnabled`), iscrizione newsletter (`newsletterSignupEnabled`), registrazione (`registrationEnabled`), manutenzione (`maintenanceMode` + `MaintenanceOverlay`), AI (`aiEnabled`) | `FeatureFlagsService` |

### 1.3 Mappa: voce di menu → rotta → file → dipendenze → complessità

| # | Voce di menu | Rotta | File principali | Dipendenze condivise | Complessità |
|---|---|---|---|---|---|
| T1 | (tutte le pagine) Navbar, tab bar «Home/Progetti/Servizi/Altro», drawer, footer, lang switcher, consent banner | tutte | shared/components/{navbar,sidebar,footer,lang-switcher,consent-banner,theme-toggle,search-overlay,breadcrumb} | AuthService, DrawerService, LanguageService, SearchOverlayService, TestimonialsService, nav-registry.json | **alta** |
| T2 | (strumenti del Lab) codice condiviso | /lab/* | features/admin/*/*.utils.ts + componenti degli strumenti | nessuna oggi: ogni componente ha la sua copia | **media** |
| T3 | (trasversale) codice dei componenti | tutte | componenti con stato a campi + markForCheck | ChangeDetectorRef, RxJS, FormBuilder | **alta** |
| T4 | (trasversale) i18n | tutte | frontend/public/i18n/*.json, core/i18n | ngx-translate 17 (http-loader) | **media** |
| T5 | (trasversale) qualità e test | — | frontend/angular.json, .github/workflows/ci.yml, componenti senza spec | vitest, Playwright, scripts/check-dist.js | **bassa** |
| T6 | (trasversale) gestione errori nei form e negli strumenti | tutte le pagine con chiamate API | 22 punti in 17 componenti | HttpClient, TranslateService, interceptor di errore | **media** |
| P1 | Home · Chi sono · Tech Stack · Servizi · Esperienza · Soft Skills (navbar e tab bar) | / (=/homepage), /about, /tech-stack, /services, /experience, /skills (+ prefisso lingua) | features/home/home.component.{ts,html,scss} | BlogService, TestimonialsService, LanguageService, SeoService, app-nav-icon, app-social-share, app-testimonials-wall | **alta** |
| P2 | Progetti (navbar e tab bar) | /projects, /projects/:slug (+ prefisso lingua) | features/projects/{projects-list,project-detail} | ProjectsService, SeoService, NotFoundReporterService, app-breadcrumb, ViewTransitionNameOnClickDirective | **media** |
| P3 | Blog (navbar) | /blog, /blog/:slug (+ prefisso lingua) | features/blog/{blog-list,blog-detail}, shared/utils/article-toc.ts | BlogService, PrismService, ReadingHistoryService, FeatureFlagsService, app-ad-unit, app-article-notes, app-newsletter-signup, app-social-share | **alta** |
| P4 | Testimonianze (navbar; compare solo se ce ne sono di pubbliche) | /testimonials (+ prefisso lingua) | features/testimonials, shared/components/{testimonials-wall,testimonial-proof,rating-stars,turnstile-widget} | TestimonialsService, Turnstile, app-breadcrumb | **media** |
| P5 | Contatti (navbar) | /contact (+ prefisso lingua) | features/contact/contact.component.{ts,html,scss} | ContactService, FeatureFlagsService, Turnstile, SeoService, app-breadcrumb | **media** |
| P6 | Privacy · Cookie · Termini (footer) | /privacy-policy, /cookie-policy, /terms (+ prefisso lingua) | features/legal/* | SeoService, ConsentService, app-breadcrumb | **bassa** |
| L0 | Lab (navbar) + elenco strumenti nella sidebar/drawer | /lab, e le 26 rotte `lab/<intento>` generate da `LAB_INTENTS` | features/admin/tools, core/navigation/{lab-intents,lab-tools}.ts, shared/components/{lab-tool-info,lab-next-steps} | LabInfoService, LabActivityService, WorkspaceService, nav-registry | **alta** |
| L1 | Workspace (sidebar Lab, gruppo «Workspace») | /lab/workspace, /lab/open-file | features/admin/{workspace,open-file}, core/services/workspace.service.ts | usato da circa 18 componenti | **media** |
| L2 | I miei file (sidebar Lab, gruppo «Account») | /lab/i-miei-file (non prerenderizzata) | features/admin/my-saved-results | SavedResultsService, AuthService, AuthModalService | **media** |
| L3 | Ricerca PDF (sidebar Lab, gruppo «AI & documenti») | /lab/pdf-search (+ proxy `/api/v1/pdf-search/proxy`) | features/admin/pdf-search, core/services/pdf-search.service.ts, backend/src/pdf-search | PdfjsService, LibraryService, WorkspaceService, LabInfoService | **alta** |
| L4 | Libreria (sidebar Lab) | /lab/library | features/admin/library, core/services/{library.service,library-chat.service}.ts | IndexedDB, PdfjsService, WorkspaceService, LibraryChatService | **alta** |
| L5 | Riassunto PDF (sidebar Lab, «AI & documenti») | /lab/pdf-summary | features/admin/pdf-summary | AuthService, AuthModalService, SavedResultsService, AiQuota, NetworkStatusService, Upload | **media** |
| L6 | AI Formatter (sidebar Lab) | /lab/ai-formatter | features/admin/ai-formatter, core/services/ai-formatter.service.ts | AuthService, AiQuota, SavedResultsService, DomSanitizer | **media** |
| L7 | Traduci PDF (sidebar Lab) | /lab/pdf-translate | features/admin/pdf-translate, core/services/pdf-translate.service.ts | AuthService, AiQuota, SavedResultsService, DomSanitizer (resource URL) | **alta** |
| L8 | AI PPT (sidebar Lab) | /lab/ai-ppt | features/admin/ai-ppt, core/services/ai-ppt.service.ts | AuthService, AiQuota, SavedResultsService, pdf-lib (import dinamico) | **alta** |
| L9 | PDF Editor (sidebar Lab) + 4 pagine «per ricerca» | /lab/pdf-editor + /lab/merge-pdf, /lab/split-pdf, /lab/rotate-pdf, /lab/edit-pdf | features/admin/pdf-editor | PdfjsService, WorkspaceService, LabInfoService, SampleFileButton, pdf-lib (dinamico) | **media** |
| L10 | Firma PDF (sidebar Lab) + «Compila PDF» | /lab/sign-pdf + /lab/fill-pdf | features/admin/sign-pdf | PdfjsService, WorkspaceService, pdf-lib (dinamico), SampleFileButton | **alta** |
| L11 | Comprimi PDF (sidebar Lab) + «Riduci dimensione PDF» | /lab/compress-pdf + /lab/reduce-pdf-size | features/admin/compress-pdf | PdfjsService, pdf-lib (dinamico), WorkspaceService | **media** |
| L12 | Immagini (sidebar Lab) + 5 pagine «per ricerca» | /lab/image-tools + /lab/heic-to-jpg, /lab/resize-image, /lab/compress-image, /lab/webp-to-jpg, /lab/jpg-to-webp | features/admin/image-tools | WorkspaceService, heic2any (dinamico, circa 1,3 MB), buildZip | **media** |
| L13 | QR Code (sidebar Lab) + 3 pagine «per ricerca» | /lab/qr-code + /lab/wifi-qr-code, /lab/whatsapp-qr-code, /lab/vcard-qr-code | features/admin/qr-code | qrcode-generator (import statico, ok perché lazy), WorkspaceService | **media** |
| L14 | Visualizzatore (sidebar Lab, «Strumenti») | /lab/viewer | features/admin/viewer | PdfjsService, LibraryService, WorkspaceService, app-ask-document, SampleFileButton | **alta** |
| L15 | Editor (sidebar Lab) | /lab/editor | features/admin/editor | ConversionService, WorkspaceService, DOMPurify | **media** |
| L16 | Convertitore (sidebar Lab) + PDF→Word, Word→PDF, JPG→PDF, PDF→JPG, Excel→PDF, PNG→JPG, WebP→PNG, JPG→PNG, HTML→PDF, PDF→TXT, TXT→PDF | /lab/convert + 11 rotte `lab/<intento>` che usano `convert` (pdf-to-word, word-to-pdf, jpg-to-pdf, pdf-to-jpg, excel-to-pdf, png-to-jpg, webp-to-png, jpg-to-png, html-to-pdf, pdf-to-txt, txt-to-pdf) | features/admin/convert, core/services/conversion.service.ts | ConversionService (API), WorkspaceService, LabInfoService, DomSanitizer | **alta** |
| L17 | OCR (sidebar Lab) + «Immagine in testo» | /lab/ocr + /lab/image-to-text | features/admin/ocr, core/services/ocr.service.ts | OcrService, PdfjsService, LibraryService, AuthService, SavedResultsService | **media** |
| L18 | Scanner (sidebar Lab) | /lab/scanner | features/admin/scanner | ConversionService, OcrService, WorkspaceService, fotocamera (`getUserMedia`) | **alta** |
| G1 | Pulsante chat flottante (tutte le pagine) | tutte (componente differito `@defer (on idle)`, `app.component.ts:125-127`) | features/chatbot, core/services/{chatbot.service,live-handoff.service}.ts | ChatbotService, LiveHandoffService (socket.io), FeatureFlagsService | **alta** |
| G2 | Icona di ricerca (navbar) e scorciatoia Ctrl/Cmd+K | overlay su tutte le pagine; pagina `/search` | shared/components/search-overlay, features/search, core/services/{search,site-search,search-overlay,admin-search}.service.ts | SearchService, SiteSearchService, AdminSearchService, nav-registry | **media** |
| G3 | Riquadro iscrizione (blog, footer) e pagine dei link nelle email | /newsletter/confirm, /newsletter/unsubscribe (non nei menu) | features/newsletter, shared/components/newsletter-signup | NewsletterService, FeatureFlagsService (`newsletterSignupEnabled`) | **bassa** |
| A1 | Dashboard (navbar admin; sidebar «Panoramica») | /dashboard | features/admin/dashboard (+ panels, sections, components) | AdminDashboardService, AdminNotificationsService, AdminAttentionService, feature flags | **alta** |
| A2 | Live chat (sidebar «Panoramica») | /dashboard/live-chat, /dashboard/live-chat/:sessionId | features/admin/{live-chat,live-chat-list} | SOCKET_IO (token), AdminAttentionService, AuthService | **media** |
| A3 | Contatti (sidebar «Panoramica») | /dashboard/contacts | features/admin/contacts-inbox | AdminDashboardService | **bassa** |
| A4 | Utenti (sidebar «Panoramica») | /dashboard/users | features/admin/users-manage | UsersAdminService, AuthService | **bassa** |
| A5 | Assistente AI (sidebar «Panoramica») | /dashboard/ai | features/admin/ai-assistant | ChatbotService, AuthService, app-profile-photo | **media** |
| A6 | Progetti · Esperienze · Chi sono (sidebar «Contenuti») | /dashboard/projects, /dashboard/experiences, /dashboard/about | features/admin/{projects-manage,experiences-manage,about-manage} | ProjectsService, ExperiencesService, AboutService, app-translations-editor, unsavedChangesGuard | **media** |
| A7 | Blog (sidebar «Contenuti») | /dashboard/blog, /dashboard/blog/preview/:id | features/admin/blog-manage (+ components/blog-pdf-upload) | BlogService (admin), AI (bozza da PDF), unsavedChangesGuard, BlogDetail (anteprima) | **alta** |
| A8 | Testimonianze (sidebar «Contenuti») | /dashboard/testimonials | features/admin/testimonials-manage | TestimonialsAdminService, app-rating-stars | **bassa** |
| A9 | Newsletter (sidebar «Contenuti») | /dashboard/newsletter | features/admin/newsletter-manage (+ campaigns) | NewsletterAdminService | **media** |
| A10 | Note (sidebar «Contenuti») | /dashboard/notes | features/admin/notes-manage, shared/services/notes.service.ts | NotesService | **bassa** |
| A11 | Login / Account (tab bar mobile, navbar) | /dashboard/login, /dashboard/login/otp, /dashboard/register (+ finestra di accesso `AuthModalService`) | features/admin/auth/{login,otp-login,register} | AuthService, AuthModalService, Turnstile, SessionTimeoutModal | **media** |

*Complessità = dimensione e numero di dipendenze del codice (righe, servizi condivisi, rotte collegate), non difficoltà del compito.*

### 1.4 Cosa condividono le sezioni (dipendenze tra sezioni)

| Elemento condiviso | Dove vive | Chi lo usa | Se lo cambi |
|---|---|---|---|
| Registro di navigazione | `core/navigation/nav-registry.json` | navbar, sidebar, palette, prerender, sitemap, hub `/lab` | cambia menu, ricerca e sitemap insieme |
| `WorkspaceService` (passaggio file) | `core/services/workspace.service.ts` | circa 18 componenti del Lab | un cambio di firma rompe tutti gli strumenti |
| `LabInfoService` + `<app-lab-tool-info>` | `shared/components/lab-tool-info` | tutte le pagine del Lab (strumenti e 26 intenti) | cambia testi SEO e dati strutturati di ~40 URL |
| `PdfjsService` | `core/services/pdfjs.service.ts` | Ricerca PDF, Libreria, Visualizzatore, PDF Editor, Firma, Comprimi, OCR | memoria e lettura pagine |
| `LanguageService` / `| langUrl` / `SeoService` | `core/services`, `shared/pipes` | tutte le pagine | URL e lingua |
| `AuthService` + `AuthModalService` | `core/services` | strumenti AI, I miei file, area admin, navbar | accesso e quota |
| `FeatureFlagsService` | `core/services` | chatbot, contatti, newsletter, AI, registrazione, manutenzione | disattiva funzioni intere |
| `<app-breadcrumb>`, `<app-nav-icon>`, `<app-social-share>`, `<app-newsletter-signup>`, `<app-ai-quota>`, `<app-request-progress>` | `shared/components` | molte sezioni | un cambio tocca tutte |
| Tema e token CSS | `src/styles.scss` (42 kB) | tutti | coerenza visiva e contrasto (`theme-contrast.spec.ts`) |
| Lingue | `public/i18n/*.json` | tutte | ogni chiave nelle 7 lingue |

**Dipendenze tra sezioni che contano per l'ordine dei lavori:** T1 → tutte le pagine; T2 e T6 → tutti gli strumenti del Lab; L0 (indice e intenti) → L5–L18; L1 (Workspace) → L3, L4, L9–L18; P3 (Blog) → A7 (gestione blog); P4 → A8; G1 (chatbot) → A2 (live chat); G3 → A9.

---

## FASE 2 — Sommario dell'audit per sezione

Legenda: **impatto** alto/medio/basso sull'utente o sul rischio; **sforzo** basso/medio/alto per correggere. Ogni problema è descritto con file e righe nel prompt della sezione (Fase 3).

### 2.1 Risultati trasversali misurati

| Misura | Risultato |
|---|---|
| Errori JavaScript su 58 rotte (320 e 1280 px) | **nessuno** |
| Scroll orizzontale | **nessuno** |
| H1 per pagina | **1 in tutte** |
| Controlli sotto 44×44 px a 320 px (touch) | **da 7 a 30 per pagina**: 7 sono sempre del chrome condiviso; le pagine peggiori sono `/lab/editor` (30), `/lab/convert` e i suoi 11 intenti (24–25), `/testimonials` (20), `/blog` (19), `/lab/i-miei-file` (19), `/contact` (18) |
| Componenti non `OnPush` | **0 su 115** |
| `<button>` senza `type` | **201** nei template (5 dentro `<form>` di amministrazione) |
| Stato a campi + `markForCheck` in app zoneless | **14 componenti** |
| Messaggi d'errore del server mostrati grezzi | **22 punti in 17 componenti** |
| Funzione «byte → testo» duplicata | **8 volte** |
| Componenti senza alcun test | **32** |
| Lint | **assente** nel frontend; in CI è `|| true` |
| Traduzioni | 2994 chiavi × 7 lingue, **nessuna mancante**; una decina di stringhe in inglese fisse nei template |
| Immagini | 23 `<img>` su 31 senza `width/height`, 22 senza `loading`; `NgOptimizedImage` solo nel blog |
| Bundle | iniziale 781 kB (202 kB trasferiti); `home.component.scss` 41 kB sopra il budget originario di 30 kB |

### 2.2 Problemi principali per sezione (il primo di ogni prompt)

| # | Sezione | N. problemi | Problema principale | Impatto | Sforzo |
|---|---|---|---|---|---|
| T1 | Trasversale — Barra di navigazione, tab bar mobile, footer, selettore lingua, banner cookie | 5 | Aree di tocco sotto i 44 px nel chrome condiviso (misura sopra); sono presenti in tutte le pagine e su telefono. | alto | basso |
| T2 | Trasversale — Funzioni duplicate negli strumenti del Lab (dimensioni file, download, appunti, URL temporanei) | 3 | Il formattatore di byte esiste in 8 versioni, con arrotondamenti e unità che possono differire tra uno strumento e l'altro. | medio | basso |
| T3 | Trasversale — Stato dei componenti in un'app zoneless, sottoscrizioni, tipi deboli e pulsanti senza `type` | 4 | Stato a campi con markForCheck in un'app zoneless: ogni nuova modifica asincrona dimenticata lascia la vista ferma. Non è un bug oggi, è un rischio. | medio | alto |
| T4 | Trasversale — Testi, traduzioni e peso del file delle lingue | 3 | Etichette accessibili e titoli di iframe in inglese, senza traduzione. | medio | basso |
| T5 | Trasversale — Strumenti di controllo: lint assente, componenti senza test, controlli in CI | 3 | Nessun controllo statico (lint) nel frontend: errori di stile, `any`, import inutili e regole di accessibilità dei template non vengono mai control… | alto | medio |
| T6 | Trasversale — Messaggi di errore delle API mostrati all'utente (testo del server, in inglese) | 2 | Testo grezzo del server mostrato all'utente in 22 punti (vedi FILE COINVOLTI). | alto | medio |
| L0 | Lab — pagina indice /lab e pagine «per ricerca» (26 pagine di intento) | 5 | I dati strutturati di `/lab` sono una lista scritta a mano di 17 strumenti con origine fissa `https://gentsallaku.it`, separata dal registro e senz… | alto | medio |
| L1 | Workspace (passaggio del file tra strumenti) e «Apri file» | 4 | Il componente Workspace non ha test dedicati, ma regge il passaggio dei file tra gli strumenti. | alto | medio |
| L16 | Convertitore di file (e 11 pagine «per ricerca») | 5 | Nessun test dedicato per un componente da 644 righe che serve 12 URL. | alto | medio |
| P1 | Home (e le rotte-sezione: Chi sono, Tech Stack, Servizi, Esperienza, Soft Skills) | 6 | Il foglio di stile del componente è di 1514 righe (circa 41 kB) e supera il limite iniziale di 30 kB (alzato a 35 kB in `angular.json:106` per far … | medio | medio |
| P3 | Blog (elenco e articolo) | 5 | Nel blog gli articoli contengono HTML scritto a mano: nel testo di alcuni c'erano un secondo `<h1>` e immagini senza `alt`. La pulizia è fatta a ru… | medio | basso |
| P5 | Contatti | 4 | Etichette accessibili in inglese non tradotte su form e riquadro informazioni. | medio | basso |
| G1 | Chatbot e passaggio a una persona (live handoff) | 4 | 632 righe, stato a campi con 13 `markForCheck/detectChanges` in app zoneless, 9 sottoscrizioni, 5 `<button>` senza `type`. | alto | alto |
| P2 | Progetti (elenco e dettaglio) | 4 | L'elenco non ha nessun test dedicato e ha 2 sottoscrizioni HTTP senza cancellazione; l'osservatore «reveal» è globale. | medio | basso |
| L3 | Ricerca PDF | 6 | Il lettore scarica l'intero PDF prima di mostrare la prima pagina e il proxy tiene il file in memoria (fino a 100 MB): con file grandi su rete mobi… | alto | alto |
| P4 | Testimonianze | 3 | Con 0 testimonianze la pagina è indicizzabile solo dopo la risposta dell'API (`res.total ?? res.data?.length ?? 0` in `testimonials.component.ts:10… | medio | basso |
| L4 | Libreria | 3 | Componente da 563 righe; unico `setTimeout` senza clear; formattatore di dimensioni duplicato (T2). | medio | medio |
| L10 | Firma PDF / Compila PDF | 4 | Componente da 850 righe; 5 `any`. | medio | alto |
| L14 | Visualizzatore PDF | 3 | 20 `<button>` senza `type`; 4 `any`. | medio | basso |
| L2 | I miei file (risultati salvati) | 3 | 5 sottoscrizioni senza cancellazione e 4 `<button>` senza `type`. | medio | basso |
| L5 | Riassunto PDF (AI) | 3 | Nessun test dedicato; `<button>` senza `type`; timer senza clear; sottoscrizione senza cancellazione. | medio | basso |
| L6 | AI Formatter | 3 | L'anteprima aggira il sanitizer di Angular (`bypassSecurityTrustHtml`) con un convertitore Markdown manuale. Il convertitore esegue l'escape di `& … | alto | basso |
| L7 | Traduci PDF (AI) | 4 | Nessun test dedicato; 15 `<button>` senza `type`; URL temporanei e timer. | medio | basso |
| L8 | AI PPT (presentazioni) | 3 | Nessun test dedicato; 20 `<button>` senza `type`; timer senza clear. | medio | basso |
| L9 | PDF Editor (Unisci, Dividi, Ruota, Modifica PDF) | 3 | Nessun `ngOnDestroy`: gli URL delle anteprime e il documento pdf.js non vengono liberati alla chiusura della pagina; 8 `<button>` senza `type`; `any`. | medio | basso |
| L12 | Strumenti immagine (HEIC→JPG, ridimensiona, comprimi, WebP↔JPG) | 3 | Il chunk HEIC da 1,3 MB si scarica al primo file HEIC: da verificare che l'utente veda un avanzamento e che il tempo di attesa sia comunicato. | medio | basso |
| L15 | Editor di documenti | 3 | 30 controlli sotto 44 px a 320 px (23 oltre il chrome): barra degli strumenti e pulsanti «Importa/HTML» da 37 px di altezza; campo nome documento d… | alto | medio |
| L11 | Comprimi PDF / Riduci dimensione | 3 | Caricamento a rete ferma di 1661 ms (misura singola, API simulata) contro circa 1000 ms delle altre pagine: da riconfermare con più misure. | medio | medio |
| L13 | Generatore QR (testo, URL, Wi-Fi, WhatsApp, vCard) | 4 | 22 usi di `$any($event.target).value` nel template: tipi deboli. | medio | basso |
| L17 | OCR (testo da immagine/PDF) | 3 | Nessun `ngOnDestroy`; 9 `<button>` senza `type`; 6 timer senza clear; formattatore di byte duplicato. | medio | basso |
| L18 | Scanner documenti (fotocamera) | 3 | 16 `<button>` senza `type`; 6 timer senza clear (alcuni revocano URL dopo 4 s). | medio | basso |
| G2 | Ricerca nel sito (palette Ctrl+K) e pagina /search | 3 | La pagina `/search` non ha test dedicati e usa stato a campi con 5 `markForCheck`; la palette ha una sottoscrizione senza cancellazione e un timer … | medio | basso |
| P6 | Pagine legali (Privacy, Cookie, Termini) | 2 | Cookie e privacy non hanno test dedicati: un cambio di consenso o un testo mancante in una lingua non verrebbe notato dai test dei componenti. | alto | basso |
| G3 | Newsletter (iscrizione, conferma, disiscrizione) | 3 | Nessun test dedicato per conferma, disiscrizione e iscrizione; sottoscrizioni senza cancellazione. | medio | basso |
| A1 | Dashboard — Panoramica | 4 | Componente da 880 righe con stato a campi e 6 sottoscrizioni; 2 `<button>` senza `type`. | alto | alto |
| A2 | Dashboard — Live chat (elenco e conversazione) | 3 | Stato a campi con 12 `markForCheck`; 2 sottoscrizioni senza cancellazione (una è probabilmente al socket); 1 solo test. | alto | medio |
| A6 | Dashboard — Contenuti: Progetti, Esperienze, Chi sono (form di gestione) | 4 | `<button>` senza `type` DENTRO i `<form>`: diventano pulsanti di invio e possono salvare per errore. | alto | basso |
| A3 | Dashboard — Contatti (posta in arrivo) | 2 | Da verificare (non provato): segnare come letto/archiviare, filtro per stato, ricerca, risposta via email. | medio | medio |
| A4 | Dashboard — Utenti | 2 | Errore del server grezzo (T6). | medio | basso |
| A5 | Dashboard — Assistente AI | 3 | Testi di introduzione e segnaposto scritti a mano in italiano nel template (`ai-assistant.component.ts:30,101,116`): non passano dalla traduzione. | basso | basso |
| A7 | Dashboard — Blog (gestione articoli) | 4 | 956 righe, nessun test dedicato, stato a campi con 15 `markForCheck/detectChanges`, 6 sottoscrizioni, `valueChanges` (righe 415 e 428). | alto | alto |
| A8 | Dashboard — Testimonianze (moderazione) | 2 | 11 `<button>` senza `type`; 3 sottoscrizioni senza cancellazione; nessun test. | medio | basso |
| A9 | Dashboard — Newsletter (iscritti e campagne) | 2 | Invio campagne: da verificare anteprima, invio di prova a se stessi, conferma con numero di destinatari, protezione dal doppio invio. | alto | medio |
| A10 | Dashboard — Note | 1 | 6 `<button>` senza `type`; 2 sottoscrizioni senza cancellazione. | basso | basso |
| A11 | Accesso: login, registrazione, codice OTP | 4 | Errori del server mostrati grezzi in login/OTP/registrazione (T6): sono il punto in cui un utente si blocca. | alto | medio |

---

## Ordine consigliato dei prompt (dal più rischioso/impattante al meno) e dipendenze

| Ordine | Prompt | Sezione | Priorità | Da fare prima |
|---|---|---|---|---|
| 1 | T1 | Trasversale — Barra di navigazione, tab bar mobile, footer, selettore lingua, banner cookie | ALTA (da fare per prima) | Nessun prerequisito |
| 2 | T2 | Trasversale — Funzioni duplicate negli strumenti del Lab (dimensioni file, download, appunti, URL temporanei) | ALTA (prima degli strumenti del Lab) | Va fatta prima dei prompt degli strumenti del Lab (L3–L18): crea le funzioni comuni che quegli strumenti poi useranno |
| 3 | T3 | Trasversale — Stato dei componenti in un'app zoneless, sottoscrizioni, tipi deboli e pulsanti senza `type` | MEDIA | Fare dopo T1 e T2 |
| 4 | T4 | Trasversale — Testi, traduzioni e peso del file delle lingue | MEDIA | Si può fare in parallelo con T1 |
| 5 | T5 | Trasversale — Strumenti di controllo: lint assente, componenti senza test, controlli in CI | MEDIA | Fare presto: i criteri di accettazione di tutti i prompt dipendono da questo |
| 6 | T6 | Trasversale — Messaggi di errore delle API mostrati all'utente (testo del server, in inglese) | ALTA | Dopo T2 |
| 7 | L0 | Lab — pagina indice /lab e pagine «per ricerca» (26 pagine di intento) | ALTA | Dopo T1 e T2 |
| 8 | L1 | Workspace (passaggio del file tra strumenti) e «Apri file» | ALTA | Dopo T2 |
| 9 | L16 | Convertitore di file (e 11 pagine «per ricerca») | ALTA | Dopo L0 e T2/T6 |
| 10 | P1 | Home (e le rotte-sezione: Chi sono, Tech Stack, Servizi, Esperienza, Soft Skills) | ALTA | Dopo T1 |
| 11 | P3 | Blog (elenco e articolo) | ALTA | Dopo T1 e T5 (il controllo `check-dist` sugli articoli) |
| 12 | P5 | Contatti | ALTA | Dopo T1 |
| 13 | G1 | Chatbot e passaggio a una persona (live handoff) | ALTA | Dopo T1 e T6 |
| 14 | P2 | Progetti (elenco e dettaglio) | MEDIA | Dopo T1 |
| 15 | L3 | Ricerca PDF | MEDIA | Dopo T6 |
| 16 | P4 | Testimonianze | MEDIA | Dopo T1 |
| 17 | L4 | Libreria | MEDIA | Dopo L1 (Workspace) |
| 18 | L10 | Firma PDF / Compila PDF | MEDIA | Dopo T2 |
| 19 | L14 | Visualizzatore PDF | MEDIA | Dopo L1 e T2 |
| 20 | L2 | I miei file (risultati salvati) | MEDIA | Dopo T6 (errori tradotti) |
| 21 | L5 | Riassunto PDF (AI) | MEDIA | Dopo T2 e T6 |
| 22 | L6 | AI Formatter | MEDIA | Dopo T2 e T6 |
| 23 | L7 | Traduci PDF (AI) | MEDIA | Dopo T2 e T6 |
| 24 | L8 | AI PPT (presentazioni) | MEDIA | Dopo T2 e T6 |
| 25 | L9 | PDF Editor (Unisci, Dividi, Ruota, Modifica PDF) | MEDIA | Dopo L0 (hub e intenti) e T2 |
| 26 | L12 | Strumenti immagine (HEIC→JPG, ridimensiona, comprimi, WebP↔JPG) | MEDIA | Dopo T2 |
| 27 | L15 | Editor di documenti | MEDIA | Dopo T2 e T6 |
| 28 | L11 | Comprimi PDF / Riduci dimensione | BASSA | Dopo T2 |
| 29 | L13 | Generatore QR (testo, URL, Wi-Fi, WhatsApp, vCard) | BASSA | Dopo T2 |
| 30 | L17 | OCR (testo da immagine/PDF) | MEDIA | Dopo T2 e T6 |
| 31 | L18 | Scanner documenti (fotocamera) | MEDIA | Dopo T2 e T6 |
| 32 | G2 | Ricerca nel sito (palette Ctrl+K) e pagina /search | MEDIA | Dopo T1 (la palette è raggiunta dal chrome) |
| 33 | P6 | Pagine legali (Privacy, Cookie, Termini) | BASSA | Nessun prerequisito |
| 34 | G3 | Newsletter (iscrizione, conferma, disiscrizione) | MEDIA | Dopo T6 |
| 35 | A1 | Dashboard — Panoramica | ALTA | Dopo T3 (stato) e T6 |
| 36 | A2 | Dashboard — Live chat (elenco e conversazione) | ALTA | Dopo G1 (il chatbot è l'altro lato del canale) |
| 37 | A6 | Dashboard — Contenuti: Progetti, Esperienze, Chi sono (form di gestione) | ALTA | Dopo T3 e T5 |
| 38 | A3 | Dashboard — Contatti (posta in arrivo) | MEDIA | Dopo A1 |
| 39 | A4 | Dashboard — Utenti | MEDIA | Dopo A1 |
| 40 | A5 | Dashboard — Assistente AI | MEDIA | Dopo T3 |
| 41 | A7 | Dashboard — Blog (gestione articoli) | ALTA | Dopo P3 (Blog pubblico) e T3 |
| 42 | A8 | Dashboard — Testimonianze (moderazione) | MEDIA | Dopo P4 |
| 43 | A9 | Dashboard — Newsletter (iscritti e campagne) | MEDIA | Dopo G3 |
| 44 | A10 | Dashboard — Note | BASSA | Nessun prerequisito |
| 45 | A11 | Accesso: login, registrazione, codice OTP | ALTA | Dopo T1 e T6 |

**Regola di base:** fai prima i trasversali T1–T6 (chrome, utilità comuni, stato, i18n, strumenti, errori), poi L0 e L1 (indice del Lab e Workspace), poi le sezioni pubbliche ad alto traffico (Home, Blog, Contatti), poi gli strumenti del Lab, infine l'area amministrativa e le pagine a bassa priorità.

---

## FASE 3 — Prompt, uno per voce di menu

Ogni prompt è autonomo: incolla il blocco di testo in una nuova sessione. I prompt dei trasversali (T1–T6) vengono per primi.

### T1. Trasversale — Barra di navigazione, tab bar mobile, footer, selettore lingua, banner cookie  —  priorità ALTA (da fare per prima)  ·  complessità alta

**Da fare prima:** Nessun prerequisito. Va fatta PRIMA delle singole sezioni: i problemi di tocco e accessibilità qui sono presenti in tutte le 58 pagine pubbliche.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Trasversale — Barra di navigazione, tab bar mobile, footer, selettore lingua, banner cookie» del mio sito (repo gents88/site-sallaku).

CONTESTO
- La navigazione è definita dal registro unico `frontend/src/app/core/navigation/nav-registry.json` (70 voci). Navbar desktop = `navbarEntries()`; mobile = tab bar in basso + drawer (`sidebar`); la voce «Testimonianze» compare solo se `TestimonialsService.hasPublic()` (`navbar.component.ts:68,88`); la voce «Dashboard» solo per l'admin (`navbar.component.ts:81,89`).
- Misura reale (Chromium, 320 px touch, 58 rotte pubbliche, API simulata): ogni pagina ha almeno 7 controlli sotto 44×44 px, tutti del chrome condiviso: logo 38×38, ricerca 40×40, selettore lingua 81×29, tema 40×40, link «Cookie Policy» del banner 87×27, «Chiudi il menu» 30×30, briciola «Home» 31×24 e «Lab» 23×24, logo footer 34×34, icone social del footer 32×32.
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/shared/components/navbar/navbar.component.html` (151 righe)
- `frontend/src/app/shared/components/navbar/navbar.component.scss` (624 righe)
- `frontend/src/app/shared/components/navbar/navbar.component.spec.ts` (113 righe)
- `frontend/src/app/shared/components/navbar/navbar.component.ts` (283 righe)
- `frontend/src/app/shared/components/sidebar/sidebar.component.html` (155 righe)
- `frontend/src/app/shared/components/sidebar/sidebar.component.scss` (738 righe)
- `frontend/src/app/shared/components/sidebar/sidebar.component.spec.ts` (241 righe)
- `frontend/src/app/shared/components/sidebar/sidebar.component.ts` (598 righe)
- `frontend/src/app/shared/components/footer/footer.component.html` (55 righe)
- `frontend/src/app/shared/components/footer/footer.component.scss` (173 righe)
- `frontend/src/app/shared/components/footer/footer.component.ts` (32 righe)
- `frontend/src/app/shared/components/lang-switcher/lang-switcher.component.spec.ts` (37 righe)
- `frontend/src/app/shared/components/lang-switcher/lang-switcher.component.ts` (118 righe)
- `frontend/src/app/shared/components/consent-banner/consent-banner.component.html` (81 righe)
- `frontend/src/app/shared/components/consent-banner/consent-banner.component.scss` (371 righe)
- `frontend/src/app/shared/components/consent-banner/consent-banner.component.spec.ts` (159 righe)
- `frontend/src/app/shared/components/consent-banner/consent-banner.component.ts` (154 righe)
- `frontend/src/app/shared/components/breadcrumb/breadcrumb.component.html` (18 righe)
- `frontend/src/app/shared/components/breadcrumb/breadcrumb.component.scss` (56 righe)
- `frontend/src/app/shared/components/breadcrumb/breadcrumb.component.ts` (27 righe)
- `frontend/src/app/app.component.ts` (shell: skip link, main, chatbot differito)
DIPENDENZE
- `core/navigation/nav-registry.{ts,json}`, `lab-tools.ts`, `route-prefetch.service.ts`
- AuthService, DrawerService, LanguageService, SearchOverlayService, AuthModalService, TestimonialsService
- Tutte le pagine usano `<app-breadcrumb>`: un cambio lì tocca tutte le sezioni

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Accessibilità] impatto alto · sforzo basso — Aree di tocco sotto i 44 px nel chrome condiviso (misura sopra); sono presenti in tutte le pagine e su telefono.
   evidenza: misura a runtime: logo 38×38, ricerca 40×40, lingua 81×29, tema 40×40, consent-link 87×27, close-btn 30×30, breadcrumb 31×24 / 23×24, footer-logo 34×34, social-link 32×32
2. [Contenuti/i18n] impatto medio · sforzo basso — Etichetta accessibile del selettore lingua scritta a mano in inglese e non tradotta.
   evidenza: `shared/components/lang-switcher/lang-switcher.component.ts:13` → `[attr.aria-label]="'Change language'"`
3. [Codice] impatto basso · sforzo basso — Nel selettore lingua 2 `<button>` senza `type`.
   evidenza: `shared/components/lang-switcher/lang-switcher.component.ts`: 2 `<button>` senza `type` (righe 13, 20)
4. [UX] impatto medio · sforzo basso — La voce «Testimonianze» appare/scompare in base a una chiamata API: il menu può cambiare dopo il caricamento (salto di layout) e non è chiaro in che stato sia durante il caricamento.
   evidenza: `navbar.component.ts:68,88` (`hasPublic()`)
5. [Performance] impatto basso · sforzo basso — Su schermi larghi lo scroll e il resize sono ascoltati con `fromEvent` (passivo) e `ResizeObserver`: da confermare che siano tutti disattivati alla distruzione.
   evidenza: `navbar.component.ts:129,136,146` (da verificare a runtime, non provato)

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Portare a 44×44 px l'area di tocco di logo, ricerca, tema, lingua, chiudi-menu, briciole di pane, logo e social del footer e link «Cookie Policy», SOLO per `@media (pointer: coarse)` (su desktop l'aspetto non cambia). Si può ingrandire l'area cliccabile con padding o pseudo-elemento senza spostare il layout visibile. Verifica misurando con Playwright a 320 e 390 px: nessun controllo del chrome sotto 44 px.
2. Tradurre l'etichetta del selettore lingua con una chiave nuova (per esempio `lang_switcher.aria`) nelle 7 lingue e aggiungere `type="button"` ai due pulsanti.
3. Evitare il salto di layout della voce «Testimonianze»: riservare lo spazio o mostrare la voce solo quando lo stato è noto, senza richiamare l'API più volte.
4. Verificare con un test (vitest) che navbar/sidebar rimuovano listener e observer alla distruzione, e correggere se non è così.
5. Aggiungere un test e2e che fallisca se un controllo del chrome scende sotto 44 px su 320 e 390 px (estendi `frontend/e2e/sweep.spec.ts` o un nuovo spec).

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- il registro `nav-registry.json` e le etichette delle voci;
- l'ordine e il numero delle voci del menu;
- il comportamento del focus trap del drawer (test in `e2e/focus-dialogs.spec.ts`).

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Su 320 e 390 px nessun controllo del chrome condiviso è sotto 44×44 px (verifica misurata, non a occhio) e non compare scroll orizzontale.
10. (specifico di questa sezione) Su desktop gli screenshot di navbar e footer prima/dopo sono identici a occhio.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.

DOMANDE APERTE (chiedimele prima di iniziare)
- Vuoi che la voce «Testimonianze» resti condizionata dal fatto che esistano testimonianze pubbliche?
```

### T2. Trasversale — Funzioni duplicate negli strumenti del Lab (dimensioni file, download, appunti, URL temporanei)  —  priorità ALTA (prima degli strumenti del Lab)  ·  complessità media

**Da fare prima:** Va fatta prima dei prompt degli strumenti del Lab (L3–L18): crea le funzioni comuni che quegli strumenti poi useranno.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Trasversale — Funzioni duplicate negli strumenti del Lab (dimensioni file, download, appunti, URL temporanei)» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Gli strumenti del Lab (cartella `features/admin/*`) ripetono le stesse piccole funzioni invece di condividerle.
- Misurato con grep sul codice (non a runtime): il formattatore di byte è definito 8 volte; `navigator.clipboard.writeText` compare in 11 punti; `URL.createObjectURL` in 27; il download con `<a download>` in 18.
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/pdf-translate/pdf-translate.component.ts:421` (`formatBytes`)
- `.../ai-ppt/ai-ppt.component.ts:308` (`formatBytes`)
- `.../library/library.component.ts:554` (`formatSize`)
- `.../pdf-summary/pdf-summary.component.ts:327` (`formatSize`)
- `.../ocr/ocr.component.ts:341` (`formatSize`)
- `.../compress-pdf/compress-pdf.utils.ts:69` (`formatBytes`)
- `.../image-tools/image-tools.utils.ts:160` (`formatBytes`)
- `.../dashboard/panels/server-health-panel.component.ts:6` (`formatBytes`)
- Punti con download/URL temporanei/appunti: scanner, ocr, sign-pdf, compress-pdf, convert, editor, qr-code, library, workspace, pdf-summary, pdf-translate, ai-formatter, ai-ppt, pdf-search, ai-assistant
DIPENDENZE
- `shared/utils/` (cartella dove mettere il codice comune: oggi contiene solo utilità piccole)
- WorkspaceService e SnackbarService (già condivisi)

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice] impatto medio · sforzo basso — Il formattatore di byte esiste in 8 versioni, con arrotondamenti e unità che possono differire tra uno strumento e l'altro.
   evidenza: righe elencate in FILE COINVOLTI (grep `formatBytes|formatSize`)
2. [Codice/Performance] impatto medio · sforzo medio — URL temporanei (`createObjectURL`) creati in 27 punti con revoca a mano: nei punti che usano `setTimeout(() => revoke, 4000)` un download lento può perdere il file, e quelli senza revoca tengono in memoria PDF e immagini.
   evidenza: `features/admin/scanner/scanner.component.ts:424,505,550` (revoca dopo 4000 ms)
3. [Codice] impatto basso · sforzo basso — 11 copie del codice per copiare negli appunti, con gestione degli errori diversa (alcune senza `catch`).
   evidenza: grep `navigator.clipboard.writeText` in `features/admin` e `shared`

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Creare in `frontend/src/app/shared/utils/` tre piccoli moduli con test: `format-bytes.ts` (una sola versione, unità B/KB/MB/GB, arrotondamento deciso e documentato), `download-blob.ts` (crea il link, avvia il download e revoca l'URL al termine in modo sicuro) e `copy-text.ts` (appunti con fallback e risultato vero/falso).
2. Sostituire le 8 versioni di `formatBytes/formatSize` con quella comune, componente per componente, senza cambiare ciò che l'utente vede (verifica gli esempi nei test esistenti: se un test cambia, spiegami perché).
3. Sostituire UNO strumento alla volta il codice di download e appunti (inizia da compress-pdf e image-tools, i più semplici), eseguendo i test dopo ogni strumento.
4. Scrivere i test del nuovo codice (dimensioni 0, 1023, 1024, 1 MB esatto, valori enormi; download che fallisce; appunti negati).

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- il comportamento visibile di ogni strumento (testi, formati dei numeri, nomi dei file scaricati);
- WorkspaceService e il passaggio dei file tra strumenti.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) `grep -rn "formatBytes\|formatSize" frontend/src/app --include=*.ts` mostra una sola definizione.
10. (specifico di questa sezione) I nomi dei file scaricati e i numeri mostrati sono identici a prima (confronto su almeno compress-pdf, image-tools e pdf-summary).

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### T3. Trasversale — Stato dei componenti in un'app zoneless, sottoscrizioni, tipi deboli e pulsanti senza `type`  —  priorità MEDIA  ·  complessità alta

**Da fare prima:** Fare dopo T1 e T2. Applicare sezione per sezione, dentro i prompt delle sezioni: questo prompt definisce solo la regola e i casi peggiori.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Trasversale — Stato dei componenti in un'app zoneless, sottoscrizioni, tipi deboli e pulsanti senza `type`» del mio sito (repo gents88/site-sallaku).

CONTESTO
- L'app è **zoneless** (`app.config.ts:50`) e tutti i 115 componenti sono `OnPush`: un campo modificato senza signal né `markForCheck()` non aggiorna la vista.
- Misurato: 14 componenti usano più di 4 `markForCheck/detectChanges` con pochi signal, quindi tengono lo stato a campi: blog-manage (15), chatbot (13), live-chat (12), otp-login (8), dashboard (7), projects-manage (7), blog-detail (7), article-notes (7), experiences-manage (6), blog-list (6), search-results (5), newsletter-manage (4), ai-assistant (4), home (4).
- Gli strumenti del Lab invece usano i signal (esempio: `scanner.component.ts` 12 signal, 0 markForCheck): i due stili convivono.
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- Elenco sopra: `features/admin/blog-manage`, `features/chatbot`, `features/admin/live-chat`, `features/admin/auth/otp-login`, `features/admin/dashboard`, `features/admin/projects-manage`, `features/blog/blog-detail`, `shared/components/article-notes`, `features/admin/experiences-manage`, `features/blog/blog-list`, `features/search/search-results`
DIPENDENZE
- RxJS 7.8; `takeUntilDestroyed` / `DestroyRef`

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice/Performance] impatto medio · sforzo alto — Stato a campi con markForCheck in un'app zoneless: ogni nuova modifica asincrona dimenticata lascia la vista ferma. Non è un bug oggi, è un rischio.
   evidenza: elenco sopra (conteggi misurati con grep su `markForCheck|detectChanges` e `signal(`)
2. [Codice] impatto medio · sforzo medio — 201 `<button>` senza `type` nei template; solo dentro un `<form>` diventano pulsanti di invio. Trovati 5 dentro form di amministrazione.
   evidenza: `features/admin/blog-manage/blog-manage.component.html` (1), `projects-manage.component.html` (2), `about-manage.component.html` (1), `experiences-manage.component.html` (1) — i primi della lista per file: ai-ppt (20), viewer (20), scanner (16), pdf-translate (15), convert (12)
3. [Codice] impatto basso · sforzo basso — `$any(` e `any` residui: 22 in qr-code, 5 in sign-pdf, 4 in viewer, 3 in editor.
   evidenza: `features/admin/qr-code/qr-code.component.html:24,28,32` (e altri 19)
4. [Codice] impatto basso · sforzo basso — 33 componenti con `subscribe` senza `takeUntilDestroyed`: per la maggior parte sono richieste HTTP che si completano da sole (rischio basso); fanno eccezione le sottoscrizioni a eventi lunghi, da verificare una per una.
   evidenza: elenco prodotto da script sui 115 componenti; casi da guardare per primi: `live-chat.component.ts:96,127`, `search-overlay.component.ts:184`, `login.component.ts:122,292,389,402`

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Per i 14 componenti elencati, proporre (non applicare in blocco) la migrazione a signal/computed UNA sezione alla volta, dentro il prompt della sezione corrispondente. In questo prompt: scrivere solo la guida di stile in `NOTES_ARCHITECTURE.md` (una pagina: quando signal, quando `markForCheck`, come cancellare le sottoscrizioni) e nient'altro.
2. Aggiungere `type="button"` a tutti i `<button>` che non inviano un form e `type="submit"` dove serve, partendo dai 5 dentro i form di amministrazione. Un componente per commit.
3. Sostituire `$any($event.target).value` con un metodo tipizzato (`onInput(e: Event)`), partendo da qr-code.
4. Per le sottoscrizioni lunghe elencate, usare `takeUntilDestroyed()` e aggiungere un test che verifichi la chiusura alla distruzione.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- il comportamento visibile delle pagine;
- le librerie di form e di tabelle.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Dopo ogni migrazione a signal, i test del componente passano senza modifiche ai comportamenti attesi.
10. (specifico di questa sezione) Nessun `<button>` dentro un `<form>` resta senza `type`.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### T4. Trasversale — Testi, traduzioni e peso del file delle lingue  —  priorità MEDIA  ·  complessità media

**Da fare prima:** Si può fare in parallelo con T1. Indipendente dalle sezioni.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Trasversale — Testi, traduzioni e peso del file delle lingue» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Le 7 lingue hanno 2994 chiavi ciascuna, nessuna mancante e nessuna in più (verificato con uno script). Ogni file pesa 223–254 kB e viene caricato per intero; contiene anche i testi dell'area amministrativa (gruppo `admin`: 167 chiavi) e quelli del Lab (`lab_info` 224, `lab_intents` 141, `convert` 110, `pdf_search` 107, …).
- Ci sono ancora stringhe scritte a mano nei template, in inglese, che non passano dalla traduzione.
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json`
- `frontend/src/app/core/i18n/*`
- `frontend/src/app/i18n-no-solicitation.spec.ts` (esiste già un test sui testi)
DIPENDENZE
- Tutte le sezioni leggono le chiavi con il pipe `translate`

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Contenuti] impatto medio · sforzo basso — Etichette accessibili e titoli di iframe in inglese, senza traduzione.
   evidenza: `features/admin/convert/convert.component.html:184-185` (`title="PDF preview"`, `alt="preview"`); `features/admin/pdf-translate/pdf-translate.component.html:268,286` (`title="Original PDF"`, `"Translated PDF"`); `features/admin/pdf-search/pdf-search.component.html:394` (`title="PDF preview"`); `features/contact/contact.component.html:28,118` (`aria-label="Contact form"`, `"Contact information"`); `shared/components/lang-switcher/lang-switcher.component.ts:13`; `shared/components/article-notes/article-notes.component.html:12` (`Note form`)
2. [Performance] impatto medio · sforzo medio — Il file della lingua (circa 240 kB, 45 kB compressi) si scarica per intero prima del primo rendering, anche se un visitatore non vedrà mai l'area amministrativa.
   evidenza: dimensioni misurate con `ls -la frontend/public/i18n`; il caricamento è bloccante secondo il commento in `contact.component.ts` e la navigazione iniziale bloccante (`app.config.ts`, `withEnabledBlockingInitialNavigation`)
3. [Contenuti] impatto basso · sforzo basso — 10 stringhe lunghe in inglese uguali all'italiano (3–5 in altre lingue): possibili testi non tradotti.
   evidenza: confronto chiavi it/en (script): 10 in `en.json`, 4 in `es/fr/pt`, 5 in `de`, 3 in `sq`

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Sostituire tutte le stringhe in inglese elencate con chiavi tradotte (7 lingue), senza cambiare il significato.
2. Aggiungere un test (vitest) che fallisca se un template contiene `aria-label`, `title`, `alt` o `placeholder` fissi con parole (non bindati e non nomi propri); estendi `i18n-no-solicitation.spec.ts` o un nuovo spec.
3. Proporre (come piano, da approvare) la divisione del file della lingua in un file base + file per area (admin, lab) caricati a richiesta con un loader personalizzato di ngx-translate, SENZA nuove dipendenze. Misura prima il guadagno reale in kB e in tempo di avvio; se è inferiore a 15 kB compressi, dimmi che non conviene.
4. Controllare le 22 stringhe lunghe uguali all'italiano e dirmi quali sono davvero non tradotte (non tradurre da solo i nomi propri e i termini tecnici).

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- le chiavi esistenti (nomi e significato);
- i testi legali (privacy, cookie, termini).

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Il test sulle chiavi continua a passare (stesse 2994 chiavi + le nuove, uguali in tutte e 7 le lingue).
10. (specifico di questa sezione) Nessun testo in inglese resta nei template elencati.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### T5. Trasversale — Strumenti di controllo: lint assente, componenti senza test, controlli in CI  —  priorità MEDIA  ·  complessità bassa

**Da fare prima:** Fare presto: i criteri di accettazione di tutti i prompt dipendono da questo. Non richiede nuove dipendenze.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Trasversale — Strumenti di controllo: lint assente, componenti senza test, controlli in CI» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Verificato eseguendo `npx ng lint`: nel frontend non esiste un target `lint` in `angular.json` (il comando chiede di installare `angular-eslint`). Nel backend lo script `lint` esiste ma non c'è un file di configurazione ESLint (`npx eslint` mostra la guida alla migrazione). In CI il passaggio «Lint» è `npm run lint || true` sia nel backend (`ci.yml:51`) sia nel frontend (`ci.yml:109`): non blocca mai nulla.
- 32 componenti non hanno nessun file di test con il loro nome (alcuni sono coperti indirettamente da e2e): about-manage, admin-shell, ai-formatter, ai-ppt, register, blog-pdf-upload, convert, editor, experiences-manage, newsletter-manage, pdf-translate, projects-manage, workspace, cookie-policy, privacy-policy, newsletter-confirm, newsletter-unsubscribe, projects-list, search-results, ad-unit, article-notes, breadcrumb, confirm-dialog, donut-chart, footer, loading-spinner, newsletter-signup, rating-stars, request-progress, session-timeout-modal, theme-toggle, turnstile-widget.
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/angular.json` (nessun target lint)
- `backend/package.json:15` (script lint senza configurazione)
- `.github/workflows/ci.yml:49-51,107-109` (lint con `|| true`)
- `scripts/check-dist.js` e `frontend/e2e/*.spec.ts` (controlli già presenti)
DIPENDENZE
- CI GitHub Actions
- Nessuna nuova dipendenza consentita: se per il lint serve installare `angular-eslint`, FERMATI e chiedimelo

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Qualità] impatto alto · sforzo medio — Nessun controllo statico (lint) nel frontend: errori di stile, `any`, import inutili e regole di accessibilità dei template non vengono mai controllati automaticamente.
   evidenza: `npx ng lint` → «Cannot find "lint" target» (eseguito)
2. [Qualità] impatto medio · sforzo medio — 32 componenti senza test dedicati, tra cui form e flussi importanti (convert, projects-manage, newsletter-signup, search-results, projects-list, workspace).
   evidenza: elenco sopra
3. [Qualità] impatto basso · sforzo basso — Il controllo `check-dist` segnala come avvisi (non errori) due cose negli articoli del blog: H1 doppio e immagini senza `alt` nel testo.
   evidenza: `scripts/check-dist.js` (blocchi `article`)

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Chiedermi se posso aggiungere `angular-eslint` come dipendenza di sviluppo. Se NON lo permetto: scrivere un controllo equivalente con soli strumenti esistenti (uno script Node o un test vitest) che fallisca su: `<button>` senza `type`, `aria-label`/`title`/`alt` fissi non tradotti, `any` nei componenti, `$any(`.
2. Aggiungere test per i componenti senza test più importanti, in questo ordine: workspace, convert, search-results, newsletter-signup, projects-list, projects-manage. Un componente per commit.
3. Aggiungere alla CI i controlli che oggi esistono solo in locale, se mancano (verifica `ci.yml`), e documentare in `README.md` il comando per eseguirli tutti.
4. Quando i contenuti degli articoli sono stati ripuliti (vedi pulizia H1/alt in `blog-detail`), proporre di trasformare in errore gli avvisi di `check-dist` per gli articoli.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- il comportamento dell'app;
- `package.json` (salvo risposta esplicita alla domanda sul lint).

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Esiste un comando unico documentato che esegue controllo di tipi, test, build, `check-dist` e e2e.
10. (specifico di questa sezione) Il nuovo controllo statico ha trovato e fatto correggere almeno i `<button>` senza `type` dentro `<form>`.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.

DOMANDE APERTE (chiedimele prima di iniziare)
- Posso aggiungere `angular-eslint` (dipendenza di sviluppo) o devo usare solo script?
```

### T6. Trasversale — Messaggi di errore delle API mostrati all'utente (testo del server, in inglese)  —  priorità ALTA  ·  complessità media

**Da fare prima:** Dopo T2. È il lavoro già fatto per la Ricerca PDF (`features/admin/pdf-search/search-error.ts` + `searchErrorKey`): va generalizzato, non reinventato.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Trasversale — Messaggi di errore delle API mostrati all'utente (testo del server, in inglese)» del mio sito (repo gents88/site-sallaku).

CONTESTO
- In 22 punti di 17 componenti il messaggio d'errore mostrato all'utente è `err.error.message`, cioè il testo grezzo del server (di solito in inglese, es. «The source took too long to respond», «q must be at least 2 characters»). In un sito in 7 lingue questo è un difetto di contenuto e di UX.
- Per la sola Ricerca PDF è già stato risolto con una funzione che traduce lo stato HTTP (0, 400, 429, 503…) in una chiave di traduzione.
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `features/admin/pdf-translate/pdf-translate.component.ts:321,402`
- `features/admin/blog-manage/blog-manage.component.ts:650,781,818`
- `features/admin/auth/otp-login/otp-login.component.ts:172,211,244`
- `features/admin/auth/register/register.component.ts:155`
- `features/admin/newsletter-manage/campaigns/newsletter-campaigns.component.ts:152`
- `features/admin/ai-ppt/ai-ppt.component.ts:209,286`
- `features/admin/convert/convert.component.ts:511`
- `features/admin/pdf-summary/pdf-summary.component.ts:242,291`
- `features/admin/ai-formatter/ai-formatter.component.ts:193,292`
- `features/admin/scanner/scanner.component.ts:525`
- `features/admin/ocr/ocr.component.ts:306,522`
- `features/admin/users-manage/users-manage.component.ts:264`
- `features/testimonials/testimonials.component.ts:178`
- `shared/components/newsletter-signup/newsletter-signup.component.ts:52`
- `shared/components/article-notes/article-notes.component.ts:152`
- `features/admin/pdf-search/search-error.ts` (modello da generalizzare)
DIPENDENZE
- `core/interceptors/*` (interceptor HTTP: guarda cosa già fa con gli errori)
- `SnackbarService`, `TranslateService`
- Le sezioni elencate: ogni sostituzione va fatta dentro il prompt della sezione o in commit separati per componente

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Contenuti/UX] impatto alto · sforzo medio — Testo grezzo del server mostrato all'utente in 22 punti (vedi FILE COINVOLTI).
   evidenza: grep `error?.message|error\.message` nei componenti
2. [Codice] impatto medio · sforzo basso — Ogni componente rifà da sé la stessa logica (`Array.isArray(msg) ? msg.join(...)`).
   evidenza: ripetuta in ai-formatter, ai-ppt, pdf-summary, pdf-translate, ocr, otp-login, register, testimonials, newsletter-signup, article-notes

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Creare UNA funzione condivisa (nuovo file in `core/utils/` o `shared/utils/`) che dato un errore HTTP restituisca la chiave di traduzione, generalizzando `searchErrorKey`: 0 rete, 400 richiesta non valida, 401/403 non autorizzato, 404, 408/504 tempo scaduto, 413 file troppo grande, 429 troppe richieste, 5xx servizio non disponibile; con una chiave generica di riserva.
2. Aggiungere le chiavi nuove in `errors.*` nelle 7 lingue; scrivere i test (come `search-error.spec.ts`).
3. Sostituire i 22 punti, un componente per commit. Dove il server restituisce un messaggio che DEVE essere mostrato (es. errori di validazione dei campi nel form di registrazione), tenerlo solo se arriva già nella lingua dell'utente, altrimenti mostrare la chiave tradotta e loggare il dettaglio.
4. Aggiungere un test che fallisca se un componente mostra `err.error.message` senza passare dalla funzione.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- i messaggi lato server e i codici HTTP;
- la Ricerca PDF (già fatta).

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) `grep -rn "error?.message" frontend/src/app --include=*.component.ts` non mostra più testi grezzi mostrati all'utente (restano solo usi per i log).

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.

DOMANDE APERTE (chiedimele prima di iniziare)
- Per il form di registrazione e di login i messaggi del server sono già in italiano o devono essere tradotti dal frontend?
```

### L0. Lab — pagina indice /lab e pagine «per ricerca» (26 pagine di intento)  —  priorità ALTA  ·  complessità alta

**Da fare prima:** Dopo T1 e T2. Va fatta PRIMA degli strumenti del Lab: le loro pagine «per ricerca» dipendono da `LAB_INTENTS` e da `lab-tool-info`.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Lab — pagina indice /lab e pagine "per ricerca" (26 pagine di intento)» del mio sito (repo gents88/site-sallaku).

CONTESTO
- `/lab` è l'indice degli strumenti (`ToolsComponent`, template e stili dentro il file `tools.component.ts`, 489 righe). Le 26 pagine «per ricerca» (es. `/lab/merge-pdf`, `/lab/pdf-to-word`) riusano il componente di uno strumento con URL, titolo, H1 e testi propri (`app.routes.ts:165-168`, `lab-intents.ts`).
- misurato su `/lab`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 9 controlli sotto 44 px a 320 px touch, 717 nodi DOM, caricamento a rete ferma 1122 ms
- La pagina `/lab` pubblica dati strutturati con una lista scritta a mano di 17 strumenti.
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/tools/tools.component.spec.ts` (138 righe)
- `frontend/src/app/features/admin/tools/tools.component.ts` (489 righe)
- `frontend/src/app/core/navigation/lab-intents.ts` (49 righe) e `lab-tools.ts` (94 righe)
- `frontend/src/app/shared/components/lab-tool-info/lab-tool-info.component.html` (56 righe)
- `frontend/src/app/shared/components/lab-tool-info/lab-tool-info.component.scss` (72 righe)
- `frontend/src/app/shared/components/lab-tool-info/lab-tool-info.component.spec.ts` (61 righe)
- `frontend/src/app/shared/components/lab-tool-info/lab-tool-info.component.ts` (59 righe)
- `frontend/src/app/shared/components/lab-next-steps/lab-next-steps.component.spec.ts` (76 righe)
- `frontend/src/app/shared/components/lab-next-steps/lab-next-steps.component.ts` (126 righe)
- `frontend/src/app/core/services/lab-activity.service.ts`
- `frontend/src/app/shared/components/lab-tool-info/lab-info.service.ts` e `lab-info.data.ts`
DIPENDENZE
- nav-registry.json (70 voci: 26 sono intenti, 17+ strumenti principali)
- WorkspaceService (suggerisce gli strumenti che accettano il file corrente)
- LabActivityService (strumenti recenti, `localStorage`)
- Tutti gli strumenti del Lab (L1–L19) usano `<app-lab-tool-info>`

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice/SEO] impatto alto · sforzo medio — I dati strutturati di `/lab` sono una lista scritta a mano di 17 strumenti con origine fissa `https://gentsallaku.it`, separata dal registro e senza i 26 intenti: ogni nuovo strumento va aggiunto in due posti e la lista può disallinearsi.
   evidenza: `features/admin/tools/tools.component.ts:383-400` (17 `WebApplication` letterali) e `:383-412` (URL assoluti letterali, anche nelle briciole)
2. [Codice] impatto medio · sforzo medio — Un solo file da 489 righe con template e stili inline: difficile da leggere e da testare.
   evidenza: `features/admin/tools/tools.component.ts` (489 righe)
3. [Accessibilità] impatto basso · sforzo basso — Controlli sotto 44 px a 320 px: 9 (tutti del chrome condiviso).
   evidenza: misurato su `/lab`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 9 controlli sotto 44 px a 320 px touch, 717 nodi DOM, caricamento a rete ferma 1122 ms
4. [UX] impatto medio · sforzo medio — Da verificare a runtime (non provato): ricerca/filtro nell'indice con 40+ strumenti, stato dello «strumento recente» con `localStorage` bloccato, suggerimenti in base al file del Workspace.
   evidenza: `tools.component.ts:72-101,416`
5. [Codice] impatto basso · sforzo basso — `lab-tools.ts` e `lab-intents.ts` hanno ciascuno test, ma non c'è un test che confronti 26 intenti, rotte, registro e `lab_intents.*` (esiste solo il test sul pulsante CTA aggiunto di recente).
   evidenza: `core/navigation/lab-intents.spec.ts`

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Derivare i dati strutturati di `/lab` dal registro (`NAV_REGISTRY` + titoli tradotti) con `SITE_ORIGIN`, includendo gli strumenti principali e NON duplicando le pagine di intento; mantieni lo stesso JSON per gli strumenti già presenti (verifica con un test che i 17 URL di oggi siano ancora tutti presenti).
2. Dividere `ToolsComponent` in template/stili in file separati e sotto-componenti (scheda strumento, strumenti recenti, suggerimenti dal Workspace) mantenendo l'aspetto.
3. Aggiungere un test di coerenza: ogni intento ha rotta, voce nel registro, `lab_intents.<id>` con h1, lead, cta, seo_title e seo_description in tutte le 7 lingue.
4. Verificare e, se serve, correggere i casi limite: `localStorage` non disponibile, nessuno strumento recente, Workspace vuoto.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- gli URL delle 26 pagine di intento e dei 17 strumenti (sono indicizzati);
- i testi `lab_info.*` e `lab_intents.*` (contenuto SEO).

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) I dati strutturati di `/lab` contengono almeno gli stessi 17 URL di oggi, ricavati dal registro (test).
10. (specifico di questa sezione) Il test di coerenza degli intenti passa nelle 7 lingue.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### L1. Workspace (passaggio del file tra strumenti) e «Apri file»  —  priorità ALTA  ·  complessità media

**Da fare prima:** Dopo T2. Va fatta prima degli strumenti del Lab: tutti inviano e ricevono file da qui.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Workspace (passaggio del file tra strumenti) e "Apri file"» del mio sito (repo gents88/site-sallaku).

CONTESTO
- `WorkspaceService` è un bus in memoria (signal `_current`, `_history`, `workspace.service.ts:38-39`): un file inviato da uno strumento viene ripreso da un altro. Non è salvato: un ricaricamento della pagina lo perde.
- `/lab/open-file` è nel router ma NON è nel registro di navigazione né nei menu (rotta nascosta, `app.routes.ts:179`).
- misurato su `/lab/workspace`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 9 controlli sotto 44 px a 320 px touch, 612 nodi DOM, caricamento a rete ferma 1073 ms
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/workspace/workspace.component.html` (87 righe)
- `frontend/src/app/features/admin/workspace/workspace.component.scss` (168 righe)
- `frontend/src/app/features/admin/workspace/workspace.component.ts` (153 righe)
- `frontend/src/app/features/admin/open-file/open-file.component.spec.ts` (87 righe)
- `frontend/src/app/features/admin/open-file/open-file.component.ts` (72 righe)
- `frontend/src/app/core/services/workspace.service.ts` (69 righe)
- `frontend/src/app/core/navigation/lab-tools.ts` (`labToolsAccepting`, `workspaceInput`)
DIPENDENZE
- Componenti che chiamano `workspace.send/take`: ai-formatter, ai-ppt, compress-pdf, convert, editor, image-tools, library, ocr, open-file, pdf-editor, pdf-search, pdf-summary, pdf-translate, qr-code, scanner, sign-pdf, tools, viewer
- LabInfoService

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice] impatto alto · sforzo medio — Il componente Workspace non ha test dedicati, ma regge il passaggio dei file tra gli strumenti.
   evidenza: `features/admin/workspace/workspace.component.ts`: nessun file `.spec.ts` dedicato
2. [UX] impatto medio · sforzo medio — Il file passato tra strumenti vive solo in memoria: dopo un ricaricamento o un errore dello strumento successivo l'utente lo perde senza avviso.
   evidenza: `workspace.service.ts:38-39`
3. [UX] impatto basso · sforzo basso — Rotta `/lab/open-file` senza voce di menu: non è chiaro da dove si raggiunga.
   evidenza: `app.routes.ts:179`; assente da `nav-registry.json`
4. [Performance] impatto medio · sforzo basso — Tenere in memoria i Blob di file grandi nella cronologia: da verificare il limite.
   evidenza: `workspace.service.ts:39` (`_history`)

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Scrivere i test del servizio e del componente: invio, ripresa, cronologia, svuotamento, tipo di file non accettato.
2. Mostrare in modo chiaro cosa c'è nel Workspace e un pulsante per svuotarlo; mostrare un avviso quando il file sta per andare perso (solo se si può fare senza nuova persistenza).
3. Limitare per numero e dimensione la cronologia e documentare il limite.
4. Chiarire con me cosa fa `/lab/open-file`; se è un punto d'ingresso da altre app, descriverlo nella pagina.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- la firma dei metodi del servizio (è usata da circa 18 componenti);
- il registro di navigazione.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Esistono `workspace.component.spec.ts` e `workspace.service.spec.ts` con i casi sopra.
10. (specifico di questa sezione) Tutti gli strumenti che inviano e ricevono file continuano a funzionare (test e2e o prova a mano su 3 coppie, riportata).

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.

DOMANDE APERTE (chiedimele prima di iniziare)
- `/lab/open-file` è un punto d'ingresso pubblico voluto?
```

### L16. Convertitore di file (e 11 pagine «per ricerca»)  —  priorità ALTA  ·  complessità alta

**Da fare prima:** Dopo L0 e T2/T6. È la pagina del Lab con più rotte collegate: ogni errore qui si ripete su 12 URL indicizzati.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Convertitore di file (e 11 pagine "per ricerca")» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Strumento del Lab: le conversioni di documenti passano dal backend (`ConversionService`), quelle di immagini possono restare nel browser (da verificare nel codice).
- Un unico componente (644 righe, 299 di template, 24 kB di stile, 110 chiavi `convert.*`) serve `/lab/convert` e 11 pagine di intento che propongono una conversione precisa (`lab-intents.ts`).
- misurato su `/lab/convert`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 25 controlli sotto 44 px a 320 px touch, 884 nodi DOM, caricamento a rete ferma 1082 ms
- misurato su `/lab/pdf-to-jpg`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 24 controlli sotto 44 px a 320 px touch, 865 nodi DOM, caricamento a rete ferma 1027 ms
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/convert/convert.component.html` (299 righe)
- `frontend/src/app/features/admin/convert/convert.component.scss` (326 righe)
- `frontend/src/app/features/admin/convert/convert.component.ts` (644 righe)
- `frontend/src/app/core/services/conversion.service.ts`
- `frontend/src/app/core/navigation/lab-intents.ts` (voci con `conversion`)
DIPENDENZE
- ConversionService → API del backend (`conversion`)
- LabInfoService (testi per intento), `CONVERSION_TYPES`
- WorkspaceService, DomSanitizer per l'anteprima (`convert.component.ts:539`)

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice] impatto alto · sforzo medio — Nessun test dedicato per un componente da 644 righe che serve 12 URL.
   evidenza: `features/admin/convert/convert.component.ts`: nessun file `.spec.ts` dedicato
2. [Accessibilità] impatto alto · sforzo medio — 24–25 controlli sotto 44 px a 320 px nelle 12 pagine: pulsante preferiti (23×22), campo di ricerca (272×40), link guida.
   evidenza: misurato su `/lab/convert`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 25 controlli sotto 44 px a 320 px touch, 884 nodi DOM, caricamento a rete ferma 1082 ms
   evidenza: misura: `button.cp-fav` 23×22, `input.cp-search` 272×40
3. [Contenuti] impatto medio · sforzo basso — Titolo e alt dell'anteprima in inglese; errore del server grezzo (T6).
   evidenza: `convert.component.html:184-185`; `convert.component.ts:511`
4. [Codice] impatto medio · sforzo basso — 12 `<button>` senza `type`; un commento nel template segnala HTML non valido che romperebbe l'idratazione (`convert.component.html:48`).
   evidenza: `features/admin/convert/convert.component.html`: 12 `<button>` senza `type` (righe 22, 39, 48, 49, 63, 81, 89, 118 … (+4))
5. [Performance] impatto basso · sforzo medio — 865–884 nodi DOM: la pagina di intento ha quasi gli stessi nodi di /lab/convert (865 contro 884): probabilmente la lista di tutte le conversioni resta nel DOM anche quando se ne propone una sola (da verificare nel template).
   evidenza: misura DOM nei dati sopra

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Scrivere i test del componente: scelta di una conversione, caricamento file non valido, errore API (tradotto), pagina di intento che apre direttamente la conversione.
2. Portare preferiti, ricerca e pulsanti a 44 px su touch (e verificare a 320 px).
3. Nelle pagine di intento mostrare solo ciò che serve (la conversione proposta in evidenza) senza togliere le altre in fondo, e senza cambiare titoli/H1/URL.
4. Tradurre titolo/alt/errori (T4/T6), aggiungere `type`, controllare HTML valido del template.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- i testi `lab_intents.*` e gli URL (SEO);
- il formato di richiesta all'API di conversione;
- l'elenco delle conversioni supportate.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Tutte le 12 rotte (`/lab/convert` + 11 intenti) si aprono senza errori a 320 e 1280 px (usa lo script di giro già nel repo, `frontend/e2e/sweep.spec.ts`, esteso a queste rotte).
10. (specifico di questa sezione) Il test sul pulsante CTA degli intenti (`lab-intents.spec.ts`) continua a passare.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### P1. Home (e le rotte-sezione: Chi sono, Tech Stack, Servizi, Esperienza, Soft Skills)  —  priorità ALTA  ·  complessità alta

**Da fare prima:** Dopo T1. Il prompt P5 (Contatti) e P4 (Testimonianze) toccano blocchi che la home incorpora: fai prima loro se vuoi cambiare quei blocchi.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Home (e le rotte-sezione: Chi sono, Tech Stack, Servizi, Esperienza, Soft Skills)» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Sei rotte (`app.routes.ts:32,36,40,44,48,74`) caricano lo stesso `HomeComponent`; la sezione cambia solo per lo scroll (`homeSection` nel registro) e il canonical punta alla home. La home contiene 12 sezioni: `#homepage`, `#about`, `#lab`, `#tech-stack`, `#projects`, `#latest-posts`, `#testimonials`, `#services`, `#experience`, `#skills`, `#faq`, `#contact` (`home.component.html:2,71,161,197,223,278,307,315,343,391,436,462`).
- misurato su `/`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 7 controlli sotto 44 px a 320 px touch, 1249 nodi DOM, caricamento a rete ferma 973 ms
- Search Console elenca le 5 rotte alias come «pagina alternativa con canonical»: è un avviso, non un errore.
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/home/home.component.html` (510 righe)
- `frontend/src/app/features/home/home.component.scss` (1514 righe)
- `frontend/src/app/features/home/home.component.ts` (530 righe)
- `frontend/src/app/features/home/home.contact-cta.spec.ts` (60 righe)
- `frontend/src/app/features/home/home.faq.spec.ts` (22 righe)
- `frontend/src/app/features/home/home.hero.spec.ts` (101 righe)
- `frontend/src/app/features/home/home.lab-blog.spec.ts` (74 righe)
- `frontend/src/app/features/home/home.seo.spec.ts` (128 righe)
- `frontend/src/app/features/home/home.tech-stack.spec.ts` (46 righe)
DIPENDENZE
- BlogService (ultimi articoli), TestimonialsService, LanguageService, SeoService (dati strutturati `injectHomeJsonLd`)
- nav-registry (scroll-spy della navbar, `homeSectionIds()`)
- Il blocco contatti `#contact` e la FAQ sono dentro la home, non componenti a parte

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Performance] impatto medio · sforzo medio — Il foglio di stile del componente è di 1514 righe (circa 41 kB) e supera il limite iniziale di 30 kB (alzato a 35 kB in `angular.json:106` per far passare la build).
   evidenza: `features/home/home.component.scss` (1514 righe); `angular.json:106`
2. [Performance] impatto medio · sforzo alto — La pagina ha 1249–1255 nodi DOM e nessun `@defer`. Rinviare il rendering di sezioni sotto la piega è possibile, ma l'app usa solo `withEventReplay()` (`app.config.ts:62`), non l'idratazione incrementale: con un `@defer` normale il contenuto non starebbe più nell'HTML prerenderizzato e si perderebbe SEO.
   evidenza: `app.config.ts:62`; `@defer` oggi solo in `dashboard.component.html:270,302,329,352,375` e `app.component.ts:54,126`; misura DOM nei dati sopra
3. [Performance] impatto medio · sforzo basso — Immagini senza `width/height` e quasi tutte senza `loading=`: 23 `<img>` su 31 nell'app non hanno dimensioni, 22 non hanno `loading`; `NgOptimizedImage` è usato solo nel blog.
   evidenza: grep `<img` in `features` e `shared`; `features/blog/blog-list/blog-list.component.html` usa `NgOptimizedImage`
4. [Codice] impatto basso · sforzo basso — L'osservatore «reveal» è ripetuto in home, progetti, contatti e testimonianze; home e progetti cercano `.reveal` in tutto il documento, contatti e testimonianze creano un osservatore locale che non viene mai disconnesso.
   evidenza: `home.component.ts:463-476`; `projects-list.component.ts:150-160`; `contact.component.ts:108-114`; `testimonials.component.ts:80-92`
5. [Codice] impatto medio · sforzo medio — Stato a campi con `markForCheck` (4) in un'app zoneless.
   evidenza: `features/home/home.component.ts`: 4 chiamate markForCheck/detectChanges e solo 0 signal (stato a campi in un'app zoneless, `app.config.ts:50`)
6. [UX/SEO] impatto medio · sforzo basso — Le 5 rotte alias mostrano la stessa pagina: da decidere se restano così (sezioni di una pagina unica) o diventano pagine vere. Non cambiare gli URL senza una mia risposta.
   evidenza: `app.routes.ts:32-52,74`

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Portare lo stile sotto il limite originale di 30 kB senza cambiare l'aspetto: separare gli stili in parti per sezione o usare gli stili globali già esistenti dove ci sono duplicati; poi riportare il limite in `angular.json:106` a 30 kB. Confronta screenshot prima/dopo a 390, 768 e 1280 px.
2. Aggiungere `width`, `height` e `loading` alle immagini della home (hero a `fetchpriority="high"` se è un'immagine); verifica che il CLS non peggiori (misura con Playwright e la API Layout Shift).
3. Estrarre l'osservatore «reveal» in una direttiva condivisa con `ngOnDestroy` che disconnette, e usarla nei 4 componenti (la direttiva va in `shared/directives/`: è consentito solo per questo punto).
4. Valutare l'idratazione incrementale (`withIncrementalHydration()` + `@defer (hydrate on viewport)`) SOLO come proposta con misure: quanto DOM e JS risparmia, e prova che l'HTML prerenderizzato contiene ancora tutte le sezioni (`check-dist`). Se non è dimostrato, non applicarla.
5. Convertire lo stato a campi in signal, componente intero, con test.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- gli ID delle sezioni e gli URL delle rotte alias;
- i dati strutturati (`injectHomeJsonLd`) e i testi SEO;
- la FAQ e i testi (nessun testo o tag visibile in più per la SEO).

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Il limite `anyComponentStyle` in `angular.json` è di nuovo 30 kB e la build passa senza avvisi.
10. (specifico di questa sezione) `check-dist` conferma che l'HTML prerenderizzato della home contiene ancora le 12 sezioni.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.

DOMANDE APERTE (chiedimele prima di iniziare)
- Le rotte /about, /tech-stack, /services, /experience, /skills devono restare sezioni della stessa pagina oppure diventare pagine proprie?
```

### P3. Blog (elenco e articolo)  —  priorità ALTA  ·  complessità alta

**Da fare prima:** Dopo T1 e T5 (il controllo `check-dist` sugli articoli).

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Blog (elenco e articolo)» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Gli articoli arrivano dall'API e vengono prerenderizzati in build (in CI circa 60 articoli × 7 lingue); gli articoli nuovi non prerenderizzati passano dalla shell SEO del backend (`.htaccess`).
- L'HTML dell'articolo è inserito con `[innerHTML]` (`blog-detail.component.html:101`) e passa da `normalizeArticleHtml` (H1→H2, `alt=""` dove manca) in `blog-detail/article-html.ts`.
- misurato su `/blog`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 19 controlli sotto 44 px a 320 px touch, 543 nodi DOM, caricamento a rete ferma 1126 ms
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/blog/blog-list/blog-list.component.html` (191 righe)
- `frontend/src/app/features/blog/blog-list/blog-list.component.scss` (570 righe)
- `frontend/src/app/features/blog/blog-list/blog-list.component.spec.ts` (380 righe)
- `frontend/src/app/features/blog/blog-list/blog-list.component.ts` (333 righe)
- `frontend/src/app/features/blog/blog-detail/blog-detail.component.html` (177 righe)
- `frontend/src/app/features/blog/blog-detail/blog-detail.component.scss` (496 righe)
- `frontend/src/app/features/blog/blog-detail/blog-detail.component.spec.ts` (483 righe)
- `frontend/src/app/features/blog/blog-detail/blog-detail.component.ts` (532 righe)
- `frontend/src/app/features/blog/blog-detail/article-html.ts` (+ spec)
- `frontend/src/app/shared/utils/article-toc.ts`
DIPENDENZE
- BlogService, ReadingHistoryService (cronologia di lettura), PrismService (evidenziazione del codice, import dinamico)
- app-ad-unit (annunci, dipendono dal consenso), app-newsletter-signup, app-social-share, app-article-notes (note dei lettori)
- Script di build: `blog-redirects.js`, `prefetch-blog-posts.js`, `modulepreload-all.js`

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Contenuti] impatto medio · sforzo basso — Nel blog gli articoli contengono HTML scritto a mano: nel testo di alcuni c'erano un secondo `<h1>` e immagini senza `alt`. La pulizia è fatta a runtime ma `check-dist` li segnala ancora solo come avvisi.
   evidenza: `blog-detail/article-html.ts`; `scripts/check-dist.js`
2. [Codice] impatto medio · sforzo medio — Stato a campi con `markForCheck` (6 in elenco, 7 in dettaglio) in app zoneless; `article-notes` ne ha altri 7 e nessun test.
   evidenza: `features/blog/blog-list/blog-list.component.ts`: 6 chiamate markForCheck/detectChanges e solo 0 signal (stato a campi in un'app zoneless, `app.config.ts:50`)
   evidenza: `features/blog/blog-detail/blog-detail.component.ts`: 7 chiamate markForCheck/detectChanges e solo 2 signal (stato a campi in un'app zoneless, `app.config.ts:50`)
   evidenza: `shared/components/article-notes/article-notes.component.ts`: nessun file `.spec.ts` dedicato
   evidenza: `shared/components/article-notes/article-notes.component.ts`: 7 chiamate markForCheck/detectChanges e solo 0 signal (stato a campi in un'app zoneless, `app.config.ts:50`)
3. [Accessibilità] impatto medio · sforzo basso — In elenco 2 `<button>` senza `type`; 19 controlli sotto 44 px a 320 px (7 del chrome).
   evidenza: misurato su `/blog`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 19 controlli sotto 44 px a 320 px touch, 543 nodi DOM, caricamento a rete ferma 1126 ms
4. [Performance] impatto basso · sforzo medio — Il contenuto è sostituito quando cambia la lingua e ricostruisce indice, scroll-spy e id (commento a `blog-detail.component.ts:246`): da verificare a runtime che non resti stato vecchio.
   evidenza: `blog-detail.component.ts:246` (non provato)
5. [Contenuti] impatto basso · sforzo basso — Etichetta `Note form` in inglese nel form delle note.
   evidenza: `shared/components/article-notes/article-notes.component.html:12`

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Convertire lo stato di `blog-list` e `blog-detail` in signal (un componente per volta) e aggiungere test per cambio lingua, errore caricamento e articolo inesistente.
2. Portare a 44 px i controlli dell'elenco (filtri, tag, paginazione) su touch, con misura Playwright.
3. Aggiungere `type="button"` ai pulsanti dell'elenco e tradurre le etichette in inglese del form note.
4. Dopo aver verificato su articoli reali (CI) che gli avvisi non compaiono più, proporre di trasformare in errori gli avvisi di `check-dist` sugli articoli.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- `blog-redirects.js`, gli slug e gli URL degli articoli (301 già in produzione);
- la gestione del consenso per gli annunci (`app-ad-unit`);
- i testi degli articoli (arrivano dall'API).

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Un articolo con titolo `<h1>` nel testo ha una sola H1 nella pagina prerenderizzata.
10. (specifico di questa sezione) Cambio lingua dentro un articolo: indice e scroll-spy corretti (test o prova manuale riportata).

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.

DOMANDE APERTE (chiedimele prima di iniziare)
- Gli avvisi H1/alt degli articoli di `check-dist` devono diventare errori dopo la pulizia?
```

### P5. Contatti  —  priorità ALTA  ·  complessità media

**Da fare prima:** Dopo T1.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Contatti» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Modulo con nome, email, oggetto, messaggio, consenso privacy e verifica Turnstile; invia a `ContactService.send` (`contact.component.ts:126`). È la pagina che porta i contatti commerciali: un errore qui costa lead.
- misurato su `/contact`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 18 controlli sotto 44 px a 320 px touch, 573 nodi DOM, caricamento a rete ferma 1175 ms
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/contact/contact.component.html` (172 righe)
- `frontend/src/app/features/contact/contact.component.scss` (338 righe)
- `frontend/src/app/features/contact/contact.component.spec.ts` (68 righe)
- `frontend/src/app/features/contact/contact.component.ts` (150 righe)
DIPENDENZE
- ContactService → API; FeatureFlagsService (può spegnere il modulo)
- TurnstileWidgetComponent
- ContactsInbox (area admin) legge i messaggi

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Contenuti/Accessibilità] impatto medio · sforzo basso — Etichette accessibili in inglese non tradotte su form e riquadro informazioni.
   evidenza: `contact.component.html:28` (`aria-label="Contact form"`), `:118` (`"Contact information"`)
2. [Codice] impatto medio · sforzo basso — Due `any` nei gestori di invio; 2 subscribe senza cancellazione; osservatore «reveal» mai disconnesso.
   evidenza: `features/contact/contact.component.ts`: subscribe senza takeUntilDestroyed/unsubscribe, righe 71, 126
   evidenza: `features/contact/contact.component.ts`: tipo `any`, righe 125, 142
   evidenza: `contact.component.ts:108-114`
3. [UX] impatto alto · sforzo medio — Da verificare a runtime e documentare con test: cosa succede con rete assente, errore 429/503, Turnstile scaduto, doppio clic su «Invia», invio riuscito (focus, messaggio, svuotamento del modulo, protezione dal doppio invio).
   evidenza: `contact.component.ts:117-142`
4. [Accessibilità] impatto medio · sforzo basso — 18 controlli sotto 44 px a 320 px (7 del chrome): campi da 41 px di altezza e casella del consenso da 13 px.
   evidenza: misurato su `/contact`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 18 controlli sotto 44 px a 320 px touch, 573 nodi DOM, caricamento a rete ferma 1175 ms

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Tradurre le etichette in inglese (7 lingue) e tipizzare i due `any`.
2. Scrivere i test dei flussi elencati (successo, errore di rete, 429, Turnstile non valido, doppio invio) e correggere ciò che non regge.
3. Portare campi e casella del consenso a 44 px di area di tocco su touch (la casella resta piccola, cresce l'area cliccabile dell'etichetta).
4. Dopo l'invio spostare il focus sul messaggio di esito (`role="status"`) e verificarlo con axe.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- il formato del payload inviato all'API e la verifica Turnstile lato server;
- i testi legali e la riga del consenso privacy.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Un test e2e con API simulata copre invio riuscito ed errore, senza chiamare il servizio vero.
10. (specifico di questa sezione) Nessun doppio invio è possibile con due clic ravvicinati (test).

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### G1. Chatbot e passaggio a una persona (live handoff)  —  priorità ALTA  ·  complessità alta

**Da fare prima:** Dopo T1 e T6.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Chatbot e passaggio a una persona (live handoff)» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Chatbot AI sul sito con possibilità di passare a una persona (socket.io `/live-chat`); si carica quando il browser è inattivo e solo se il flag `chatbotEnabled` è attivo.
- La libreria socket.io è importata staticamente in `live-handoff.service.ts:4,30`: finisce nel chunk del chatbot, non nel principale (verificato: `main` è 186 kB, trasferiti 39 kB).
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/chatbot/chatbot.component.html` (327 righe)
- `frontend/src/app/features/chatbot/chatbot.component.scss` (1100 righe)
- `frontend/src/app/features/chatbot/chatbot.component.ts` (632 righe)
- `frontend/src/app/core/services/live-handoff.service.ts` e `chatbot.service.ts`
- `frontend/src/app/shared/components/live-handoff-prompt/live-handoff-prompt.component.html` (47 righe)
- `frontend/src/app/shared/components/live-handoff-prompt/live-handoff-prompt.component.scss` (166 righe)
- `frontend/src/app/shared/components/live-handoff-prompt/live-handoff-prompt.component.spec.ts` (105 righe)
- `frontend/src/app/shared/components/live-handoff-prompt/live-handoff-prompt.component.ts` (40 righe)
- `frontend/src/app/shared/components/live-chat-exit-confirm/live-chat-exit-confirm.component.html` (42 righe)
- `frontend/src/app/shared/components/live-chat-exit-confirm/live-chat-exit-confirm.component.scss` (92 righe)
- `frontend/src/app/shared/components/live-chat-exit-confirm/live-chat-exit-confirm.component.spec.ts` (152 righe)
- `frontend/src/app/shared/components/live-chat-exit-confirm/live-chat-exit-confirm.component.ts` (65 righe)
DIPENDENZE
- ChatbotService → API AI
- LiveHandoffService → socket.io; l'admin riceve in `features/admin/live-chat` (G6)
- FeatureFlagsService (`chatbotEnabled`, `liveHandoffEnabled`)

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice] impatto alto · sforzo alto — 632 righe, stato a campi con 13 `markForCheck/detectChanges` in app zoneless, 9 sottoscrizioni, 5 `<button>` senza `type`.
   evidenza: `features/chatbot/chatbot.component.html`: 7 `<button>` senza `type` (righe 20, 77, 82, 86, 247, 263, 308)
   evidenza: `features/chatbot/chatbot.component.ts`: 13 chiamate markForCheck/detectChanges e solo 0 signal (stato a campi in un'app zoneless, `app.config.ts:50`)
   evidenza: sottoscrizioni alle righe 170, 188, 194, 201, 231, 245, 251, 271, 604
2. [Accessibilità] impatto alto · sforzo medio — Il pannello deve comportarsi da dialogo: focus all'apertura, `Esc`, ritorno del focus, annuncio dei nuovi messaggi (`aria-live`); da verificare (non provato).
   evidenza: `chatbot.component.ts`, `chatbot.component.html`
3. [UX] impatto medio · sforzo medio — Su mobile il fumetto di invito («Hai domande su Gent?») copre contenuto e controlli; a 390 px l'ho visto sopra il pulsante «Cerca» della Ricerca PDF.
   evidenza: osservato negli screenshot a 390 px
4. [Contenuti/UX] impatto medio · sforzo basso — Messaggi d'errore e stati di connessione: da verificare che siano tradotti.
   evidenza: non provato

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Convertire lo stato in signal, a passi piccoli, con i 3 file di test esistenti sempre verdi.
2. Verificare e correggere il comportamento da dialogo e l'annuncio dei messaggi con un test e2e e axe.
3. Il fumetto d'invito non deve coprire i controlli della pagina: spostarlo o ridurlo su schermi piccoli e ricordare la chiusura.
4. Controllare i testi di errore e di connessione nelle 7 lingue.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- il protocollo socket.io e gli eventi;
- il prompt e le risposte dell'AI;
- le regole dei flag.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Con il flag `chatbotEnabled` spento il chatbot non viene caricato (test esistente, da mantenere).
10. (specifico di questa sezione) Il focus entra nel pannello all'apertura e torna al pulsante alla chiusura (test e2e).

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### P2. Progetti (elenco e dettaglio)  —  priorità MEDIA  ·  complessità media

**Da fare prima:** Dopo T1.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Progetti (elenco e dettaglio)» del mio sito (repo gents88/site-sallaku).

CONTESTO
- L'elenco è `data: { preload: true }` (precaricato dal router, `app.routes.ts`). Il dettaglio per slug non esistente va tramite il backend (shell SEO) e restituisce 404 vero.
- misurato su `/projects`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 8 controlli sotto 44 px a 320 px touch, 631 nodi DOM, caricamento a rete ferma 1094 ms
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/projects/projects-list/projects-list.component.html` (86 righe)
- `frontend/src/app/features/projects/projects-list/projects-list.component.scss` (151 righe)
- `frontend/src/app/features/projects/projects-list/projects-list.component.ts` (166 righe)
- `frontend/src/app/features/projects/project-detail/project-detail.component.html` (85 righe)
- `frontend/src/app/features/projects/project-detail/project-detail.component.scss` (84 righe)
- `frontend/src/app/features/projects/project-detail/project-detail.component.spec.ts` (98 righe)
- `frontend/src/app/features/projects/project-detail/project-detail.component.ts` (137 righe)
DIPENDENZE
- ProjectsService (con cache), LanguageService, SeoService
- app-breadcrumb (condiviso da tutte le pagine)
- ViewTransitionNameOnClickDirective (transizioni tra pagine)
- I progetti statici (`staticProjects`, `projects-list.component.ts:69`) convivono con quelli dell'API

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice] impatto medio · sforzo basso — L'elenco non ha nessun test dedicato e ha 2 sottoscrizioni HTTP senza cancellazione; l'osservatore «reveal» è globale.
   evidenza: `features/projects/projects-list/projects-list.component.ts`: subscribe senza takeUntilDestroyed/unsubscribe, righe 63, 109
   evidenza: `features/projects/projects-list/projects-list.component.ts`: nessun file `.spec.ts` dedicato
2. [Codice] impatto basso · sforzo basso — Dettaglio: 2 sottoscrizioni senza cancellazione.
   evidenza: `features/projects/project-detail/project-detail.component.ts`: subscribe senza takeUntilDestroyed/unsubscribe, righe 84, 107
3. [UX] impatto medio · sforzo medio — Da verificare a runtime (non provato): cosa vede l'utente con zero progetti dall'API, con API lenta o in errore, e se il filtro per tecnologia (`selectedTech`) si può usare da tastiera.
   evidenza: `projects-list.component.ts:65-69` (`toggleTech`)
4. [Accessibilità] impatto basso · sforzo basso — 8 controlli sotto 44 px a 320 px (7 del chrome condiviso).
   evidenza: misurato su `/projects`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 8 controlli sotto 44 px a 320 px touch, 631 nodi DOM, caricamento a rete ferma 1094 ms

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Scrivere i test del componente elenco: caricamento, vuoto, errore, filtro per tecnologia, link al dettaglio.
2. Usare la direttiva «reveal» di P1 (se già fatta) e `takeUntilDestroyed` per le chiamate.
3. Verificare e correggere stati vuoto/errore/caricamento con testi tradotti (7 lingue) e skeleton senza salti di layout.
4. Rendere il filtro per tecnologia usabile da tastiera con `aria-pressed` e focus visibile, con test e2e.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- `staticProjects` e i loro testi;
- gli URL `/projects/:slug` e il comportamento 404 gestito dal backend.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Esiste `projects-list.component.spec.ts` con almeno 5 casi.
10. (specifico di questa sezione) Con API in errore la pagina mostra un messaggio tradotto, non una pagina vuota.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### L3. Ricerca PDF  —  priorità MEDIA  ·  complessità alta

**Da fare prima:** Dopo T6. Lavori recenti già pubblicati: errori tradotti, fonti mancanti, qualità dei risultati, lettore con ricerca/indice/gesti, aree di tocco, salto pagine bianche.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Ricerca PDF» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Cerca PDF di pubblico dominio e open access su 6 fonti tramite il backend (`/api/v1/pdf-search`), con lettore a canvas (pdf.js) su telefono e iframe su desktop.
- Il file passa dal proxy del backend con allow-list; nessun supporto alle richieste a intervalli.
- misurato su `/lab/pdf-search`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 11 controlli sotto 44 px a 320 px touch, 594 nodi DOM, caricamento a rete ferma 1098 ms
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/pdf-search/pdf-search.component.html` (465 righe)
- `frontend/src/app/features/admin/pdf-search/pdf-search.component.scss` (887 righe)
- `frontend/src/app/features/admin/pdf-search/pdf-search.component.spec.ts` (712 righe)
- `frontend/src/app/features/admin/pdf-search/pdf-search.component.ts` (1115 righe)
- `frontend/src/app/features/admin/pdf-search/reader-tools.ts` (+ spec)
- `frontend/src/app/core/services/pdf-search.service.ts`
- `backend/src/pdf-search/pdf-search.controller.ts` (proxy, righe 80–211)
- `backend/src/pdf-search/pdf-search.service.ts`
DIPENDENZE
- PdfjsService (condiviso con library, viewer, editor, sign-pdf, compress-pdf, ocr)
- LibraryService (IndexedDB) e WorkspaceService
- Backend: 6 provider esterni (Internet Archive, Gutenberg, arXiv, PMC, Zenodo, Wikimedia)

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Performance] impatto alto · sforzo alto — Il lettore scarica l'intero PDF prima di mostrare la prima pagina e il proxy tiene il file in memoria (fino a 100 MB): con file grandi su rete mobile l'attesa è lunga. La barra di avanzamento mitiga, non risolve.
   evidenza: `features/admin/pdf-search/pdf-search.component.ts` (`loadCanvasPreview`); `backend/src/pdf-search/pdf-search.controller.ts` (`readCapped`, `PROXY_MAX_BYTES`)
2. [Codice] impatto medio · sforzo alto — Componente da 1115 righe che contiene ricerca, elenco, lettore, gesti e azioni.
   evidenza: `features/admin/pdf-search/pdf-search.component.ts` (1115 righe), stile 790 righe
3. [UX] impatto medio · sforzo medio — La ricerca nel testo porta alla pagina ma non evidenzia la parola trovata.
   evidenza: `reader-tools.ts` (`findPagesWithText`)
4. [Contenuti] impatto basso · sforzo basso — Titolo dell'iframe in inglese (`title="PDF preview"`).
   evidenza: `pdf-search.component.html:394`
5. [Codice] impatto basso · sforzo basso — Due `any` residui.
   evidenza: `features/admin/pdf-search/pdf-search.component.html`: 2 usi di `$any(` (righe 316, 404)
6. [SEO/GEO] impatto medio · sforzo basso — Non ricontrollato: FAQ (6 domande) e dati strutturati sono nel componente; verificare che le risposte su fonti e legalità siano ancora corrette.
   evidenza: `pdf-search.component.ts:313-340`

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Dividere il componente in: elenco risultati, lettore (modale), barra comandi; spostare la logica del lettore in un servizio/classe testabile, SENZA cambiare comportamento (i test della cartella `pdf-search` (68 oggi) devono passare invariati).
2. Proporre un piano (con misure) per l'anteprima a intervalli: richieste `Range` nel proxy e `pdfjs` con `rangeChunkSize`; implementare solo se si riesce a dimostrare il guadagno e la sicurezza (allow-list invariata, limiti di dimensione).
3. Evidenziare nel testo della pagina la parola cercata (livello di testo di pdf.js) se la complessità è accettabile; altrimenti spiegare perché no.
4. Tradurre il titolo dell'iframe e rivedere FAQ e dati strutturati.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- l'allow-list degli host e i timeout del proxy;
- le fonti e la loro logica di ricerca;
- le soglie di qualità (150 ppi) senza una mia decisione.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) I test della cartella `pdf-search` del frontend (68) e quelli del backend (`pdf-search`, 81) passano invariati dopo la divisione.
10. (specifico di questa sezione) Su un PDF di prova a 390 px: ricerca nel testo, indice, schermo intero e gesti funzionano come prima (screenshot e prova riportata).

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### P4. Testimonianze  —  priorità MEDIA  ·  complessità media

**Da fare prima:** Dopo T1.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Testimonianze» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Pagina con elenco e modulo di invio protetto da Turnstile; un blocco di testimonianze compare anche nella home (`app-testimonials-wall`). Se non ci sono testimonianze pubbliche la pagina viene messa in `noindex` e la voce sparisce dal menu.
- misurato su `/testimonials`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 20 controlli sotto 44 px a 320 px touch, 560 nodi DOM, caricamento a rete ferma 1153 ms
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/testimonials/testimonials.component.html` (173 righe)
- `frontend/src/app/features/testimonials/testimonials.component.scss` (259 righe)
- `frontend/src/app/features/testimonials/testimonials.component.spec.ts` (168 righe)
- `frontend/src/app/features/testimonials/testimonials.component.ts` (231 righe)
- `frontend/src/app/shared/components/testimonials-wall/testimonials-wall.component.html` (35 righe)
- `frontend/src/app/shared/components/testimonials-wall/testimonials-wall.component.scss` (70 righe)
- `frontend/src/app/shared/components/testimonials-wall/testimonials-wall.component.ts` (49 righe)
- `frontend/src/app/shared/components/testimonial-proof/testimonial-proof.component.spec.ts` (71 righe)
- `frontend/src/app/shared/components/testimonial-proof/testimonial-proof.component.ts` (61 righe)
- `frontend/src/app/shared/components/rating-stars/rating-stars.component.html` (22 righe)
- `frontend/src/app/shared/components/rating-stars/rating-stars.component.scss` (30 righe)
- `frontend/src/app/shared/components/rating-stars/rating-stars.component.ts` (40 righe)
DIPENDENZE
- TestimonialsService (anche usato dalla navbar e dalla home)
- TurnstileWidgetComponent (condiviso con Contatti)
- `testimonials-manage` (amministrazione) scrive gli stessi dati

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [UX] impatto medio · sforzo basso — Con 0 testimonianze la pagina è indicizzabile solo dopo la risposta dell'API (`res.total ?? res.data?.length ?? 0` in `testimonials.component.ts:102`): da verificare lo stato intermedio e l'errore di rete.
   evidenza: `testimonials.component.ts:102`
2. [Codice] impatto basso · sforzo basso — Osservatore «reveal» locale mai disconnesso; 2 subscribe senza cancellazione; `testimonials-wall` e `rating-stars` senza test.
   evidenza: `testimonials.component.ts:80-92`
   evidenza: `features/testimonials/testimonials.component.ts`: subscribe senza takeUntilDestroyed/unsubscribe, righe 95, 169
   evidenza: `shared/components/testimonials-wall/testimonials-wall.component.ts`: subscribe senza takeUntilDestroyed/unsubscribe, righe 29, 34
3. [Accessibilità] impatto medio · sforzo basso — 20 controlli sotto 44 px a 320 px (7 del chrome): le stelle di valutazione e i campi del modulo sono i candidati.
   evidenza: misurato su `/testimonials`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 20 controlli sotto 44 px a 320 px touch, 560 nodi DOM, caricamento a rete ferma 1153 ms

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Verificare e correggere gli stati: caricamento, vuoto, errore API, invio riuscito, errore Turnstile, con testi tradotti.
2. Rendere le stelle una vera scelta da tastiera (`radiogroup`, frecce, etichetta per ogni valore) e a 44 px su touch; test del componente `rating-stars`.
3. Disconnettere l'osservatore e usare la direttiva comune (P1).

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- la moderazione e i dati in `testimonials-manage`;
- la regola «noindex se vuota».

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Con API in errore compare un messaggio e un pulsante «Riprova», non una pagina vuota.
10. (specifico di questa sezione) Le stelle si usano solo da tastiera e sono lette dagli screen reader (verifica con axe e un test).

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### L4. Libreria  —  priorità MEDIA  ·  complessità alta

**Da fare prima:** Dopo L1 (Workspace).

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Libreria» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Archivio locale dei PDF salvati (IndexedDB) con ricerca nel testo e chat sul documento (`LibraryChatService`).
- misurato su `/lab/library`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 13 controlli sotto 44 px a 320 px touch, 584 nodi DOM, caricamento a rete ferma 1108 ms
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/library/library.component.html` (314 righe)
- `frontend/src/app/features/admin/library/library.component.scss` (344 righe)
- `frontend/src/app/features/admin/library/library.component.spec.ts` (585 righe)
- `frontend/src/app/features/admin/library/library.component.ts` (563 righe)
- `frontend/src/app/core/services/library.service.ts`
- `frontend/src/app/core/services/library-chat.service.ts`
DIPENDENZE
- IndexedDB (nessun dato sul server)
- PdfjsService, WorkspaceService
- Ricerca PDF (L3) e Viewer (L9) salvano/aprono da qui

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice] impatto medio · sforzo medio — Componente da 563 righe; unico `setTimeout` senza clear; formattatore di dimensioni duplicato (T2).
   evidenza: `features/admin/library/library.component.ts`: setTimeout/setInterval senza clear, riga 119
   evidenza: `library.component.ts:554` (`formatSize`)
2. [UX] impatto alto · sforzo medio — Da verificare a runtime (non provato): IndexedDB bloccato (navigazione privata) o piena (quota): cosa vede l'utente? Esportazione/backup dei file salvati?
   evidenza: `library.service.ts:98` (factory `indexedDB`, può essere `null`)
3. [Accessibilità] impatto medio · sforzo basso — 13 controlli sotto 44 px a 320 px (7 del chrome).
   evidenza: misurato su `/lab/library`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 13 controlli sotto 44 px a 320 px touch, 584 nodi DOM, caricamento a rete ferma 1108 ms

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Gestire e testare IndexedDB non disponibile e quota piena con messaggi tradotti e una via d'uscita (scaricare il file).
2. Usare le utilità comuni di T2 e dividere il componente in elenco + dettaglio.
3. Verificare tastiera e focus nella lista e nel pannello chat; 44 px su touch.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- lo schema di IndexedDB e i dati già salvati dagli utenti (nessuna migrazione distruttiva).

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) I documenti già salvati si aprono dopo le modifiche (test con `fake-indexeddb`).

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### L10. Firma PDF / Compila PDF  —  priorità MEDIA  ·  complessità alta

**Da fare prima:** Dopo T2.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Firma PDF / Compila PDF» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Strumento del Lab che lavora nel browser (nessun file va sul server salvo dove indicato).
- È il componente più grande tra gli strumenti locali (850 righe) e gestisce firme disegnate/caricate, testo e date su più pagine.
- misurato su `/lab/sign-pdf`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 9 controlli sotto 44 px a 320 px touch, 572 nodi DOM, caricamento a rete ferma 1130 ms
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/sign-pdf/sign-pdf.component.html` (221 righe)
- `frontend/src/app/features/admin/sign-pdf/sign-pdf.component.scss` (236 righe)
- `frontend/src/app/features/admin/sign-pdf/sign-pdf.component.spec.ts` (167 righe)
- `frontend/src/app/features/admin/sign-pdf/sign-pdf.component.ts` (850 righe)
- `frontend/src/app/features/admin/sign-pdf/sign-pdf.utils.spec.ts` (162 righe)
- `frontend/src/app/features/admin/sign-pdf/sign-pdf.utils.ts` (228 righe)
DIPENDENZE
- pdf-lib (`sign-pdf.utils.ts:149`) e pdf.js
- IntersectionObserver per le pagine (`sign-pdf.component.ts:317`)
- WorkspaceService

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice] impatto medio · sforzo alto — Componente da 850 righe; 5 `any`.
   evidenza: `features/admin/sign-pdf/sign-pdf.component.html`: 5 usi di `$any(` (righe 67, 87, 175, 192 … (+1))
2. [Accessibilità] impatto alto · sforzo alto — Posizionare la firma sul PDF è un gesto di trascinamento: da verificare (non provato) che si possa fare da tastiera e da screen reader.
   evidenza: `sign-pdf.component.ts` (gesti di posizionamento)
3. [Performance] impatto medio · sforzo basso — Un solo timer senza clear e 4 revoche di URL: da verificare che l'osservatore delle pagine sia disconnesso in `ngOnDestroy`.
   evidenza: `sign-pdf.component.ts:317` (`stageObserver`)
4. [UX] impatto medio · sforzo medio — Su 320 px: area di posizionamento e firma da provare con le dita.
   evidenza: misurato su `/lab/sign-pdf`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 9 controlli sotto 44 px a 320 px touch, 572 nodi DOM, caricamento a rete ferma 1130 ms

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Dividere in sotto-componenti (elenco pagine, pannello firma, barra strumenti) senza cambiare comportamento, con i test esistenti invariati.
2. Aggiungere uno spostamento da tastiera (frecce, passi di 1 e 10 px) per le firme posizionate, con etichetta tradotta e test.
3. Tipizzare gli `any` e verificare `disconnect()` dell'osservatore alla distruzione.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- la qualità e il formato del PDF firmato;
- il testo sulla validità legale della firma (non cambiarlo).

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Una firma si sposta e si ridimensiona da tastiera (test).

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### L14. Visualizzatore PDF  —  priorità MEDIA  ·  complessità alta

**Da fare prima:** Dopo L1 e T2. È la parte del Lab più simile al lettore della Ricerca PDF: allinea i due, non duplicare.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Visualizzatore PDF» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Strumento del Lab che lavora nel browser (nessun file va sul server salvo dove indicato).
- Visualizza un PDF con annotazioni (`viewer-annotations.ts`) e permette di fare domande al documento (`app-ask-document`).
- misurato su `/lab/viewer`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 9 controlli sotto 44 px a 320 px touch, 570 nodi DOM, caricamento a rete ferma 984 ms
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/viewer/viewer-annotations.spec.ts` (139 righe)
- `frontend/src/app/features/admin/viewer/viewer-annotations.ts` (95 righe)
- `frontend/src/app/features/admin/viewer/viewer.component.html` (250 righe)
- `frontend/src/app/features/admin/viewer/viewer.component.scss` (279 righe)
- `frontend/src/app/features/admin/viewer/viewer.component.spec.ts` (387 righe)
- `frontend/src/app/features/admin/viewer/viewer.component.ts` (589 righe)
DIPENDENZE
- PdfjsService (`ngOnDestroy` chiama `close()`, `viewer.component.ts:155`)
- LibraryService (salvataggio)
- app-ask-document (AI)

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice] impatto medio · sforzo basso — 20 `<button>` senza `type`; 4 `any`.
   evidenza: `features/admin/viewer/viewer.component.html`: 20 `<button>` senza `type` (righe 56, 62, 66, 68, 69, 90, 91, 97 … (+12))
   evidenza: `features/admin/viewer/viewer.component.html`: 4 usi di `$any(` (righe 59, 76, 77, 243)
2. [UX] impatto alto · sforzo medio — Il lettore della Ricerca PDF ha ora ricerca nel testo, indice, pizzica, doppio tocco, scorciatoie e ultima pagina letta; il Visualizzatore no: l'esperienza è diversa per lo stesso tipo di file.
   evidenza: `features/admin/pdf-search/reader-tools.ts` vs `features/admin/viewer/viewer.component.ts`
3. [Accessibilità] impatto medio · sforzo medio — Da verificare (non provato): navigazione da tastiera tra pagine e annotazioni, `aria-label` dei comandi.
   evidenza: `viewer.component.html` (250 righe)

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Riusare `reader-tools.ts` (ricerca nel testo, indice, gesti, ultima pagina) nel Visualizzatore senza duplicare il codice (spostare il file in `shared/utils/` se serve: è consentito solo per questo).
2. Aggiungere `type` ai pulsanti e tipizzare gli `any`.
3. Verificare e correggere la tastiera e le etichette.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- la logica delle annotazioni salvate e il formato.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Ricerca nel testo e indice funzionano nel Visualizzatore con lo stesso PDF di prova della Ricerca PDF.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### L2. I miei file (risultati salvati)  —  priorità MEDIA  ·  complessità media

**Da fare prima:** Dopo T6 (errori tradotti).

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «I miei file (risultati salvati)» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Richiede il login (apre la finestra di accesso); elenca i risultati salvati dagli strumenti AI. La rotta non è prerenderizzata (`nav-registry.json`: `prerender` assente).
- misurato su `/lab/i-miei-file`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 19 controlli sotto 44 px a 320 px touch, 504 nodi DOM, caricamento a rete ferma 917 ms
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/my-saved-results/my-saved-results.component.html` (108 righe)
- `frontend/src/app/features/admin/my-saved-results/my-saved-results.component.scss` (125 righe)
- `frontend/src/app/features/admin/my-saved-results/my-saved-results.component.spec.ts` (97 righe)
- `frontend/src/app/features/admin/my-saved-results/my-saved-results.component.ts` (219 righe)
- `frontend/src/app/core/services/saved-results.service.ts`
DIPENDENZE
- AuthService/AuthModalService
- SavedResultsService (API)
- Strumenti AI che salvano: pdf-summary, ai-formatter, pdf-translate, ai-ppt, ocr

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice] impatto medio · sforzo basso — 5 sottoscrizioni senza cancellazione e 4 `<button>` senza `type`.
   evidenza: `features/admin/my-saved-results/my-saved-results.component.html`: 5 `<button>` senza `type` (righe 14, 32, 38, 50, 92)
   evidenza: `features/admin/my-saved-results/my-saved-results.component.ts`: subscribe senza takeUntilDestroyed/unsubscribe, righe 94, 115, 129, 145, 160
2. [UX] impatto medio · sforzo medio — Da verificare a runtime (non provato): utente non loggato, elenco vuoto, eliminazione con conferma, errore del server.
   evidenza: `my-saved-results.component.ts:94-160`
3. [Accessibilità] impatto medio · sforzo basso — 19 controlli sotto 44 px a 320 px (7 del chrome): pulsanti dell'elenco.
   evidenza: misurato su `/lab/i-miei-file`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 19 controlli sotto 44 px a 320 px touch, 504 nodi DOM, caricamento a rete ferma 917 ms

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Gestire e testare i 4 stati (non loggato, vuoto, caricamento, errore) con testi tradotti.
2. Aggiungere conferma prima di eliminare e annuncio `aria-live` dell'esito.
3. Portare i pulsanti a 44 px su touch.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- il formato dei dati salvati e l'API.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Test dei 4 stati e dell'eliminazione con conferma.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### L5. Riassunto PDF (AI)  —  priorità MEDIA  ·  complessità media

**Da fare prima:** Dopo T2 e T6.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Riassunto PDF (AI)» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Carica un PDF, lo manda al backend AI e mostra il riassunto; richiede accesso per salvare i risultati; mostra la quota di utilizzo (`app-ai-quota`).
- misurato su `/lab/pdf-summary`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 11 controlli sotto 44 px a 320 px touch, 577 nodi DOM, caricamento a rete ferma 1011 ms
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/pdf-summary/pdf-summary.component.html` (193 righe)
- `frontend/src/app/features/admin/pdf-summary/pdf-summary.component.scss` (197 righe)
- `frontend/src/app/features/admin/pdf-summary/pdf-summary.component.ts` (332 righe)
DIPENDENZE
- Backend AI (flag `aiEnabled`)
- app-ai-quota, app-ask-document, app-request-progress, app-offline-tool-hint
- WorkspaceService e SavedResultsService

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice] impatto medio · sforzo basso — Nessun test dedicato; `<button>` senza `type`; timer senza clear; sottoscrizione senza cancellazione.
   evidenza: `features/admin/pdf-summary/pdf-summary.component.html`: 11 `<button>` senza `type` (righe 29, 32, 67, 81, 88, 161, 164, 165 … (+3))
   evidenza: `features/admin/pdf-summary/pdf-summary.component.ts`: subscribe senza takeUntilDestroyed/unsubscribe, riga 234
   evidenza: `features/admin/pdf-summary/pdf-summary.component.ts`: setTimeout/setInterval senza clear, righe 206, 213, 238, 246, 274
2. [Contenuti/UX] impatto alto · sforzo medio — Messaggio d'errore del server mostrato grezzo (T6).
   evidenza: `pdf-summary.component.ts:242,291`
3. [UX] impatto medio · sforzo medio — Da verificare (non provato): flag AI spento, quota esaurita, PDF scansionato senza testo, file oltre il limite, offline.
   evidenza: `pdf-summary.component.ts` (usa `NetworkStatusService`, `app-ai-quota`)

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Scrivere i test dei flussi (successo, quota, flag spento, file non valido, offline).
2. Tradurre gli errori (T6) e annunciarli con `role="alert"`.
3. Aggiungere `type` ai pulsanti e cancellare timer e richieste alla distruzione.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- il formato di richiesta/risposta del backend AI;
- i limiti di quota.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Esiste `pdf-summary.component.spec.ts` con almeno 6 casi.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### L6. AI Formatter  —  priorità MEDIA  ·  complessità media

**Da fare prima:** Dopo T2 e T6.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «AI Formatter» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Riformatta un testo con l'AI e mostra anteprima e Markdown; l'anteprima è HTML generato da un convertitore Markdown scritto in casa e passato a `bypassSecurityTrustHtml`.
- misurato su `/lab/ai-formatter`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 15 controlli sotto 44 px a 320 px touch, 637 nodi DOM, caricamento a rete ferma 1148 ms
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/ai-formatter/ai-formatter.component.html` (271 righe)
- `frontend/src/app/features/admin/ai-formatter/ai-formatter.component.scss` (854 righe)
- `frontend/src/app/features/admin/ai-formatter/ai-formatter.component.ts` (466 righe)
- `frontend/src/app/core/services/ai-formatter.service.ts`
DIPENDENZE
- AiFormatterService, SavedResultsService
- app-ai-quota, app-request-progress, app-request-retry
- DOMPurify è già nel progetto e usato in `features/admin/editor/editor.component.ts:9,367`

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice/Sicurezza] impatto alto · sforzo basso — L'anteprima aggira il sanitizer di Angular (`bypassSecurityTrustHtml`) con un convertitore Markdown manuale. Il convertitore esegue l'escape di `& < >` (riga 382), quindi oggi non è un buco noto, ma qualunque modifica al convertitore può diventarlo: servirebbe una seconda difesa.
   evidenza: `ai-formatter.component.ts:159` e `:370-382`; DOMPurify già usato in `editor.component.ts:367`
2. [Codice] impatto medio · sforzo basso — Nessun test dedicato; 11 `<button>` senza `type`; 6 timer con 1 solo clear.
   evidenza: `features/admin/ai-formatter/ai-formatter.component.html`: 11 `<button>` senza `type` (righe 22, 25, 72, 159, 163, 167, 189, 194 … (+3))
   evidenza: `features/admin/ai-formatter/ai-formatter.component.ts`: nessun file `.spec.ts` dedicato
3. [Contenuti/UX] impatto alto · sforzo medio — Errore del server mostrato grezzo (T6).
   evidenza: `ai-formatter.component.ts:193,292`

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Passare l'HTML generato da DOMPurify (già nel progetto) prima di `bypassSecurityTrustHtml`, con test che provino che `<script>`, `onerror=` e `javascript:` vengono rimossi.
2. Scrivere i test del componente e del convertitore Markdown.
3. Tradurre gli errori (T6), aggiungere `type` ai pulsanti e cancellare i timer.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- il prompt e il formato del backend AI;
- l'aspetto dell'anteprima.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Un test con input malevolo (`<img src=x onerror=...>`) non produce attributi di evento nell'anteprima.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### L7. Traduci PDF (AI)  —  priorità MEDIA  ·  complessità alta

**Da fare prima:** Dopo T2 e T6.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Traduci PDF (AI)» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Traduce un PDF e mostra originale e tradotto affiancati in iframe; stile da 24 kB e 426 righe.
- misurato su `/lab/pdf-translate`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 9 controlli sotto 44 px a 320 px touch, 691 nodi DOM, caricamento a rete ferma 1110 ms
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/pdf-translate/pdf-translate.component.html` (360 righe)
- `frontend/src/app/features/admin/pdf-translate/pdf-translate.component.scss` (946 righe)
- `frontend/src/app/features/admin/pdf-translate/pdf-translate.component.ts` (426 righe)
- `frontend/src/app/core/services/pdf-translate.service.ts`
DIPENDENZE
- PdfTranslateService, SavedResultsService, NetworkStatusService
- app-ai-quota, app-request-progress, app-request-retry
- WorkspaceService

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice] impatto medio · sforzo basso — Nessun test dedicato; 15 `<button>` senza `type`; URL temporanei e timer.
   evidenza: `features/admin/pdf-translate/pdf-translate.component.html`: 15 `<button>` senza `type` (righe 22, 77, 80, 91, 99, 115, 156, 178 … (+7))
   evidenza: `features/admin/pdf-translate/pdf-translate.component.ts`: nessun file `.spec.ts` dedicato
2. [Contenuti/Accessibilità] impatto medio · sforzo basso — Titoli degli iframe in inglese non tradotti.
   evidenza: `pdf-translate.component.html:268,286`
3. [Contenuti/UX] impatto alto · sforzo medio — Errori del server mostrati grezzi (T6).
   evidenza: `pdf-translate.component.ts:321,402`
4. [Sicurezza] impatto medio · sforzo basso — Gli URL degli iframe passano da `bypassSecurityTrustResourceUrl`: sono URL `blob:` creati dal componente (non URL esterni); da confermare e bloccare con un test.
   evidenza: `pdf-translate.component.ts:205,213`

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Test dei flussi (successo, quota, errore, file grande, offline).
2. Tradurre titoli iframe ed errori; aggiungere `type` ai pulsanti.
3. Verificare che gli URL `blob:` siano revocati alla distruzione e al cambio file (usando T2).

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- il backend di traduzione e le lingue supportate.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Test che garantisce che solo URL `blob:` entrano nel sanitizer.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### L8. AI PPT (presentazioni)  —  priorità MEDIA  ·  complessità alta

**Da fare prima:** Dopo T2 e T6.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «AI PPT (presentazioni)» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Genera una presentazione con l'AI e la esporta; 336 righe di componente e 25 kB di stile.
- misurato su `/lab/ai-ppt`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 9 controlli sotto 44 px a 320 px touch, 658 nodi DOM, caricamento a rete ferma 1132 ms
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/ai-ppt/ai-ppt.component.html` (346 righe)
- `frontend/src/app/features/admin/ai-ppt/ai-ppt.component.scss` (913 righe)
- `frontend/src/app/features/admin/ai-ppt/ai-ppt.component.ts` (336 righe)
- `frontend/src/app/core/services/ai-ppt.service.ts`
DIPENDENZE
- AiPptService (usa `pdf-lib` in `ai-ppt.service.ts:85`, import dinamico)
- app-ai-quota, app-request-progress, app-request-retry
- SavedResultsService

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice] impatto medio · sforzo basso — Nessun test dedicato; 20 `<button>` senza `type`; timer senza clear.
   evidenza: `features/admin/ai-ppt/ai-ppt.component.html`: 20 `<button>` senza `type` (righe 22, 25, 85, 97, 115, 153, 176, 232 … (+12))
   evidenza: `features/admin/ai-ppt/ai-ppt.component.ts`: setTimeout/setInterval senza clear, righe 205, 255, 282, 290, 300
   evidenza: `features/admin/ai-ppt/ai-ppt.component.ts`: nessun file `.spec.ts` dedicato
2. [Contenuti/UX] impatto alto · sforzo medio — Errori del server mostrati grezzi (T6).
   evidenza: `ai-ppt.component.ts:209,286`
3. [Codice] impatto medio · sforzo medio — Funzione `formatBytes` privata duplicata (T2).
   evidenza: `ai-ppt.component.ts:308`

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Test dei flussi principali e degli errori.
2. Tradurre gli errori (T6); `type` ai pulsanti; usare `formatBytes` comune (T2).
3. Verificare anteprima e download del file generato su 390 px.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- il formato del file generato e i modelli.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Esiste `ai-ppt.component.spec.ts` con almeno 6 casi.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### L9. PDF Editor (Unisci, Dividi, Ruota, Modifica PDF)  —  priorità MEDIA  ·  complessità media

**Da fare prima:** Dopo L0 (hub e intenti) e T2.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «PDF Editor (Unisci, Dividi, Ruota, Modifica PDF)» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Strumento del Lab che lavora nel browser (nessun file va sul server salvo dove indicato).
- Le 4 pagine «per ricerca» (`lab_intents`) usano questo stesso componente con testi diversi.
- misurato su `/lab/pdf-editor`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 9 controlli sotto 44 px a 320 px touch, 573 nodi DOM, caricamento a rete ferma 1065 ms
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/pdf-editor/pdf-editor.component.html` (133 righe)
- `frontend/src/app/features/admin/pdf-editor/pdf-editor.component.scss` (121 righe)
- `frontend/src/app/features/admin/pdf-editor/pdf-editor.component.spec.ts` (69 righe)
- `frontend/src/app/features/admin/pdf-editor/pdf-editor.component.ts` (420 righe)
DIPENDENZE
- pdf-lib (`pdf-editor.component.ts:278`, import dinamico) e pdf.js per le anteprime
- WorkspaceService
- LabInfoService (testi SEO per rotta)

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice] impatto medio · sforzo basso — Nessun `ngOnDestroy`: gli URL delle anteprime e il documento pdf.js non vengono liberati alla chiusura della pagina; 8 `<button>` senza `type`; `any`.
   evidenza: `features/admin/pdf-editor/pdf-editor.component.html`: 8 `<button>` senza `type` (righe 87, 88, 89, 90, 91, 115, 116, 117)
   evidenza: `features/admin/pdf-editor/pdf-editor.component.html`: 2 usi di `$any(` (righe 106, 112)
2. [UX] impatto medio · sforzo medio — Da verificare (non provato): riordino/rotazione con file da 100+ pagine (tempo e memoria), annullamento, nome del file di uscita.
   evidenza: `pdf-editor.component.ts:278`
3. [Accessibilità] impatto medio · sforzo medio — Riordino delle pagine: da verificare che esista un'alternativa da tastiera al trascinamento.
   evidenza: non provato

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Aggiungere la pulizia alla distruzione (revoca URL, `destroy()` dei documenti pdf.js) con test.
2. Garantire l'alternativa da tastiera al riordino (pulsanti sposta su/giù con etichette tradotte) e testarla.
3. Provare con un PDF da 100+ pagine e riportare tempi e memoria; se è lento, proporre miglioramenti (miniature differite).
4. `type` ai pulsanti e tipi al posto di `any`.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- il formato dei PDF prodotti;
- i testi delle 4 pagine di intento.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Con il file aperto, uscire dalla pagina libera gli URL (test).

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### L12. Strumenti immagine (HEIC→JPG, ridimensiona, comprimi, WebP↔JPG)  —  priorità MEDIA  ·  complessità media

**Da fare prima:** Dopo T2.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Strumenti immagine (HEIC→JPG, ridimensiona, comprimi, WebP↔JPG)» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Strumento del Lab che lavora nel browser (nessun file va sul server salvo dove indicato).
- La libreria HEIC pesa circa 1,3 MB in un chunk a parte (`chunk-…js` in build) ed è caricata solo quando serve (`image-tools.component.ts:269`).
- misurato su `/lab/image-tools`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 9 controlli sotto 44 px a 320 px touch, 568 nodi DOM, caricamento a rete ferma 1051 ms
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/image-tools/image-tools.component.html` (146 righe)
- `frontend/src/app/features/admin/image-tools/image-tools.component.scss` (105 righe)
- `frontend/src/app/features/admin/image-tools/image-tools.component.ts` (374 righe)
- `frontend/src/app/features/admin/image-tools/image-tools.utils.spec.ts` (105 righe)
- `frontend/src/app/features/admin/image-tools/image-tools.utils.ts` (172 righe)
DIPENDENZE
- `heic2any` (import dinamico)
- WorkspaceService
- Limiti: `MAX_FILES`, `MAX_FILE_BYTES`, `MAX_PIXELS` in `image-tools.utils.ts`

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Performance] impatto medio · sforzo basso — Il chunk HEIC da 1,3 MB si scarica al primo file HEIC: da verificare che l'utente veda un avanzamento e che il tempo di attesa sia comunicato.
   evidenza: `image-tools.component.ts:269`
2. [Codice] impatto medio · sforzo basso — Nessun test dedicato del componente (c'è uno spec solo per le utilità); `$any`.
   evidenza: `features/admin/image-tools/image-tools.component.html`: 2 usi di `$any(` (righe 66, 75)
3. [UX] impatto medio · sforzo medio — Più file insieme: da verificare messaggi per file rifiutati (troppo grandi/pixel) e download in ZIP.
   evidenza: `image-tools.utils.ts` (`buildZip`, limiti)

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Mostrare avanzamento durante il download della libreria HEIC e la conversione.
2. Test del componente: file rifiutato, conversione multipla, ZIP.
3. Messaggi chiari e tradotti per i limiti superati.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- i limiti di dimensione e i formati supportati senza una mia decisione.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Con un HEIC di prova compare l'avanzamento e il file convertito si scarica (prova riportata).

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### L15. Editor di documenti  —  priorità MEDIA  ·  complessità media

**Da fare prima:** Dopo T2 e T6.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Editor di documenti» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Strumento del Lab che lavora nel browser (nessun file va sul server salvo dove indicato).
- Editor di testo con importazione/esportazione; usa DOMPurify (`editor.component.ts:9,362-367`).
- È la pagina con più controlli sotto 44 px a 320 px (30).
- misurato su `/lab/editor`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 30 controlli sotto 44 px a 320 px touch, 608 nodi DOM, caricamento a rete ferma 1145 ms
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/editor/editor.component.html` (84 righe)
- `frontend/src/app/features/admin/editor/editor.component.scss` (107 righe)
- `frontend/src/app/features/admin/editor/editor.component.ts` (406 righe)
DIPENDENZE
- ConversionService (esporta in vari formati)
- DOMPurify (già nel progetto)
- WorkspaceService

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Accessibilità] impatto alto · sforzo medio — 30 controlli sotto 44 px a 320 px (23 oltre il chrome): barra degli strumenti e pulsanti «Importa/HTML» da 37 px di altezza; campo nome documento da 35 px.
   evidenza: misurato su `/lab/editor`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 30 controlli sotto 44 px a 320 px touch, 608 nodi DOM, caricamento a rete ferma 1145 ms
   evidenza: misura: `input.in.doc-name` 230×35, `button.btn Importa` 89×37
2. [Codice] impatto medio · sforzo basso — Nessun test dedicato; 7 `<button>` senza `type`; 3 `any`.
   evidenza: `features/admin/editor/editor.component.html`: 7 `<button>` senza `type` (righe 32, 34, 35, 36, 39, 58, 63)
   evidenza: `features/admin/editor/editor.component.html`: 2 usi di `$any(` (righe 30, 47)
   evidenza: `features/admin/editor/editor.component.ts`: nessun file `.spec.ts` dedicato
3. [UX] impatto medio · sforzo medio — Da verificare (non provato): se esiste un salvataggio automatico e cosa succede alla chiusura accidentale della pagina con testo non esportato.
   evidenza: `editor.component.ts` (nessun autosave verificato)

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Portare la barra degli strumenti a 44 px su touch e verificare che sia usabile a 320 px senza scroll orizzontale.
2. Test del componente: importazione, sanificazione (input con `<script>`), esportazione, autosave.
3. Avvisare l'utente prima di chiudere la pagina con testo non esportato (se non c'è già).

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- i formati di esportazione;
- la sanificazione con DOMPurify (può solo diventare più restrittiva con test).

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Nessun controllo della barra è sotto 44 px a 320 px su touch.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### L11. Comprimi PDF / Riduci dimensione  —  priorità BASSA  ·  complessità media

**Da fare prima:** Dopo T2.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Comprimi PDF / Riduci dimensione» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Strumento del Lab che lavora nel browser (nessun file va sul server salvo dove indicato).
- Ricomprime le pagine come immagini JPEG (`MAX_PAGE_PIXELS`); è la pagina con il caricamento più lento nelle misure (1661 ms contro circa 1000 ms), probabilmente per il codice pdf.js; da verificare.
- misurato su `/lab/compress-pdf`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 9 controlli sotto 44 px a 320 px touch, 586 nodi DOM, caricamento a rete ferma 1661 ms
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/compress-pdf/compress-pdf.component.html` (132 righe)
- `frontend/src/app/features/admin/compress-pdf/compress-pdf.component.scss` (103 righe)
- `frontend/src/app/features/admin/compress-pdf/compress-pdf.component.spec.ts` (133 righe)
- `frontend/src/app/features/admin/compress-pdf/compress-pdf.component.ts` (317 righe)
- `frontend/src/app/features/admin/compress-pdf/compress-pdf.utils.spec.ts` (85 righe)
- `frontend/src/app/features/admin/compress-pdf/compress-pdf.utils.ts` (97 righe)
DIPENDENZE
- pdf-lib (`compress-pdf.utils.ts:47,64`)
- pdf.js
- WorkspaceService

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Performance] impatto medio · sforzo medio — Caricamento a rete ferma di 1661 ms (misura singola, API simulata) contro circa 1000 ms delle altre pagine: da riconfermare con più misure.
   evidenza: misurato su `/lab/compress-pdf`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 9 controlli sotto 44 px a 320 px touch, 586 nodi DOM, caricamento a rete ferma 1661 ms
2. [UX] impatto medio · sforzo medio — Il risultato «non conviene» (`isWorthIt`) e i progressi: da verificare come sono comunicati; stima del risparmio prima di iniziare.
   evidenza: `compress-pdf.utils.ts` (`isWorthIt`)
3. [Codice] impatto basso · sforzo basso — `formatBytes` duplicato (T2); un timer senza clear.
   evidenza: `compress-pdf.utils.ts:69`

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Misurare 5 volte il caricamento e, se è davvero più lento, individuare cosa lo causa (bundle del componente, pdf.js caricato subito).
2. Mostrare progresso e possibilità di annullare; comunicare in modo chiaro il caso «nessun risparmio».
3. Usare le utilità comuni (T2).

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- gli algoritmi di compressione e le soglie.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Annullare una compressione in corso libera la memoria (prova riportata).

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### L13. Generatore QR (testo, URL, Wi-Fi, WhatsApp, vCard)  —  priorità BASSA  ·  complessità media

**Da fare prima:** Dopo T2.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Generatore QR (testo, URL, Wi-Fi, WhatsApp, vCard)» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Strumento del Lab che lavora nel browser (nessun file va sul server salvo dove indicato).
- misurato su `/lab/qr-code`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 12 controlli sotto 44 px a 320 px touch, 609 nodi DOM, caricamento a rete ferma 1131 ms
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/qr-code/qr-code.component.html` (137 righe)
- `frontend/src/app/features/admin/qr-code/qr-code.component.scss` (79 righe)
- `frontend/src/app/features/admin/qr-code/qr-code.component.spec.ts` (110 righe)
- `frontend/src/app/features/admin/qr-code/qr-code.component.ts` (246 righe)
- `frontend/src/app/features/admin/qr-code/qr-code.utils.spec.ts` (117 righe)
- `frontend/src/app/features/admin/qr-code/qr-code.utils.ts` (160 righe)
DIPENDENZE
- `qrcode-generator` (`qr-code.component.ts:7`)
- DomSanitizer per l'anteprima SVG (`qr-code.component.ts:94`)

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice] impatto medio · sforzo basso — 22 usi di `$any($event.target).value` nel template: tipi deboli.
   evidenza: `features/admin/qr-code/qr-code.component.html`: 22 usi di `$any(` (righe 24, 28, 32, 34 … (+18))
2. [Sicurezza] impatto basso · sforzo basso — L'anteprima è un SVG passato a `bypassSecurityTrustUrl` come `data:`: il contenuto arriva dal generatore, ma l'input dell'utente (testo, SSID) finisce nel QR: da verificare l'escape.
   evidenza: `qr-code.component.ts:94`
3. [Accessibilità] impatto medio · sforzo basso — Il QR deve avere un testo alternativo che dica cosa contiene; 12 controlli sotto 44 px a 320 px (7 del chrome).
   evidenza: misurato su `/lab/qr-code`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 12 controlli sotto 44 px a 320 px touch, 609 nodi DOM, caricamento a rete ferma 1131 ms
4. [Contenuti] impatto medio · sforzo basso — Per vCard/Wi-Fi: nota sulla privacy (i dati non lasciano il browser) e sul fatto che il QR non è modificabile dopo la stampa.
   evidenza: `lab_info.*` (da leggere)

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Sostituire i `$any` con un gestore tipizzato (`setFieldFromEvent`).
2. Aggiungere `alt` descrittivo al QR e test; verificare con caratteri speciali nel Wi-Fi (`;`, `,`, `"`, `\`) che il payload sia corretto.
3. Verificare che la nota privacy ci sia nelle 7 lingue.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- il formato dei QR generati (compatibilità con gli scanner).

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Test con SSID e password con caratteri speciali.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### L17. OCR (testo da immagine/PDF)  —  priorità MEDIA  ·  complessità media

**Da fare prima:** Dopo T2 e T6.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «OCR (testo da immagine/PDF)» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Estrae testo da immagini e PDF scansionati; il riconoscimento passa da `OcrService`.
- misurato su `/lab/ocr`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 11 controlli sotto 44 px a 320 px touch, 580 nodi DOM, caricamento a rete ferma 986 ms
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/ocr/ocr.component.html` (184 righe)
- `frontend/src/app/features/admin/ocr/ocr.component.scss` (127 righe)
- `frontend/src/app/features/admin/ocr/ocr.component.spec.ts` (185 righe)
- `frontend/src/app/features/admin/ocr/ocr.component.ts` (527 righe)
- `frontend/src/app/core/services/ocr.service.ts`
DIPENDENZE
- OcrService (API)
- PdfjsService per le pagine dei PDF
- LibraryService e SavedResultsService (salvataggio)

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice] impatto medio · sforzo basso — Nessun `ngOnDestroy`; 9 `<button>` senza `type`; 6 timer senza clear; formattatore di byte duplicato.
   evidenza: `features/admin/ocr/ocr.component.html`: 9 `<button>` senza `type` (righe 16, 19, 70, 72, 112, 122, 124, 131 … (+1))
   evidenza: `features/admin/ocr/ocr.component.ts`: setTimeout/setInterval senza clear, righe 246, 278, 302, 310, 318, 330
   evidenza: `ocr.component.ts:341`
2. [Contenuti/UX] impatto alto · sforzo medio — Errori del server grezzi (T6).
   evidenza: `ocr.component.ts:306,522`
3. [UX] impatto medio · sforzo medio — Da verificare (non provato): PDF con molte pagine (tempo, progresso, annullamento), lingue riconoscibili e come si scelgono (`onLangChange`).
   evidenza: `ocr.component.ts:186`

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Aggiungere pulizia alla distruzione e annullamento della richiesta in corso.
2. Tradurre gli errori (T6), `type` ai pulsanti, `formatBytes` comune.
3. Mostrare progresso per pagina sui PDF lunghi.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- il motore OCR e le lingue supportate dal backend.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Annullare un OCR in corso interrompe la richiesta (test).

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### L18. Scanner documenti (fotocamera)  —  priorità MEDIA  ·  complessità alta

**Da fare prima:** Dopo T2 e T6.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Scanner documenti (fotocamera)» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Usa la fotocamera, ritaglia le pagine, le unisce in PDF e può fare OCR. 734 righe.
- La fotocamera viene fermata alla distruzione (`scanner.component.ts:144,178` `getTracks().forEach(stop)`): comportamento corretto, da non rompere.
- misurato su `/lab/scanner`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 11 controlli sotto 44 px a 320 px touch, 589 nodi DOM, caricamento a rete ferma 1101 ms
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/scanner/scanner.component.html` (167 righe)
- `frontend/src/app/features/admin/scanner/scanner.component.scss` (111 righe)
- `frontend/src/app/features/admin/scanner/scanner.component.spec.ts` (216 righe)
- `frontend/src/app/features/admin/scanner/scanner.component.ts` (734 righe)
DIPENDENZE
- `navigator.mediaDevices.getUserMedia` (`scanner.component.ts:157`)
- ConversionService (PDF), OcrService
- WorkspaceService

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice] impatto medio · sforzo basso — 16 `<button>` senza `type`; 6 timer senza clear (alcuni revocano URL dopo 4 s).
   evidenza: `features/admin/scanner/scanner.component.html`: 16 `<button>` senza `type` (righe 12, 16, 18, 58, 59, 60, 61, 89 … (+8))
   evidenza: `features/admin/scanner/scanner.component.ts`: setTimeout/setInterval senza clear, righe 424, 479, 487, 494, 505, 550
2. [UX] impatto alto · sforzo medio — Da verificare su telefono vero (non provato qui): permesso negato, nessuna fotocamera, rotazione dello schermo, pagina scura/sfocata, riordino delle pagine.
   evidenza: `scanner.component.ts:150-160`
3. [Contenuti/UX] impatto medio · sforzo medio — Errore del server grezzo (T6).
   evidenza: `scanner.component.ts:525`

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Test dei casi: permesso negato, assenza di fotocamera, contesto non sicuro (già gestito alle righe 150-155), pulizia alla distruzione.
2. Sostituire i timer di revoca a 4 s con la funzione comune di T2.
3. Provare la rotazione dello schermo e riportare cosa succede.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- la gestione dei flussi della fotocamera (arresto delle tracce).

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Alla chiusura della pagina nessuna traccia video resta attiva (test con una `MediaStream` finta).

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### G2. Ricerca nel sito (palette Ctrl+K) e pagina /search  —  priorità MEDIA  ·  complessità media

**Da fare prima:** Dopo T1 (la palette è raggiunta dal chrome).

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Ricerca nel sito (palette Ctrl+K) e pagina /search» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Palette di ricerca con le voci del registro e azioni (installa app, cambio lingua) oltre ai risultati di ricerca; l'amministratore vede anche le voci della dashboard (`AdminSearchService`).
- Esiste un test e2e della palette (`frontend/e2e/a11y.spec.ts`: apertura, frecce, Esc).
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/shared/components/search-overlay/search-overlay.component.html` (64 righe)
- `frontend/src/app/shared/components/search-overlay/search-overlay.component.scss` (71 righe)
- `frontend/src/app/shared/components/search-overlay/search-overlay.component.spec.ts` (198 righe)
- `frontend/src/app/shared/components/search-overlay/search-overlay.component.ts` (336 righe)
- `frontend/src/app/features/search/search-results/search-results.component.html` (84 righe)
- `frontend/src/app/features/search/search-results/search-results.component.scss` (119 righe)
- `frontend/src/app/features/search/search-results/search-results.component.ts` (153 righe)
DIPENDENZE
- `searchableEntries()` del registro (solo voci pubbliche)
- SearchService → API
- InstallPromptService, LanguageSwitchService (azioni)

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice] impatto medio · sforzo basso — La pagina `/search` non ha test dedicati e usa stato a campi con 5 `markForCheck`; la palette ha una sottoscrizione senza cancellazione e un timer senza clear.
   evidenza: `features/search/search-results/search-results.component.ts`: subscribe senza takeUntilDestroyed/unsubscribe, righe 57, 118
   evidenza: `features/search/search-results/search-results.component.ts`: nessun file `.spec.ts` dedicato
   evidenza: `features/search/search-results/search-results.component.ts`: 5 chiamate markForCheck/detectChanges e solo 0 signal (stato a campi in un'app zoneless, `app.config.ts:50`)
   evidenza: `shared/components/search-overlay/search-overlay.component.ts`: subscribe senza takeUntilDestroyed/unsubscribe, riga 184
   evidenza: `shared/components/search-overlay/search-overlay.component.ts`: setTimeout/setInterval senza clear, riga 217
2. [UX] impatto medio · sforzo medio — Da verificare (non provato): nessun risultato, errore API, ricerca durante la digitazione veloce (richieste sovrapposte), risultati in lingua diversa da quella attiva.
   evidenza: `search-overlay.component.ts:184`
3. [Accessibilità] impatto basso · sforzo basso — Il test della palette era instabile (1 volta su 5) per una gara tra rendering e frecce: stesso problema potrebbe colpire un utente veloce.
   evidenza: `frontend/e2e/a11y.spec.ts` (test «palette Ctrl+K»)

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Annullare le richieste precedenti (`switchMap`) e cancellare timer e sottoscrizioni alla chiusura.
2. Test di `/search` e dello stato vuoto/errore con testi tradotti.
3. Verificare che la voce selezionata non cambi quando arrivano nuovi risultati mentre l'utente usa le frecce.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- il formato dei risultati dell'API di ricerca.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Il test e2e della palette passa 10 volte su 10 di seguito (verifica con `--repeat-each=10`).

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### P6. Pagine legali (Privacy, Cookie, Termini)  —  priorità BASSA  ·  complessità bassa

**Da fare prima:** Nessun prerequisito.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Pagine legali (Privacy, Cookie, Termini)» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Tre pagine testuali prerenderizzate nelle 7 lingue. La pagina cookie contiene il collegamento al pannello consensi.
- misurato su `/privacy-policy`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 8 controlli sotto 44 px a 320 px touch, 531 nodi DOM, caricamento a rete ferma 1081 ms
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/legal/privacy-policy/privacy-policy.component.html` (22 righe)
- `frontend/src/app/features/legal/privacy-policy/privacy-policy.component.scss` (33 righe)
- `frontend/src/app/features/legal/privacy-policy/privacy-policy.component.ts` (48 righe)
- `frontend/src/app/features/legal/cookie-policy/cookie-policy.component.html` (44 righe)
- `frontend/src/app/features/legal/cookie-policy/cookie-policy.component.scss` (53 righe)
- `frontend/src/app/features/legal/cookie-policy/cookie-policy.component.ts` (51 righe)
- `frontend/src/app/features/legal/terms/terms.component.html` (22 righe)
- `frontend/src/app/features/legal/terms/terms.component.spec.ts` (43 righe)
- `frontend/src/app/features/legal/terms/terms.component.ts` (48 righe)
DIPENDENZE
- ConsentService (pannello consensi)
- Il testo legale è nei file lingua (`privacy`, `cookie`, `terms`)

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Contenuti] impatto alto · sforzo basso — Cookie e privacy non hanno test dedicati: un cambio di consenso o un testo mancante in una lingua non verrebbe notato dai test dei componenti.
   evidenza: elenco «senza test»: privacy-policy, cookie-policy
2. [Accessibilità] impatto basso · sforzo basso — Struttura con molte H2 (13 in privacy e termini): da verificare ordine dei titoli e collegamenti interni.
   evidenza: misurato su `/privacy-policy`: nessun errore JS, nessuno scroll orizzontale (320 e 1280 px), 1 H1, 8 controlli sotto 44 px a 320 px touch, 531 nodi DOM, caricamento a rete ferma 1081 ms

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Aggiungere test che verifichino per ogni lingua la presenza di tutte le sezioni e il pulsante che apre il pannello consensi.
2. Aggiungere un indice dei paragrafi con collegamenti interni se la pagina ha più di 8 sezioni (nessun testo legale cambia).

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- il TESTO legale (non va riscritto: se vedi errori, segnalali);
- il funzionamento del consenso.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Test verdi per le 7 lingue sulle 3 pagine.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.

DOMANDE APERTE (chiedimele prima di iniziare)
- Chi approva eventuali correzioni al testo legale?
```

### G3. Newsletter (iscrizione, conferma, disiscrizione)  —  priorità MEDIA  ·  complessità bassa

**Da fare prima:** Dopo T6.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Newsletter (iscrizione, conferma, disiscrizione)» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Le due pagine sono aperte dai link nelle email: sono rotte escluse da prerender e non hanno voce di menu.
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/newsletter/newsletter-confirm/newsletter-confirm.component.html` (22 righe)
- `frontend/src/app/features/newsletter/newsletter-confirm/newsletter-confirm.component.scss` (41 righe)
- `frontend/src/app/features/newsletter/newsletter-confirm/newsletter-confirm.component.ts` (45 righe)
- `frontend/src/app/features/newsletter/newsletter-unsubscribe/newsletter-unsubscribe.component.html` (22 righe)
- `frontend/src/app/features/newsletter/newsletter-unsubscribe/newsletter-unsubscribe.component.scss` (41 righe)
- `frontend/src/app/features/newsletter/newsletter-unsubscribe/newsletter-unsubscribe.component.ts` (45 righe)
- `frontend/src/app/shared/components/newsletter-signup/newsletter-signup.component.html` (43 righe)
- `frontend/src/app/shared/components/newsletter-signup/newsletter-signup.component.scss` (78 righe)
- `frontend/src/app/shared/components/newsletter-signup/newsletter-signup.component.ts` (58 righe)
DIPENDENZE
- NewsletterService → API
- Template email del backend (link con token)
- Dashboard → Newsletter (S6)

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice] impatto medio · sforzo basso — Nessun test dedicato per conferma, disiscrizione e iscrizione; sottoscrizioni senza cancellazione.
   evidenza: `features/newsletter/newsletter-confirm/newsletter-confirm.component.ts`: subscribe senza takeUntilDestroyed/unsubscribe, riga 40
   evidenza: `features/newsletter/newsletter-confirm/newsletter-confirm.component.ts`: nessun file `.spec.ts` dedicato
   evidenza: `shared/components/newsletter-signup/newsletter-signup.component.ts`: subscribe senza takeUntilDestroyed/unsubscribe, riga 43
   evidenza: `shared/components/newsletter-signup/newsletter-signup.component.ts`: nessun file `.spec.ts` dedicato
2. [Contenuti/UX] impatto alto · sforzo basso — Errore del server grezzo nel riquadro d'iscrizione (T6): è un punto di conversione.
   evidenza: `newsletter-signup.component.ts:52`
3. [UX] impatto alto · sforzo medio — Da verificare (non provato): token scaduto o già usato, doppia conferma, disiscrizione senza accesso, messaggio chiaro in ogni lingua.
   evidenza: pagine di conferma e disiscrizione

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Test dei casi: token valido, scaduto, già usato, errore di rete.
2. Messaggi tradotti e con `role="status"`; link per tornare alla home.
3. Tradurre l'errore dell'iscrizione (T6).

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- il formato dei token e le email.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Test per i 4 casi sulle due pagine.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### A1. Dashboard — Panoramica  —  priorità ALTA  ·  complessità alta

**Da fare prima:** Dopo T3 (stato) e T6.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Dashboard — Panoramica» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Sezione dell'area amministrativa (richiede login admin: `authGuard`). Non è stata provata a runtime in questo audit (serve un accesso); le misure sono statiche sul codice.
- Pagina con 11 pannelli (`panels/`: acquisizione, uso AI, feature flag, attribuzione lead, lead, 404, articoli programmati, sicurezza, errori del server, stato del server, salute traduzioni) organizzati in 8 sezioni (`sections/`) e 5 blocchi caricati con `@defer (on viewport; prefetch on idle)` (`dashboard.component.html:270,302,329,352,375`). Componente da 880 righe, stile 25 kB, stato a campi (7 `markForCheck`).
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/dashboard/dashboard.component.html` (629 righe)
- `frontend/src/app/features/admin/dashboard/dashboard.component.scss` (1126 righe)
- `frontend/src/app/features/admin/dashboard/dashboard.component.spec.ts` (242 righe)
- `frontend/src/app/features/admin/dashboard/dashboard.component.ts` (879 righe)
- `frontend/src/app/features/admin/dashboard/panels/*` (pannelli)
- `frontend/src/app/features/admin/dashboard/sections/*`
DIPENDENZE
- AdminDashboardService (API metriche)
- AdminNotificationsService (socket.io lazy, `admin-notifications.service.ts:34`)
- Pannello feature flags: modifica i flag che governano chatbot, AI, form contatti, newsletter, registrazione

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice] impatto alto · sforzo alto — Componente da 880 righe con stato a campi e 6 sottoscrizioni; 2 `<button>` senza `type`.
   evidenza: `features/admin/dashboard/dashboard.component.html`: 2 `<button>` senza `type` (righe 467, 521)
   evidenza: `features/admin/dashboard/dashboard.component.ts`: 7 chiamate markForCheck/detectChanges e solo 0 signal (stato a campi in un'app zoneless, `app.config.ts:50`)
   evidenza: sottoscrizioni alle righe 405, 419, 624, 651, 676, 710
2. [UX] impatto medio · sforzo medio — Da verificare (non provato): un pannello che va in errore non deve bloccare gli altri; stato di caricamento per pannello; frequenza di aggiornamento.
   evidenza: `dashboard.component.ts:390-428` (`refresh`)
3. [Accessibilità] impatto medio · sforzo medio — Grafici (`donut-chart`) e numeri: da verificare alternativa testuale e contrasto; il componente `donut-chart` non ha test.
   evidenza: elenco «senza test»: donut-chart
4. [Contenuti] impatto basso · sforzo basso — Spiegazioni degli errori del server solo in italiano (scelta voluta per l'admin).
   evidenza: `panels/explain-server-error.ts`

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Dividere in sezioni autonome (ognuna con il proprio stato e il proprio errore) mantenendo l'aspetto e i 3 file di test; convertire a signal sezione per sezione.
2. Verificare che l'errore di un pannello non fermi gli altri (test con un pannello che fallisce).
3. Alternativa testuale ai grafici e test del donut.
4. `type` ai pulsanti.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- l'autenticazione e i permessi (`core/guards/*`, `AuthService`)
- i flag e le loro regole;
- il formato dei dati delle metriche.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Con un pannello in errore gli altri si mostrano (test).
10. (specifico di questa sezione) Test della dashboard invariati e verdi.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### A2. Dashboard — Live chat (elenco e conversazione)  —  priorità ALTA  ·  complessità media

**Da fare prima:** Dopo G1 (il chatbot è l'altro lato del canale).

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Dashboard — Live chat (elenco e conversazione)» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Sezione dell'area amministrativa (richiede login admin: `authGuard`). Non è stata provata a runtime in questo audit (serve un accesso); le misure sono statiche sul codice.
- L'admin risponde ai visitatori che chiedono una persona; socket.io `/live-chat` iniettato con il token `SOCKET_IO` (`live-handoff.service.ts:30`).
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/live-chat/live-chat.component.html` (73 righe)
- `frontend/src/app/features/admin/live-chat/live-chat.component.scss` (228 righe)
- `frontend/src/app/features/admin/live-chat/live-chat.component.spec.ts` (230 righe)
- `frontend/src/app/features/admin/live-chat/live-chat.component.ts` (210 righe)
- `frontend/src/app/features/admin/live-chat-list/live-chat-list.component.html` (64 righe)
- `frontend/src/app/features/admin/live-chat-list/live-chat-list.component.scss` (165 righe)
- `frontend/src/app/features/admin/live-chat-list/live-chat-list.component.spec.ts` (105 righe)
- `frontend/src/app/features/admin/live-chat-list/live-chat-list.component.ts` (80 righe)
DIPENDENZE
- Socket: eventi del backend `live-chat`
- AdminAttentionService (badge di attenzione nella sidebar)
- Chatbot (G1)

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice] impatto alto · sforzo medio — Stato a campi con 12 `markForCheck`; 2 sottoscrizioni senza cancellazione (una è probabilmente al socket); 1 solo test.
   evidenza: `features/admin/live-chat/live-chat.component.ts`: subscribe senza takeUntilDestroyed/unsubscribe, righe 96, 127
   evidenza: `features/admin/live-chat/live-chat.component.ts`: 12 chiamate markForCheck/detectChanges e solo 0 signal (stato a campi in un'app zoneless, `app.config.ts:50`)
2. [UX] impatto alto · sforzo medio — Da verificare (non provato): perdita di connessione e riconnessione, messaggio inviato mentre si è offline, chiusura conversazione (commento a `live-chat.component.html:24-26`: «solo Gent può chiudere»).
   evidenza: `live-chat.component.html:24-26`
3. [Accessibilità] impatto medio · sforzo basso — I nuovi messaggi devono essere annunciati (`aria-live`) e il campo di invio deve restare a fuoco.
   evidenza: non provato

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Chiudere la sottoscrizione al socket alla distruzione e testarlo con un socket finto.
2. Stato di connessione visibile e messaggi in coda con avviso.
3. Convertire a signal.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- il protocollo socket.io e gli eventi;
- l'autenticazione e i permessi (`core/guards/*`, `AuthService`)

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Test di disconnessione/riconnessione con socket finto.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### A6. Dashboard — Contenuti: Progetti, Esperienze, Chi sono (form di gestione)  —  priorità ALTA  ·  complessità media

**Da fare prima:** Dopo T3 e T5.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Dashboard — Contenuti: Progetti, Esperienze, Chi sono (form di gestione)» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Sezione dell'area amministrativa (richiede login admin: `authGuard`). Non è stata provata a runtime in questo audit (serve un accesso); le misure sono statiche sul codice.
- Tre form di amministrazione che alimentano Home, Progetti ed Esperienza del sito pubblico. Usano `canDeactivate: unsavedChangesGuard` per non perdere modifiche.
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/projects-manage/projects-manage.component.html` (152 righe)
- `frontend/src/app/features/admin/projects-manage/projects-manage.component.scss` (17 righe)
- `frontend/src/app/features/admin/projects-manage/projects-manage.component.ts` (254 righe)
- `frontend/src/app/features/admin/experiences-manage/experiences-manage.component.html` (115 righe)
- `frontend/src/app/features/admin/experiences-manage/experiences-manage.component.scss` (14 righe)
- `frontend/src/app/features/admin/experiences-manage/experiences-manage.component.ts` (206 righe)
- `frontend/src/app/features/admin/about-manage/about-manage.component.html` (86 righe)
- `frontend/src/app/features/admin/about-manage/about-manage.component.scss` (5 righe)
- `frontend/src/app/features/admin/about-manage/about-manage.component.ts` (134 righe)
DIPENDENZE
- Servizi di contenuto (stessi usati dalle pagine pubbliche P1, P2)
- app-translations-editor (testi nelle 7 lingue)
- unsavedChangesGuard

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice] impatto alto · sforzo basso — `<button>` senza `type` DENTRO i `<form>`: diventano pulsanti di invio e possono salvare per errore.
   evidenza: `projects-manage.component.html` (2 dentro il form), `experiences-manage.component.html` (1), `about-manage.component.html` (1)
2. [Codice] impatto alto · sforzo medio — Nessun test dedicato per nessuno dei tre componenti.
   evidenza: `features/admin/projects-manage/projects-manage.component.ts`: nessun file `.spec.ts` dedicato
   evidenza: `features/admin/experiences-manage/experiences-manage.component.ts`: nessun file `.spec.ts` dedicato
   evidenza: `features/admin/about-manage/about-manage.component.ts`: nessun file `.spec.ts` dedicato
3. [Codice] impatto medio · sforzo medio — Stato a campi con markForCheck (7 e 6) in app zoneless; 2–4 sottoscrizioni senza cancellazione.
   evidenza: vedi sopra
4. [UX] impatto medio · sforzo medio — Da verificare: avviso di modifiche non salvate, validazione dei campi con messaggi, anteprima di ciò che si pubblica.
   evidenza: `admin.routes.ts` (`unsavedChangesGuard`)

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. `type="button"`/`type="submit"` corretti nei form, partendo dai 4 pulsanti dentro `<form>`; test che verifichi che «Aggiungi riga» non invia il form.
2. Scrivere i test dei tre componenti (caricamento, salvataggio, errore, validazione, uscita con modifiche).
3. Convertire a signal, un componente per commit.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- l'autenticazione e i permessi (`core/guards/*`, `AuthService`)
- il formato dei dati inviati all'API;
- i contenuti già salvati.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Un clic su un pulsante non-invio dentro un form non salva (test).

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### A3. Dashboard — Contatti (posta in arrivo)  —  priorità MEDIA  ·  complessità bassa

**Da fare prima:** Dopo A1.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Dashboard — Contatti (posta in arrivo)» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Sezione dell'area amministrativa (richiede login admin: `authGuard`). Non è stata provata a runtime in questo audit (serve un accesso); le misure sono statiche sul codice.
- Elenco dei messaggi inviati dal modulo Contatti (P5).
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/contacts-inbox/contacts-inbox.component.html` (144 righe)
- `frontend/src/app/features/admin/contacts-inbox/contacts-inbox.component.scss` (80 righe)
- `frontend/src/app/features/admin/contacts-inbox/contacts-inbox.component.spec.ts` (122 righe)
- `frontend/src/app/features/admin/contacts-inbox/contacts-inbox.component.ts` (261 righe)
DIPENDENZE
- AdminDashboardService
- ContactService (P5, lato pubblico)

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [UX] impatto medio · sforzo medio — Da verificare (non provato): segnare come letto/archiviare, filtro per stato, ricerca, risposta via email.
   evidenza: `contacts-inbox.component.ts` (261 righe)
2. [Codice] impatto basso · sforzo basso — Controlla tipi e sottoscrizioni.

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Elencare cosa manca (filtri, stato) e proporre solo ciò che serve davvero.
2. Test dei casi base (vuoto, errore, segna come letto).

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- l'autenticazione e i permessi (`core/guards/*`, `AuthService`)
- il formato dei messaggi.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Test dei 3 casi.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### A4. Dashboard — Utenti  —  priorità MEDIA  ·  complessità bassa

**Da fare prima:** Dopo A1.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Dashboard — Utenti» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Sezione dell'area amministrativa (richiede login admin: `authGuard`). Non è stata provata a runtime in questo audit (serve un accesso); le misure sono statiche sul codice.
- Gestione degli utenti registrati (ruoli, abilitazione).
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/users-manage/users-manage.component.html` (163 righe)
- `frontend/src/app/features/admin/users-manage/users-manage.component.scss` (108 righe)
- `frontend/src/app/features/admin/users-manage/users-manage.component.spec.ts` (141 righe)
- `frontend/src/app/features/admin/users-manage/users-manage.component.ts` (285 righe)
DIPENDENZE
- UsersAdminService
- AuthService (ruolo corrente: un admin non deve poter togliersi i privilegi per errore)

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Contenuti/UX] impatto medio · sforzo basso — Errore del server grezzo (T6).
   evidenza: `users-manage.component.ts:264`
2. [UX] impatto alto · sforzo basso — Da verificare: azioni distruttive (elimina, cambia ruolo) con conferma e protezione dell'ultimo admin.
   evidenza: `users-manage.component.ts`

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Conferma sulle azioni distruttive e blocco dell'auto-declassamento (test).
2. Errori tradotti (T6).

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- l'autenticazione e i permessi (`core/guards/*`, `AuthService`)
- i ruoli e i permessi lato server.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Test: un admin non può rimuovere i propri privilegi.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### A5. Dashboard — Assistente AI  —  priorità MEDIA  ·  complessità media

**Da fare prima:** Dopo T3.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Dashboard — Assistente AI» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Sezione dell'area amministrativa (richiede login admin: `authGuard`). Non è stata provata a runtime in questo audit (serve un accesso); le misure sono statiche sul codice.
- Chat privata con l'assistente (620 righe) con le stesse API del chatbot pubblico.
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/ai-assistant/ai-assistant.component.spec.ts` (36 righe)
- `frontend/src/app/features/admin/ai-assistant/ai-assistant.component.ts` (620 righe)
DIPENDENZE
- ChatbotService (condiviso con G1)
- AuthService

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Contenuti] impatto basso · sforzo basso — Testi di introduzione e segnaposto scritti a mano in italiano nel template (`ai-assistant.component.ts:30,101,116`): non passano dalla traduzione.
   evidenza: `ai-assistant.component.ts:30,101,116`
2. [Codice] impatto medio · sforzo medio — Stato a campi con 4 `markForCheck`; 620 righe.
   evidenza: `features/admin/ai-assistant/ai-assistant.component.ts`: 4 chiamate markForCheck/detectChanges e solo 1 signal (stato a campi in un'app zoneless, `app.config.ts:50`)
3. [UX] impatto medio · sforzo basso — Annuncio dei nuovi messaggi e focus nel campo (come in G1).
   evidenza: non provato

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Passare i testi dal pipe `translate` (7 lingue).
2. Convertire a signal e testare.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- l'autenticazione e i permessi (`core/guards/*`, `AuthService`)
- le API del chatbot.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Nessun testo fisso nel template.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### A7. Dashboard — Blog (gestione articoli)  —  priorità ALTA  ·  complessità alta

**Da fare prima:** Dopo P3 (Blog pubblico) e T3.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Dashboard — Blog (gestione articoli)» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Sezione dell'area amministrativa (richiede login admin: `authGuard`). Non è stata provata a runtime in questo audit (serve un accesso); le misure sono statiche sul codice.
- Il file più grande del progetto dopo la Ricerca PDF: 956 righe, senza test. Crea e modifica gli articoli (7 lingue), genera bozze da PDF con l'AI e mostra l'anteprima con il componente pubblico.
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/blog-manage/blog-manage.component.html` (401 righe)
- `frontend/src/app/features/admin/blog-manage/blog-manage.component.scss` (575 righe)
- `frontend/src/app/features/admin/blog-manage/blog-manage.component.ts` (955 righe)
- `frontend/src/app/features/admin/blog-manage/components/blog-pdf-upload/*`
DIPENDENZE
- BlogService → API; l'articolo pubblicato è mostrato da P3 (`normalizeArticleHtml`)
- AI per la bozza da PDF (flag `aiEnabled`)
- Anteprima = `BlogDetailComponent` (`admin.routes.ts: blog/preview/:id`)

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice] impatto alto · sforzo alto — 956 righe, nessun test dedicato, stato a campi con 15 `markForCheck/detectChanges`, 6 sottoscrizioni, `valueChanges` (righe 415 e 428).
   evidenza: `features/admin/blog-manage/blog-manage.component.ts`: 15 chiamate markForCheck/detectChanges e solo 0 signal (stato a campi in un'app zoneless, `app.config.ts:50`)
   evidenza: sottoscrizioni: 281, 311, 424, 431, 458, 523
2. [Codice] impatto alto · sforzo basso — `<button>` senza `type` dentro il form dell'articolo (riga 7 del template e altre).
   evidenza: `blog-manage.component.html` (5 senza `type`, di cui 1 dentro `<form>`)
3. [Contenuti/UX] impatto medio · sforzo basso — Errori del server grezzi (T6) e testi in inglese nel caricamento PDF.
   evidenza: `blog-manage.component.ts:650,781,818`; `blog-pdf-upload.component.html:5-10` («Upload PDF and generate a draft»…)
4. [Contenuti] impatto alto · sforzo medio — Il testo dell'articolo è HTML libero: nessuna anteprima della struttura (H1/H2) né avviso su più H1 o immagini senza `alt`, che oggi vengono corretti solo in lettura.
   evidenza: `blog-detail/article-html.ts`

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Scrivere i test (caricamento, salvataggio, bozza da PDF, errore, lingue) PRIMA di cambiare la struttura.
2. Aggiungere un controllo in fase di scrittura: avvisare se il testo ha più di un H1 o immagini senza `alt`.
3. Dividere in componenti (dati, lingue, bozza da PDF) e convertire a signal, a passi piccoli.
4. `type` ai pulsanti e tradurre i testi del caricamento PDF.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- l'autenticazione e i permessi (`core/guards/*`, `AuthService`)
- il formato degli articoli e gli slug esistenti (301 in produzione);
- il backend AI.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) I test nuovi coprono i flussi principali prima del refactor e restano verdi dopo.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### A8. Dashboard — Testimonianze (moderazione)  —  priorità MEDIA  ·  complessità bassa

**Da fare prima:** Dopo P4.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Dashboard — Testimonianze (moderazione)» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Sezione dell'area amministrativa (richiede login admin: `authGuard`). Non è stata provata a runtime in questo audit (serve un accesso); le misure sono statiche sul codice.
- Approva, rifiuta o mette in evidenza le testimonianze mostrate in P4 e nella home.
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/testimonials-manage/testimonials-manage.component.html` (151 righe)
- `frontend/src/app/features/admin/testimonials-manage/testimonials-manage.component.scss` (154 righe)
- `frontend/src/app/features/admin/testimonials-manage/testimonials-manage.component.ts` (172 righe)
DIPENDENZE
- TestimonialsAdminService
- P4 (Testimonianze pubbliche) e P1 (home)

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice] impatto medio · sforzo basso — 11 `<button>` senza `type`; 3 sottoscrizioni senza cancellazione; nessun test.
   evidenza: `features/admin/testimonials-manage/testimonials-manage.component.html`: 12 `<button>` senza `type` (righe 12, 79, 82, 96, 102, 108, 114, 120 … (+4))
   evidenza: `features/admin/testimonials-manage/testimonials-manage.component.ts`: subscribe senza takeUntilDestroyed/unsubscribe, righe 66, 125, 160
2. [UX] impatto medio · sforzo basso — Da verificare: conferma prima di rifiutare/eliminare e anteprima di come appare sul sito.
   evidenza: `testimonials-manage.component.ts`

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Test di approva/rifiuta/evidenzia/elimina.
2. `type` ai pulsanti; conferma sulle azioni distruttive.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- l'autenticazione e i permessi (`core/guards/*`, `AuthService`)
- la regola «noindex se vuota» di P4.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Test dei 4 casi.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### A9. Dashboard — Newsletter (iscritti e campagne)  —  priorità MEDIA  ·  complessità media

**Da fare prima:** Dopo G3.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Dashboard — Newsletter (iscritti e campagne)» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Sezione dell'area amministrativa (richiede login admin: `authGuard`). Non è stata provata a runtime in questo audit (serve un accesso); le misure sono statiche sul codice.
- Elenco iscritti e invio di campagne; l'invio è un'azione irreversibile verso persone reali.
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/newsletter-manage/newsletter-manage.component.html` (72 righe)
- `frontend/src/app/features/admin/newsletter-manage/newsletter-manage.component.scss` (84 righe)
- `frontend/src/app/features/admin/newsletter-manage/newsletter-manage.component.ts` (126 righe)
- `frontend/src/app/features/admin/newsletter-manage/campaigns/*`
DIPENDENZE
- NewsletterAdminService → API email
- G3 (iscrizione/disiscrizione pubblica)

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [UX] impatto alto · sforzo medio — Invio campagne: da verificare anteprima, invio di prova a se stessi, conferma con numero di destinatari, protezione dal doppio invio.
   evidenza: `campaigns/newsletter-campaigns.component.ts:152`
2. [Codice] impatto medio · sforzo basso — Nessun test dedicato; 4 `<button>` senza `type`; errore del server grezzo (T6).
   evidenza: `features/admin/newsletter-manage/newsletter-manage.component.html`: 4 `<button>` senza `type` (righe 7, 54, 63, 67)
   evidenza: `features/admin/newsletter-manage/newsletter-manage.component.ts`: nessun file `.spec.ts` dedicato

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Test dell'invio (conferma, doppio invio, errore).
2. Invio di prova e riepilogo prima dell'invio vero.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- l'autenticazione e i permessi (`core/guards/*`, `AuthService`)
- le regole di invio e il provider email.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Il doppio clic su «Invia» non invia due volte (test).

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### A10. Dashboard — Note  —  priorità BASSA  ·  complessità bassa

**Da fare prima:** Nessun prerequisito.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Dashboard — Note» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Sezione dell'area amministrativa (richiede login admin: `authGuard`). Non è stata provata a runtime in questo audit (serve un accesso); le misure sono statiche sul codice.
- Note private dell'amministratore.
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/notes-manage/notes-manage.component.html` (95 righe)
- `frontend/src/app/features/admin/notes-manage/notes-manage.component.scss` (115 righe)
- `frontend/src/app/features/admin/notes-manage/notes-manage.component.spec.ts` (40 righe)
- `frontend/src/app/features/admin/notes-manage/notes-manage.component.ts` (120 righe)
DIPENDENZE
- NotesService

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Codice] impatto basso · sforzo basso — 6 `<button>` senza `type`; 2 sottoscrizioni senza cancellazione.
   evidenza: `features/admin/notes-manage/notes-manage.component.html`: 7 `<button>` senza `type` (righe 12, 59, 65, 71, 76, 86, 90)
   evidenza: `features/admin/notes-manage/notes-manage.component.ts`: subscribe senza takeUntilDestroyed/unsubscribe, righe 65, 106

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. `type` ai pulsanti; test di creazione/modifica/eliminazione.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- l'autenticazione e i permessi (`core/guards/*`, `AuthService`)

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Test dei 3 casi.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.
```

### A11. Accesso: login, registrazione, codice OTP  —  priorità ALTA  ·  complessità media

**Da fare prima:** Dopo T1 e T6. Toccare con la massima cautela: è l'ingresso a tutta l'area protetta e a «I miei file» e agli strumenti AI.

```text
Agisci come senior front-end engineer (Angular) e UX reviewer. Lavora SOLO sulla sezione «Accesso: login, registrazione, codice OTP» del mio sito (repo gents88/site-sallaku).

CONTESTO
- Tre pagine e una finestra di accesso (`@defer (when authModal.loginOpen())`, `app.component.ts:54`). Il login ha uno degli stili più grandi dell'app (26 kB) e 4 sottoscrizioni.
Stack (verificato da `frontend/package.json` e `app.config.ts`): Angular 21.2 standalone, **zoneless** (`provideZonelessChangeDetection()`, `app.config.ts:50`), tutti i componenti `OnPush`, SSR + prerender (`@angular/ssr`), ngx-translate 17 (7 lingue: it, en, es, fr, de, pt, sq), Angular Material/CDK 21, pdfjs-dist 6, pdf-lib 1.17 (import dinamici), vitest 4 (test unitari), Playwright (e2e + axe), backend NestJS in `backend/` (Jest). Le librerie pesanti (pdf-lib, heic2any, pdfjs, driver.js, prismjs, socket.io) sono già caricate in modo lazy: non cambiare questo.

FILE COINVOLTI
- `frontend/src/app/features/admin/auth/login/login.component.html` (338 righe)
- `frontend/src/app/features/admin/auth/login/login.component.scss` (954 righe)
- `frontend/src/app/features/admin/auth/login/login.component.spec.ts` (469 righe)
- `frontend/src/app/features/admin/auth/login/login.component.ts` (536 righe)
- `frontend/src/app/features/admin/auth/otp-login/otp-login.component.html` (161 righe)
- `frontend/src/app/features/admin/auth/otp-login/otp-login.component.scss` (269 righe)
- `frontend/src/app/features/admin/auth/otp-login/otp-login.component.spec.ts` (70 righe)
- `frontend/src/app/features/admin/auth/otp-login/otp-login.component.ts` (294 righe)
- `frontend/src/app/features/admin/auth/register/register.component.ts` (161 righe)
DIPENDENZE
- AuthService (token, ruolo, sessione)
- SessionTimeoutModal e InactivityService
- Strumenti AI e «I miei file» aprono questa finestra quando serve l'accesso

PROBLEMI TROVATI NELL'AUDIT (in ordine di priorità; impatto/sforzo)
1. [Contenuti/UX] impatto alto · sforzo medio — Errori del server mostrati grezzi in login/OTP/registrazione (T6): sono il punto in cui un utente si blocca.
   evidenza: `otp-login.component.ts:172,211,244`; `register.component.ts:155`
2. [Codice] impatto medio · sforzo basso — Un `setInterval` senza `clearInterval` corrispondente nel login (2 creati, 1 pulito); registrazione senza test.
   evidenza: `features/admin/auth/register/register.component.ts`: nessun file `.spec.ts` dedicato
   evidenza: `login.component.ts` (2 `setInterval`, 1 `clearInterval`)
3. [UX] impatto alto · sforzo medio — Da verificare (non provato): codice OTP errato/scaduto, reinvio con conto alla rovescia, blocco dopo troppi tentativi, tastiera mobile giusta (`inputmode="numeric"`, `autocomplete="one-time-code"`).
   evidenza: `otp-login.component.ts` (8 `markForCheck`)
4. [Accessibilità] impatto medio · sforzo basso — Errori di campo collegati con `aria-describedby`, focus sul primo campo non valido (la direttiva `focus-first-invalid` esiste: verificare che sia usata).
   evidenza: `shared/directives/focus-first-invalid.directive.ts`

MIGLIORAMENTI RICHIESTI (concreti e verificabili)
1. Tradurre gli errori (T6) senza perdere le informazioni utili (es. tentativi rimasti).
2. Pulire l'intervallo del conto alla rovescia alla distruzione (test con timer finti).
3. Test dei flussi OTP e registrazione; `autocomplete`/`inputmode` corretti.
4. Verificare tastiera, focus e `aria-describedby` con axe.

COSA NON TOCCARE
- le altre sezioni del sito e i loro componenti;
- i componenti condivisi (`shared/components/*`, `shared/directives/*`, `shared/pipes/*`) e i servizi in `core/services/*`, SALVO i file elencati sopra in «FILE COINVOLTI» (sono lo scopo di questo prompt): se per questa sezione serve un cambiamento in un altro file condiviso, fermati e proponilo come richiesta separata;
- l'API e il backend (`backend/`): nessun cambio di endpoint o di formato delle risposte;
- `core/navigation/nav-registry.json`, le rotte in `app.routes.ts` e gli URL esistenti (sono indicizzati: nessun URL deve cambiare né sparire);
- `package.json`, le versioni, la configurazione di build.
- i token, la durata della sessione e le regole di sicurezza;
- il protocollo di login con il backend.

Regole di progetto da rispettare sempre:
- Non aggiungere dipendenze e non cambiare lo stack. Niente `package.json` modificato.
- Ogni testo nuovo va in TUTTI e 7 i file `frontend/public/i18n/{it,en,es,fr,de,pt,sq}.json` (oggi le chiavi sono 2994 in ognuno, senza differenze: mantieni la parità). Non rinominare né togliere chiavi esistenti.
- Niente tag, parole chiave o testo nascosto per la SEO nell'interfaccia; i dati strutturati e `llms.txt` restano dove sono.
- Zoneless: in un componente nuovo o toccato usa signal/computed; se resta uno stato a campi, ogni modifica asincrona deve chiamare `markForCheck()`.
- I commit hanno come autore solo Gent Sallaku, senza righe `Co-Authored-By` né altri trailer.
- Non pubblicare su develop/main/UAT/collaudo: lo faccio io quando scrivo «porta su tutti i branch».

Criteri di accettazione (tutti da eseguire davvero e riportare con l'esito reale):
1. `cd frontend && npx tsc --noEmit -p tsconfig.app.json` senza errori.
2. `cd frontend && npx ng build --configuration production` termina senza nuovi avvisi (nota: il budget `anyComponentStyle` è 35 kB, `angular.json:106`).
3. `cd frontend && npx ng test --watch=false` verde. Situazione di partenza misurata: 182 file di test, 1578 test passati. Aggiungi test per ogni comportamento nuovo e per i casi limite; nessun test esistente va saltato o indebolito.
4. `cd frontend && npx playwright test` verde (136 test al momento: accessibilità axe in chiaro e scuro, giro su 17 pagine a 4 larghezze, navigazione, tastiera).
5. `node scripts/check-dist.js frontend/dist/portfolio-frontend/browser` dopo la build: «nessun problema».
6. Nessuna regressione nelle altre sezioni: oltre ai test, riapri a mano nel browser (390 px e desktop) almeno la home, `/lab` e una pagina di un altro strumento, e riporta cosa hai visto.
7. Lint: NON è un criterio verificabile oggi, perché nel frontend non esiste un target `lint` in `angular.json` e il backend ha lo script ma non ha un file di configurazione ESLint. Non installare nulla: dì che non l'hai potuto eseguire.
8. Se tocchi l'interfaccia: screenshot a 390 px, 320 px e desktop PRIMA di dirmi che è pronto.
9. (specifico di questa sezione) Nessuna regressione nel login: test esistenti verdi e prova manuale di accesso con un account di prova.

Metodo di lavoro (obbligatorio):
1. Prima di scrivere codice leggi i file elencati e verifica ogni problema: i numeri di riga possono essersi spostati. Se un problema non esiste più o non è riproducibile, dillo.
2. Proponi un PIANO numerato (cosa cambi, file toccati, sforzo e rischio di ogni passo) e FERMATI: aspetta la mia conferma esplicita.
3. Dopo la conferma applica modifiche piccole, un commit per passo, con messaggio chiaro in italiano. Dopo ogni passo esegui i controlli dei criteri che lo riguardano.
4. Alla fine scrivi un riepilogo onesto: cosa hai fatto, cosa hai provato davvero e come, cosa NON hai potuto verificare (fonti esterne, telefono reale, produzione, Safari), cosa resta da fare. Non dire che un test è passato se non l'hai eseguito.
5. Se qualcosa non è chiaro o richiede una scelta di prodotto (URL, testi, comportamento), chiedimelo invece di inventare.

DOMANDE APERTE (chiedimele prima di iniziare)
- Hai un account di prova per verificare il login a mano senza toccare dati veri?
```

