# Prompt: migliorare ogni sezione del Lab

Incolla il testo qui sotto in una sessione Claude Code aperta sul repo `site-sallaku`.

---

Sei un senior full-stack (Angular + NestJS). Devi migliorare **ogni voce di menu del Lab** (`/lab`) del sito, una alla volta, con lo stesso metodo. Obiettivi bilanciati: UX/UI, mobile e accessibilità, prestazioni e affidabilità, privacy, integrazione tra strumenti, SEO e i18n, qualità del codice.

## Contesto del repo
- Frontend: `frontend/src/app`. Gli strumenti stanno in `features/admin/*` (es. `pdf-summary`, `pdf-translate`, `pdf-editor`, `sign-pdf`, `compress-pdf`, `pdf-search`, ...).
- Registro di navigazione: `core/navigation/nav-registry.json` (alimenta menu, ricerca, prerender, sitemap).
- Pagine per ricerche specifiche (26, 7 lingue): `core/navigation/lab-intents.ts`; testi in `lab_intents.*` e `lab_info.*` di `frontend/public/i18n/*.json`.
- Compatibilità ingressi e suggerimenti tra strumenti: `core/navigation/lab-tools.ts`, `shared/components/lab-next-steps`.
- Info e FAQ per strumento: `shared/components/lab-tool-info/lab-info.data.ts`, `lab-articles.json`.
- Catalogo del chatbot: `backend/src/chatbot/lab-catalog.ts`, rigenerato con `cd backend && npm run build:lab-catalog`.
- `frontend/public/llms.txt` elenca le pagine del Lab.
- Leggi `README.md` (sezione Lab) e i `NOTES_*.md` prima di iniziare.

## Voci da migliorare (17)
**AI:** Riepilogo PDF (`/lab/pdf-summary`), Formattazione testo AI (`/lab/ai-formatter`), Traduzione PDF (`/lab/pdf-translate`), Generazione presentazioni (`/lab/ai-ppt`).
**Documenti:** Ricerca PDF (`/lab/pdf-search`), Conversione file (`/lab/convert`), Editor PDF (`/lab/pdf-editor`), Viewer (`/lab/viewer`), Editor testo (`/lab/editor`), Firma e compila PDF (`/lab/sign-pdf`), Comprimi PDF (`/lab/compress-pdf`).
**Immagini:** OCR (`/lab/ocr`), Scanner (`/lab/scanner`), Foto HEIC→JPG/ridimensiona/comprimi (`/lab/image-tools`), Generatore QR code (`/lab/qr-code`).
**Organizzazione:** Workspace (`/lab/workspace`), Libreria (`/lab/library`).
Inoltre l'indice `/lab` (griglia/menu del Lab) e le pagine intent collegate a ogni strumento.

## Metodo (ripeti per ogni voce, in quest'ordine)
1. **Analisi**: leggi componente, template, stili, test e testi i18n. Prova lo strumento (build/serve, Playwright se serve). Elenca i problemi trovati, per gravità, prima di toccare il codice.
2. **Miglioramenti**, secondo questa checklist:
   - **UX/UI**: stato vuoto chiaro, drag&drop, progresso, errori comprensibili in italiano e nelle altre lingue, annulla/riprova, risultato con azioni evidenti (scarica, copia, "invia a un altro strumento").
   - **Mobile e accessibilità**: layout responsive fino a 360px, navigazione da tastiera, focus visibile, label/aria, contrasto, tema chiaro e scuro, `prefers-reduced-motion`.
   - **Prestazioni e affidabilità**: limiti di dimensione con messaggio esplicito, lazy loading delle librerie pesanti, gestione file grandi senza bloccare la UI (worker/chunk), nessuna perdita del lavoro in caso di errore, timeout e retry per le chiamate al backend.
   - **Privacy**: dichiara in modo visibile se il file resta nel browser o va al server; nessun dato personale nei log o nell'analytics.
   - **Integrazione**: passaggio dei risultati tra strumenti via workspace, coerenza di `lab-tools.ts` e `lab-next-steps` con gli `accept` reali dello strumento.
   - **SEO e i18n**: titolo, meta, H1, FAQ e dati strutturati; ogni testo nuovo in **tutte e 7 le lingue** (`frontend/public/i18n/*.json`), nessuna stringa hardcoded.
   - **Qualità**: componenti piccoli, niente duplicazioni, tipi stretti, nessun `any` nuovo.
3. **Test**: aggiorna o aggiungi test (`*.spec.ts`) per ogni comportamento cambiato.
4. **Verifica**: lint, test e build del frontend (e del backend se toccato) devono passare. Se cambi il registro: `cd backend && npm run build:lab-catalog`. Se aggiungi una pagina: aggiorna `frontend/public/llms.txt`.
5. **Commit**: un commit per voce, messaggio `lab(<voce>): <sintesi>`.

## Regole
- Lavora una voce alla volta; non passare alla successiva finché la verifica non è verde.
- Non rompere route, intent, slug e URL esistenti; se devi cambiarli, aggiungi redirect.
- Nessuna nuova dipendenza senza una giustificazione scritta; preferisci quelle già presenti.
- Non cambiare comportamento di auth, backend o schema dati se non strettamente necessario.
- Non saltare né disattivare test per ottenere il verde.
- Non inventare funzionalità o claim (es. "100% sicuro") nei testi.
- Se un problema richiede una decisione di prodotto, annotalo nel report e proseguì con il default più sicuro.

## Output finale
Un report in `docs/lab-improvement-report.md` con, per ogni voce: problemi trovati, modifiche fatte, test aggiunti, cose rimandate e perché. Chiudi con una tabella riassuntiva (voce, stato, commit).
