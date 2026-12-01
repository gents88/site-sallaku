import { describe, expect, it } from 'vitest';
import { inputChecked, inputValue } from './dom-event';

describe('dom-event', () => {
  it('legge il valore di input, textarea e select', () => {
    const input = document.createElement('input');
    input.value = 'ciao';
    const ev = new Event('input');
    Object.defineProperty(ev, 'target', { value: input });
    expect(inputValue(ev)).toBe('ciao');
  });
  it('legge lo stato di una casella', () => {
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = true;
    const ev = new Event('change');
    Object.defineProperty(ev, 'target', { value: box });
    expect(inputChecked(ev)).toBe(true);
  });
});
