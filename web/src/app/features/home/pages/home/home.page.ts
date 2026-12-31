import { ChangeDetectionStrategy, Component, inject, ViewEncapsulation } from '@angular/core';
import { LanguageLinkComponent } from '../../../../core/language/language-link.component';
import { PageHeadService } from '../../../../core/title/page-head.service';
import { ChaptersComponent } from '../../components/chapters/chapters.component';
import { LinksComponent } from '../../components/links/links.component';
import { PauseButtonComponent } from '../../components/pause-button/pause-button.component';
import { SceneMotionService } from '../../components/scene/scene-motion.service';
import { SceneComponent } from '../../components/scene/scene.component';

/** The main screen: the scene, who Jochi is, his work, his personal side, his CV and his links. */
@Component({
  selector: 'app-home-page',
  imports: [ChaptersComponent, LanguageLinkComponent, LinksComponent, PauseButtonComponent, SceneComponent],
  templateUrl: './home.page.html',
  styleUrl: './home.page.scss',
  // The approved styles go from one piece of the page to another: what is chosen in the panel moves the whole scene.
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  /** Whether the scene moves: its button changes it, and the scene obeys. */
  protected readonly motion = inject(SceneMotionService);

  constructor() {
    inject(PageHeadService).write({
      title: 'Jochi Duarte',
      description: $localize`:@@home.description:Software engineer in Bogotá. The rest is in the workshop.`,
      path: '',
    });
  }
}
