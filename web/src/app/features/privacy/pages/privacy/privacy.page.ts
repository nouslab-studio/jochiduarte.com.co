import { ChangeDetectionStrategy, Component, inject, ViewEncapsulation } from '@angular/core';
import { LanguageLinkComponent } from '../../../../core/language/language-link.component';
import { PageHeadService } from '../../../../core/title/page-head.service';
import { CONTACT_EMAIL, CONTACT_PHONE } from '../../contact';

/** What happens with the data of whoever visits, and how to write to Jochi about it. */
@Component({
  selector: 'app-privacy-page',
  imports: [LanguageLinkComponent],
  templateUrl: './privacy.page.html',
  styleUrl: './privacy.page.scss',
  // The approved styles also change the ground of the whole page, which is outside this component.
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrivacyPage {
  /** The name at the top. A proper name: it is the same in both languages, so it has no message. */
  protected readonly ownerName = 'Jochi Duarte';
  /** Where to write to, for the template. */
  protected readonly email = CONTACT_EMAIL;
  /** The number to call, for the template. */
  protected readonly phone = CONTACT_PHONE;

  constructor() {
    inject(PageHeadService).write({
      title: $localize`:@@privacy.headTitle:Privacy · Jochi Duarte`,
      description: $localize`:@@privacy.lead:This site doesn’t store your data, use cookies or count visits.`,
      path: 'privacy/',
    });
  }
}
