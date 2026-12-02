import { NAV_REGISTRY } from '../../../core/navigation/nav-registry';

/**
 * Dati strutturati dell'indice del Lab: l'elenco degli strumenti (`hasPart`) si ricava dal registro di navigazione,
 * così gli URL non si scrivono a mano e un nuovo strumento non viene dimenticato (lo verifica un test).
 * Nomi e categorie restano in inglese e nell'ordine di prima, per non cambiare ciò che leggono i motori di ricerca.
 */
const TOOLS: ReadonlyArray<readonly [id: string, name: string, category: string]> = [
  ['pdf-translate', 'AI PDF Translator', 'UtilitiesApplication'],
  ['ai-ppt', 'AI Slides Generator', 'PresentationApplication'],
  ['ai-formatter', 'AI Document Formatter', 'UtilitiesApplication'],
  ['pdf-summary', 'AI PDF Summarizer', 'UtilitiesApplication'],
  ['convert', 'File Converter', 'UtilitiesApplication'],
  ['pdf-editor', 'PDF Editor', 'UtilitiesApplication'],
  ['viewer', 'PDF Viewer', 'UtilitiesApplication'],
  ['editor', 'Document Editor', 'UtilitiesApplication'],
  ['ocr', 'OCR — Text Recognition', 'UtilitiesApplication'],
  ['scanner', 'Document Scanner', 'UtilitiesApplication'],
  ['pdf-search', 'PDF Search', 'UtilitiesApplication'],
  ['library', 'My PDF Library', 'UtilitiesApplication'],
  ['workspace', 'Workflow', 'UtilitiesApplication'],
  ['sign-pdf', 'Sign PDF', 'UtilitiesApplication'],
  ['compress-pdf', 'Compress PDF', 'UtilitiesApplication'],
  ['image-tools', 'HEIC to JPG, Image Resizer and Compressor', 'MultimediaApplication'],
  ['qr-code', 'QR Code Generator', 'UtilitiesApplication'],
];

/** Id degli strumenti del Lab che compaiono nella barra laterale pubblica (esclusi «I miei file» e le pagine di intento). */
export function labToolIdsInRegistry(): string[] {
  return NAV_REGISTRY.filter((e) => e.sidebar && e.access === 'public' && ['ai', 'workspace', 'tools'].includes(e.group)).map((e) => e.id);
}

export function labSchemaParts(origin: string): Array<{ '@type': 'WebApplication'; name: string; url: string; applicationCategory: string }> {
  return TOOLS.map(([id, name, category]) => {
    const entry = NAV_REGISTRY.find((e) => e.id === id);
    if (!entry) throw new Error(`Strumento «${id}» non presente nel registro di navigazione`);
    return { '@type': 'WebApplication', name, url: `${origin}${entry.route}`, applicationCategory: category };
  });
}
