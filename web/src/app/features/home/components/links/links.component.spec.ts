import { TestBed } from '@angular/core/testing';
import { APP_CONFIG } from '../../../../core/config/app-config';
import { LinksComponent } from './links.component';

const CONFIG = {
  linkedinAddress: 'https://work.example/jochi',
  sudoAddress: 'https://social.example/sudo',
  cvAddress: '/assets/cv.pdf',
};

const renderLinks = async () => {
  TestBed.configureTestingModule({ providers: [{ provide: APP_CONFIG, useValue: CONFIG }] });
  const fixture = TestBed.createComponent(LinksComponent);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
};

describe('LinksComponent', () => {
  it('downloads the CV with a plain link', async () => {
    const host = await renderLinks();

    const cv = host.querySelector('a.cv');
    expect(cv?.getAttribute('href')).toBe('/assets/cv.pdf');
    expect(cv?.hasAttribute('download')).toBe(true);
    expect(cv?.hasAttribute('target')).toBe(false);
    expect(cv?.querySelector('strong')?.textContent).toBe('Download my CV');
    expect(cv?.querySelector('span')?.textContent).toBe('PDF');
    // A screen reader says two words, not one.
    expect(cv?.textContent?.trim()).toBe('Download my CV PDF');
  });

  it('leads to LinkedIn and Instagram in another tab, and to the privacy page in the same one', async () => {
    const host = await renderLinks();

    const links = [...host.querySelectorAll('nav.links > a')];
    expect(
      links.map((link) => [link.textContent, ...['href', 'target', 'rel'].map((name) => link.getAttribute(name))]),
    ).toEqual([
      ['LinkedIn (opens in a new tab)', 'https://work.example/jochi', '_blank', 'noopener'],
      ['Instagram (opens in a new tab)', 'https://social.example/sudo', '_blank', 'noopener'],
      ['Privacy', 'privacy/', null, null],
    ]);
    expect(host.querySelectorAll('.links .visually-hidden')).toHaveLength(2);
  });
});
