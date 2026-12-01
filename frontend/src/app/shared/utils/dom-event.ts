/** Valore e stato di un campo a partire dall'evento, con i tipi giusti (al posto di `$any($event.target).value` nei template). */
type FieldElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

export function inputValue(event: Event): string {
  return (event.target as FieldElement).value;
}

export function inputChecked(event: Event): boolean {
  return (event.target as HTMLInputElement).checked;
}
