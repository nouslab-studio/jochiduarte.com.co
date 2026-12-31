import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { PagePath } from '../config/language';

/** The button to the same page in the other language. `public/language.js` keeps what is chosen with it. */
@Component({
  selector: 'app-language-link',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LanguageLinkComponent {
  /** Which page is open: the button leads to the same one. */
  readonly path = input<PagePath>('');
}
