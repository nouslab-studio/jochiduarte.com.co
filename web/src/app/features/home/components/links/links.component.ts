import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { APP_CONFIG } from '../../../../core/config/app-config';

/** What is taken from here: the CV, to download, and the ways to follow him or to read about privacy. */
@Component({
  selector: 'app-links',
  templateUrl: './links.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LinksComponent {
  private readonly config = inject(APP_CONFIG);

  /** Where the CV is. */
  protected readonly cvAddress = this.config.cvAddress;

  /** Where he can be followed, each by the name of the network. */
  protected readonly networks = [
    { name: $localize`:@@links.linkedin:LinkedIn`, address: this.config.linkedinAddress },
    { name: $localize`:@@links.instagram:Instagram`, address: this.config.sudoAddress },
  ];
}
