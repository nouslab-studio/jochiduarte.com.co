import { DOCUMENT, inject, Injectable } from '@angular/core';
import { Meta, Title, type MetaDefinition } from '@angular/platform-browser';
import { APP_CONFIG } from '../config/app-config';
import { LANGUAGE, LANGUAGE_HOMES, type Language, type PagePath } from '../config/language';
import type { PageHead } from './page-head';

/** The language and region that a shared link declares for each language of the site. */
const SHARE_LOCALES: Readonly<Record<Language, string>> = { en: 'en_US', es: 'es_CO' };

/** The type and size in pixels of the picture of a shared link. There is one per language, in `public/share/`. */
const SHARE_PICTURE = { type: 'image/jpeg', width: '1200', height: '630' } as const;

/**
 * Every tag of the head that this service writes, so that the next page starts without them.
 * A tag that is written and is not matched here gets repeated.
 */
const OWN_TAGS = [
  'meta[name="description"]',
  'meta[property^="og:"]',
  'meta[name="twitter:card"]',
  'link[rel="canonical"]',
  'link[rel="alternate"][hreflang]',
].join(', ');

/** Writes in the document's head what each page says of itself. */
@Injectable({ providedIn: 'root' })
export class PageHeadService {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly document = inject(DOCUMENT);
  private readonly config = inject(APP_CONFIG);
  private readonly language = inject(LANGUAGE);

  /** Puts the page's own title, shared link and addresses in the head, in place of those of the page before. */
  write(head: PageHead): void {
    // The page arrives already written by the prerender, and the browser writes it again.
    this.document.head.querySelectorAll(OWN_TAGS).forEach((tag) => tag.remove());
    this.title.setTitle(head.title);

    const url = this.pageAddress(this.language, head.path);
    this.writeAddresses(url, head.path);
    this.writeDescriptions(head, url);
  }

  private writeAddresses(url: string, path: PagePath): void {
    this.addLink({ rel: 'canonical', href: url });
    this.addLink({ rel: 'alternate', hreflang: 'en', href: this.pageAddress('en', path) });
    this.addLink({ rel: 'alternate', hreflang: 'es', href: this.pageAddress('es', path) });
    this.addLink({ rel: 'alternate', hreflang: 'x-default', href: this.pageAddress('en', path) });
  }

  private writeDescriptions({ title, description }: PageHead, url: string): void {
    this.meta.addTags([
      { name: 'description', content: description },
      { property: 'og:type', content: 'website' },
      { property: 'og:url', content: url },
      { property: 'og:site_name', content: 'Jochi Duarte' },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:locale', content: SHARE_LOCALES[this.language] },
      ...this.pictureTags(),
      { name: 'twitter:card', content: 'summary_large_image' },
    ]);
  }

  private pictureTags(): MetaDefinition[] {
    const alt = $localize`:@@scene.alt:At night, a workshop with its shutter half open and warm light inside. I’m sitting at the entrance with my bass, and next to me is Django, a gray French bulldog wearing headphones.`;
    return [
      { property: 'og:image', content: `${this.config.siteAddress}/share/${this.language}.jpg` },
      { property: 'og:image:type', content: SHARE_PICTURE.type },
      { property: 'og:image:width', content: SHARE_PICTURE.width },
      { property: 'og:image:height', content: SHARE_PICTURE.height },
      { property: 'og:image:alt', content: alt },
    ];
  }

  private pageAddress(language: Language, path: PagePath): string {
    return `${this.config.siteAddress}${LANGUAGE_HOMES[language]}${path}`;
  }

  // Angular has `Meta` for the `<meta>` tags and nothing for the `<link>` ones.
  private addLink(attributes: Readonly<Record<string, string>>): void {
    const link = this.document.createElement('link');
    Object.entries(attributes).forEach(([name, value]) => link.setAttribute(name, value));
    this.document.head.appendChild(link);
  }
}
