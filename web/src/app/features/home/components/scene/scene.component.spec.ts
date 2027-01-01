import { TestBed } from '@angular/core/testing';
import { SceneComponent } from './scene.component';

const openScene = async () => {
  const fixture = TestBed.createComponent(SceneComponent);
  await fixture.whenStable();
  return { scene: fixture.nativeElement as HTMLElement };
};

const describeImage = (image: Element | null) =>
  Object.fromEntries((image?.getAttributeNames() ?? []).map((name) => [name, image?.getAttribute(name)]));

describe('SceneComponent', () => {
  it('has the backdrop, tall and wide, with its description, before anything else', async () => {
    const { scene } = await openScene();

    const picture = scene.querySelector('.scene > picture:first-child');
    expect(describeImage(picture!.querySelector('source'))).toEqual({
      media: '(orientation: landscape)',
      srcset: '/scene/backdrop-wide-small.webp 1600w, /scene/backdrop-wide.webp 2752w',
      sizes: 'max(100vw, 180vh)',
      width: '2752',
      height: '1536',
    });
    expect(describeImage(picture!.querySelector('img'))).toEqual({
      class: 'layer backdrop',
      src: '/scene/backdrop-tall.webp',
      srcset: '/scene/backdrop-tall-small.webp 1024w, /scene/backdrop-tall.webp 1536w',
      sizes: 'max(100vw, 128vh - 39rem)',
      width: '1536',
      height: '2752',
      alt: 'At night, a workshop with its shutter half open and warm light inside. I’m sitting at the entrance with my bass, and next to me is Django, a gray French bulldog wearing headphones.',
      fetchpriority: 'high',
    });
  });

  it('has the shutter, tall and wide, as decoration', async () => {
    const { scene } = await openScene();

    const shutter = scene.querySelector('.shutter');
    expect(describeImage(shutter!.previousElementSibling)).toEqual({
      media: '(orientation: landscape)',
      srcset: '/scene/shutter-wide-small.webp 1248w, /scene/shutter-wide.webp 2147w',
      sizes: 'calc(max(100vw, 180vh) * 0.7802)',
      width: '2147',
      height: '553',
    });
    expect(describeImage(shutter)).toEqual({
      class: 'shutter',
      src: '/scene/shutter-tall.webp',
      srcset: '/scene/shutter-tall-small.webp 888w, /scene/shutter-tall.webp 1332w',
      sizes: 'calc(max(100vw, 128vh - 39rem) * 0.8672)',
      width: '1332',
      height: '884',
      alt: '',
    });
  });

  it('has Jochi and Django, each in a layer of its own', async () => {
    const { scene } = await openScene();

    expect(describeImage(scene.querySelector('.jochi'))).toEqual({
      class: 'jochi',
      src: '/scene/jochi.webp',
      srcset: '/scene/jochi-small.webp 560w, /scene/jochi.webp 841w',
      sizes: '(orientation: landscape) calc(max(100vw, 180vh) * 0.2064), calc(max(100vw, 128vh - 39rem) * 0.5475)',
      width: '841',
      height: '1039',
      alt: '',
    });
    expect(describeImage(scene.querySelector('.django'))).toEqual({
      class: 'django',
      src: '/scene/django.webp',
      srcset: '/scene/django-small.webp 179w, /scene/django.webp 268w',
      sizes: '(orientation: landscape) calc(max(100vw, 180vh) * 0.0658), calc(max(100vw, 128vh - 39rem) * 0.1751)',
      width: '268',
      height: '442',
      alt: '',
    });
  });

  it('has the name, which leads to the start, and the two lines, painted on the shutter', async () => {
    const { scene } = await openScene();

    expect(scene.querySelector('.paint h1 a')?.getAttribute('href')).toBe('./');
    expect(scene.querySelector('.paint h1')?.textContent).toBe('Jochi Duarte');
    expect(scene.querySelector('.paint h1 span')?.textContent).toBe('Duarte');
    expect(scene.querySelector('.paint p')?.textContent).toBe(
      'Software engineer in Bogotá. The rest is in the workshop.',
    );
  });

  it('has a place to touch for each chapter', async () => {
    const { scene } = await openScene();

    const spots = [...scene.querySelectorAll('.spots > label')];
    expect(spots.map((spot) => [spot.className, spot.getAttribute('for'), spot.getAttribute('aria-hidden')])).toEqual([
      ['spot spot-work', 'chapter-work', 'true'],
      ['spot spot-django', 'chapter-django', 'true'],
      ['spot spot-sudo', 'chapter-sudo', 'true'],
      ['spot spot-nouslab', 'chapter-nouslab', 'true'],
    ]);
  });
});
