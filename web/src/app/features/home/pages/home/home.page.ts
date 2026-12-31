import { ChangeDetectionStrategy, Component, ViewEncapsulation } from '@angular/core';

/** The main screen: the scene, who Jochi is, his work, his personal side, his CV and his links. */
@Component({
  selector: 'app-home-page',
  template: '',
  styleUrl: './home.page.scss',
  // The approved styles go from one piece of the page to another: what is chosen in the panel moves the whole scene.
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {}
