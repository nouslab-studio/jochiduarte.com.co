import { InjectionToken } from '@angular/core';

/** Where the site is and where it leads. The e-mail and the phone are not here: they live only in `features/privacy/`. */
export interface AppConfig {
  /** The site's own address, with no slash at the end. */
  readonly siteAddress: string;
  /** Jochi's page on LinkedIn. */
  readonly linkedinAddress: string;
  /** Jochi's account on Instagram, as Sudo. */
  readonly sudoAddress: string;
  /** Django's account on Instagram. */
  readonly djangoAddress: string;
  /** The site of NousLab. */
  readonly nouslabAddress: string;
  /** The approved CV, a PDF, from the root of the site. It is one, for both languages. */
  readonly cvAddress: string;
}

/** The configuration that the whole site reads. A test gives its own. */
export const APP_CONFIG = new InjectionToken<AppConfig>('APP_CONFIG', {
  providedIn: 'root',
  factory: () => ({
    siteAddress: 'https://jochiduarte.com.co',
    linkedinAddress: 'https://www.linkedin.com/in/jose-luis-duarte-mesa',
    sudoAddress: 'https://www.instagram.com/sudoxfounder',
    djangoAddress: 'https://www.instagram.com/blue_djangology',
    nouslabAddress: 'https://nouslab.studio',
    cvAddress: '/assets/cv/jose-luis-duarte-cv.pdf',
  }),
});
