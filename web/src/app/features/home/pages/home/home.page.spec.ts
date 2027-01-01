import { TestBed } from '@angular/core/testing';
import { PageHeadService } from '../../../../core/title/page-head.service';
import { HomePage } from './home.page';

const openPage = async () => {
  const write = vi.fn<PageHeadService['write']>();
  TestBed.configureTestingModule({ providers: [{ provide: PageHeadService, useValue: { write } }] });
  const fixture = TestBed.createComponent(HomePage);
  await fixture.whenStable();
  return { fixture, page: fixture.nativeElement as HTMLElement, write };
};

/** The children as the layout sees them: the elements that Angular adds around each piece have no box. */
const listPieces = (parent: Element | null): string[] =>
  [...(parent?.children ?? [])].flatMap((child) =>
    child.localName.startsWith('app-') && child.localName !== 'app-language-link'
      ? listPieces(child)
      : [child.className || child.localName],
  );

describe('HomePage', () => {
  afterEach(() => (document.documentElement.className = ''));

  it('has its pieces in the order of the approved design', async () => {
    const { page } = await openPage();

    expect(listPieces(page)).toEqual(['home']);
    expect(listPieces(page.querySelector('.home'))).toEqual(['top', 'scene', 'panel']);
    expect(listPieces(page.querySelector('.top'))).toEqual(['button pause', 'app-language-link']);
    expect(listPieces(page.querySelector('.panel'))).toEqual(['chapters', 'captions', 'cv', 'links']);
    expect(listPieces(page.querySelector('.scene'))).toEqual([
      'picture',
      'layer light',
      'layer dust',
      'jochi',
      'django',
      'glow',
      'layer night',
      'picture',
      'layer shade',
      'layer veil',
      'sign',
      'spots',
    ]);
  });

  it('has one title, with his name', async () => {
    const { page } = await openPage();

    const titles = [...page.querySelectorAll('h1')];
    expect(titles.map((title) => title.textContent)).toEqual(['Jochi Duarte']);
  });

  it('writes its head once', async () => {
    const { write } = await openPage();

    expect(write).toHaveBeenCalledExactlyOnceWith({
      title: 'Jochi Duarte',
      description: 'Software engineer in Bogotá. The rest is in the workshop.',
      path: '',
    });
  });

  it('leaves the scene still with its button, and lets it go on with the same one', async () => {
    const { fixture, page } = await openPage();
    const button = page.querySelector<HTMLButtonElement>('.pause')!;
    const root = document.documentElement;

    button.click();
    await fixture.whenStable();
    expect(root.classList.contains('still')).toBe(true);
    expect(button.getAttribute('aria-label')).toBe('Play the scene');

    button.click();
    await fixture.whenStable();
    expect(root.classList.contains('still')).toBe(false);
    expect(button.getAttribute('aria-label')).toBe('Pause the scene');
  });
});
