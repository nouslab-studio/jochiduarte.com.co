import { afterNextRender, ChangeDetectionStrategy, Component, ElementRef, inject } from '@angular/core';
import { APP_CONFIG } from '../../../../core/config/app-config';

/**
 * What is in the workshop: the four things that can be chosen, and the text of each one. Choosing is of the browser and
 * showing is of the styles, so both work without scripts. This adds letting go of what is chosen.
 */
@Component({
  selector: 'app-chapters',
  templateUrl: './chapters.component.html',
  host: {
    '(window:keydown.escape)': 'letGo()',
    '(window:pageshow)': 'onPageShow($event)',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChaptersComponent {
  /** Where the links of the texts lead. */
  protected readonly config = inject(APP_CONFIG);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private chosen: HTMLInputElement | null = null;

  constructor() {
    afterNextRender(() => this.readFirstChoice());
  }

  /** Touching again what is chosen lets it go. */
  protected onChoose(event: Event): void {
    const radio = event.target as HTMLInputElement;
    if (radio === this.chosen) {
      this.letGo();
      return;
    }
    this.chosen = radio;
  }

  /** The browser may bring the page back as it was left, and it always opens with nothing chosen. */
  protected onPageShow(event: PageTransitionEvent): void {
    if (event.persisted) this.letGo();
  }

  /** Leaves nothing chosen: the whole scene is seen again. */
  protected letGo(): void {
    const checked = this.findChecked();
    if (checked) checked.checked = false;
    this.chosen = null;
  }

  private readFirstChoice(): void {
    // What is checked is either what the browser remembers of another visit, or what somebody touched before this woke up.
    if (navigator.userActivation?.hasBeenActive) {
      this.chosen = this.findChecked();
      return;
    }
    this.letGo();
  }

  private findChecked(): HTMLInputElement | null {
    return this.host.querySelector<HTMLInputElement>('.chapter-radio:checked');
  }
}
