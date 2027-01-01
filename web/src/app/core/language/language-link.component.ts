import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { type Language, LANGUAGE, LANGUAGE_HOMES, type PagePath } from '../config/language';

/** The button to the same page in the other language. `public/language.js` keeps what is chosen with it. */
@Component({
  selector: 'app-language-link',
  templateUrl: './language-link.component.html',
  styleUrl: './language-link.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LanguageLinkComponent {
  /** Which page is open: the button leads to the same one. */
  readonly path = input<PagePath>('');

  /** The language that the button leads to: the one that the open page is not in. */
  protected readonly otherLanguage: Language = inject(LANGUAGE) === 'en' ? 'es' : 'en';

  /** Where the same page is in that language, from the root of the site. */
  protected readonly address = computed(() => LANGUAGE_HOMES[this.otherLanguage] + this.path());
}
