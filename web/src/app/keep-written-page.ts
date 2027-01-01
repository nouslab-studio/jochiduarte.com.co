import { isPlatformBrowser } from '@angular/common';
import { inject, PendingTasks, PLATFORM_ID } from '@angular/core';

/**
 * When the code of a page does not arrive, the page that is already written stays. As soon as Angular has nothing pending it
 * erases what nobody took, and here that is the whole page, with its CV and its links: a task that never ends stops it.
 * The router tells the error by itself.
 */
export function keepWrittenPage(): void {
  if (isPlatformBrowser(inject(PLATFORM_ID))) inject(PendingTasks).add();
}
