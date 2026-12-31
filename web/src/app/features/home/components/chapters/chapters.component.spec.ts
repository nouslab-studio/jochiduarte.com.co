import { TestBed } from '@angular/core/testing';
import { APP_CONFIG } from '../../../../core/config/app-config';
import { ChaptersComponent } from './chapters.component';

const CONFIG = {
  djangoAddress: 'https://social.example/django',
  sudoAddress: 'https://social.example/sudo',
  nouslabAddress: 'https://lab.example',
};

const NEW_TAB = ' (opens in a new tab)';

/** Writes the chapters as they arrive, before Angular wakes them up. */
const writeChapters = () => {
  TestBed.configureTestingModule({ providers: [{ provide: APP_CONFIG, useValue: CONFIG }] });
  const fixture = TestBed.createComponent(ChaptersComponent);
  const host = fixture.nativeElement as HTMLElement;
  // A label only chooses its radio, and Escape is only heard, in a page.
  document.body.append(host);
  const findRadio = (chapter: string) => host.querySelector<HTMLInputElement>(`#chapter-${chapter}`)!;
  const findChosen = () => host.querySelector<HTMLInputElement>('.chapter-radio:checked')?.value ?? null;
  return { fixture, host, findRadio, findChosen };
};

const openChapters = async () => {
  const chapters = writeChapters();
  await chapters.fixture.whenStable();
  return chapters;
};

const comeBack = (persisted: boolean) => window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted }));

const setInteracted = (hasBeenActive: boolean) =>
  Object.defineProperty(navigator, 'userActivation', { configurable: true, value: { hasBeenActive } });

describe('ChaptersComponent', () => {
  afterEach(() => Reflect.deleteProperty(navigator, 'userActivation'));

  it('has the four chapters, each with its label, and nothing chosen', async () => {
    const { host, findChosen } = await openChapters();

    const radios = [...host.querySelectorAll<HTMLInputElement>('.chapters > input')];
    expect(radios.map((radio) => [radio.id, radio.value, radio.nextElementSibling?.textContent])).toEqual([
      ['chapter-work', 'work', 'Work'],
      ['chapter-django', 'django', 'Django'],
      ['chapter-sudo', 'sudo', 'Sudo'],
      ['chapter-nouslab', 'nouslab', 'NousLab'],
    ]);
    for (const radio of radios) {
      expect(radio.type).toBe('radio');
      expect(radio.name).toBe('chapter');
      expect(radio.getAttribute('autocomplete')).toBe('off');
      expect(radio.nextElementSibling?.getAttribute('for')).toBe(radio.id);
    }
    expect(host.querySelector('legend')?.textContent).toBe('What is in the workshop');
    expect(findChosen()).toBeNull();
  });

  it('has the text of each chapter, read out when it changes', async () => {
    const { host } = await openChapters();

    expect(host.querySelector('.captions')?.getAttribute('aria-live')).toBe('polite');
    const captions = [...host.querySelectorAll('.captions > .caption')];
    expect(captions.map((caption) => [caption.getAttribute('data-chapter'), caption.textContent])).toEqual([
      [
        'work',
        'At CleverTap I lead the most complex implementations in Latin America. Before that, I coded apps like Nequi.',
      ],
      ['django', `This is Django, my dog. Follow him on Instagram${NEW_TAB}.`],
      ['sudo', `Sudo is me, animated. The\u00a0making-of is on Instagram${NEW_TAB}.`],
      [
        'nouslab',
        `What’s under the cloth comes from NousLab, my lab for apps, games and stories. See NousLab${NEW_TAB}`,
      ],
    ]);
  });

  it('leads to each place in another tab', async () => {
    const { host } = await openChapters();

    const links = [...host.querySelectorAll('.caption > span > a')];
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      CONFIG.djangoAddress,
      CONFIG.sudoAddress,
      CONFIG.nouslabAddress,
    ]);
    for (const link of links) {
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noopener');
      expect(link.querySelector('.visually-hidden')?.textContent).toBe(NEW_TAB);
    }
  });

  it('chooses a chapter, and another one after it', async () => {
    const { host, findRadio, findChosen } = await openChapters();

    findRadio('work').click();
    expect(findChosen()).toBe('work');

    host.querySelector<HTMLLabelElement>('label[for="chapter-sudo"]')?.click();
    expect(findChosen()).toBe('sudo');

    findRadio('work').click();
    expect(findChosen()).toBe('work');
  });

  it('lets go what is chosen when it is touched again, and can choose it once more', async () => {
    const { findRadio, findChosen } = await openChapters();
    findRadio('django').click();

    findRadio('django').click();
    expect(findChosen()).toBeNull();

    findRadio('django').click();
    expect(findChosen()).toBe('django');
  });

  it('lets go what is chosen with Escape, and with no other key', async () => {
    const { findRadio, findChosen } = await openChapters();
    findRadio('sudo').click();

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(findChosen()).toBe('sudo');

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(findChosen()).toBeNull();

    findRadio('sudo').click();
    expect(findChosen()).toBe('sudo');
  });

  it('opens with nothing chosen when the page comes back from the memory of the browser', async () => {
    const { findRadio, findChosen } = await openChapters();
    findRadio('nouslab').click();

    comeBack(false);
    expect(findChosen()).toBe('nouslab');

    comeBack(true);
    expect(findChosen()).toBeNull();
  });

  it('clears what the browser remembered, when nobody has touched the page', async () => {
    setInteracted(false);
    const { fixture, findRadio, findChosen } = writeChapters();
    findRadio('work').checked = true;

    await fixture.whenStable();

    expect(findChosen()).toBeNull();
  });

  it('clears it also in a browser that does not say if somebody touched the page', async () => {
    const { fixture, findRadio, findChosen } = writeChapters();
    findRadio('work').checked = true;

    await fixture.whenStable();

    expect(findChosen()).toBeNull();
  });

  it('keeps what somebody chose before the page woke up, and lets it go when it is touched again', async () => {
    setInteracted(true);
    const { fixture, findRadio, findChosen } = writeChapters();
    findRadio('work').checked = true;

    await fixture.whenStable();
    expect(findChosen()).toBe('work');

    findRadio('work').click();
    expect(findChosen()).toBeNull();
  });
});
