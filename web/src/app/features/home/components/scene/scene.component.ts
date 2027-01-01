import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The workshop at night, by layers, with the name on its shutter. */
@Component({
  selector: 'app-scene',
  templateUrl: './scene.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SceneComponent {
  /** His name, the same in every language. */
  protected readonly name = { first: 'Jochi', last: 'Duarte' };
}
