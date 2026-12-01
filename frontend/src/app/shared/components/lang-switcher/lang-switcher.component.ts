import { ChangeDetectionStrategy, Component, HostListener, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslateModule } from '@ngx-translate/core';
import { LanguageService, Lang, SUPPORTED_LANGS } from '../../../core/services/language.service';
import { LanguageSwitchService } from '../../../core/services/language-switch.service';

@Component({
  selector: 'app-lang-switcher',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [CommonModule, TranslateModule],
  template: `
    <div class="lang-switcher" [class.open]="open()">
      <button type="button" class="lang-current" (click)="toggle()" [attr.aria-label]="'lang_switcher.aria' | translate">
        <img class="lang-flag" [src]="'/flags/' + lang.current() + '.svg'" alt="" width="22" height="15" />
        <span class="lang-code">{{ lang.current() | uppercase }}</span>
        <i class="fas fa-chevron-down lang-arrow" aria-hidden="true"></i>
      </button>
      <div class="lang-dropdown" role="menu">
        @for (opt of lang.supported; track opt.code) {
          <button
            type="button"
            class="lang-option"
            [class.active]="lang.current() === opt.code"
            (click)="select(opt.code)"
            role="menuitem"
          >
            <img class="lang-flag" [src]="'/flags/' + opt.code + '.svg'" alt="" width="22" height="15" />
            <span>{{ opt.label }}</span>
            @if (lang.current() === opt.code) {
              <span class="lang-check">✓</span>
            }
          </button>
        }
      </div>
    </div>
  `,
  styles: [`
    .lang-switcher { position: relative; }

    .lang-current {
      display: flex; align-items: center; gap: 6px;
      padding: 6px 12px;
      background: var(--glass-fill-soft);
      border: 1px solid var(--glass-edge);
      box-shadow: inset 0 1px 0 var(--glass-hi);
      -webkit-backdrop-filter: var(--glass-blur-soft); backdrop-filter: var(--glass-blur-soft);
      border-radius: var(--radius-sm, 6px);
      cursor: pointer;
      font-family: var(--font-main);
      font-size: 0.8rem;
      color: var(--text-secondary);
      transition: var(--transition-base, 0.2s ease);
      &:hover { background: var(--glass-fill-hover); border-color: rgba(167,139,250,0.5); color: var(--text-primary); }
    }

    .lang-code { font-weight: 600; font-size: 0.75rem; letter-spacing: 0.05em; }

    .lang-arrow {
      font-size: 0.55rem;
      transition: transform 0.2s ease;
    }

    .lang-switcher.open .lang-arrow { transform: rotate(180deg); }

    .lang-dropdown {
      position: absolute; top: calc(100% + 8px); right: 0;
      min-width: 150px;
      background: color-mix(in srgb, var(--bg-tertiary, #141a2e) 72%, transparent);
      border: 1px solid var(--glass-edge);
      border-radius: var(--radius-md, 10px);
      padding: 6px;
      box-shadow: inset 0 1px 0 var(--glass-hi), var(--glass-shadow-up);
      opacity: 0; visibility: hidden; transform: translateY(-8px);
      transition: opacity 0.2s ease, transform 0.2s ease, visibility 0.2s ease;
      z-index: 1200;
      -webkit-backdrop-filter: blur(24px) saturate(170%);
      backdrop-filter: blur(24px) saturate(170%);
    }

    .lang-switcher.open .lang-dropdown {
      opacity: 1; visibility: visible; transform: translateY(0);
    }

    .lang-option {
      display: flex; align-items: center; gap: 10px;
      width: 100%; padding: 9px 12px;
      background: none; border: none; border-radius: var(--radius-sm, 6px);
      cursor: pointer;
      font-family: var(--font-main); font-size: 0.85rem;
      color: var(--text-secondary);
      transition: background 0.15s ease, color 0.15s ease;
      text-align: left;
      &:hover { background: var(--glass-fill-hover); box-shadow: inset 0 1px 0 var(--glass-hi); color: var(--text-primary); }
      &.active { background: linear-gradient(135deg, rgba(79,106,245,0.28), rgba(139,92,246,0.2)); box-shadow: inset 0 1px 0 var(--glass-hi); color: var(--primary-400, #818cf8); font-weight: 600; }
    }

    .lang-flag { width: 22px; height: 15px; object-fit: cover; border-radius: 2px; box-shadow: 0 0 0 1px rgba(255,255,255,0.15); flex-shrink: 0; }
    .lang-check { margin-left: auto; font-size: 0.7rem; color: var(--primary-400, #818cf8); }
  `],
})
export class LangSwitcherComponent {
  private readonly _open = signal(false);
  readonly open = this._open.asReadonly();

  constructor(public lang: LanguageService, private switcher: LanguageSwitchService) {}

  toggle(): void { this._open.update(v => !v); }

  select(code: Lang): void {
    void this.switcher.switchTo(code).finally(() => this._open.set(false));
  }

  @HostListener('document:click', ['$event'])
  onDocClick(e: MouseEvent): void {
    if (!(e.target as HTMLElement).closest('.lang-switcher')) {
      this._open.set(false);
    }
  }
}
