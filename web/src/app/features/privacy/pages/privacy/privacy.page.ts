import { ChangeDetectionStrategy, Component, ViewEncapsulation } from '@angular/core';

/** What happens with the data of whoever visits, and how to write to Jochi about it. */
@Component({
  selector: 'app-privacy-page',
  template: '',
  styleUrl: './privacy.page.scss',
  // The approved styles also change the ground of the whole page, which is outside this component.
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrivacyPage {}
