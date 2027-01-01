import { TestBed } from '@angular/core/testing';
import { SceneMotionService } from './scene-motion.service';

describe('SceneMotionService', () => {
  afterEach(() => (document.documentElement.className = ''));

  it('starts moving, and says in the page and in its signal when the visitor leaves it still', () => {
    document.documentElement.className = 'loading';
    const motion = TestBed.inject(SceneMotionService);
    expect(motion.isStill()).toBe(false);

    motion.toggle();
    expect(motion.isStill()).toBe(true);
    expect(document.documentElement.className).toBe('loading still');

    motion.toggle();
    expect(motion.isStill()).toBe(false);
    expect(document.documentElement.className).toBe('loading');
  });
});
