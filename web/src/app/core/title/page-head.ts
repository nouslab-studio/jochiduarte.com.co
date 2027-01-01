import type { PagePath } from '../config/language';

/** What a page says of itself outside its own words: in the browser's tab, in a shared link and to search engines. */
export interface PageHead {
  /** The title of the tab and of the shared link. */
  readonly title: string;
  /** The line under the title, in a shared link and in search engines. */
  readonly description: string;
  /** Which page it is, so that its address is written in both languages. */
  readonly path: PagePath;
}
