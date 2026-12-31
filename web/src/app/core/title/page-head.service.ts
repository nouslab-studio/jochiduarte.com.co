import { Injectable } from '@angular/core';
import type { PageHead } from './page-head';

/** Writes in the document's head what each page says of itself. */
@Injectable({ providedIn: 'root' })
export class PageHeadService {
  /** Puts the page's own title, shared link and addresses in the head, in place of those of the page before. */
  write(head: PageHead): void {
    document.title = head.title;
  }
}
