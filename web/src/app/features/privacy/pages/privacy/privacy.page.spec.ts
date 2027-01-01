import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { LanguageLinkComponent } from '../../../../core/language/language-link.component';
import { PageHeadService } from '../../../../core/title/page-head.service';
import { PrivacyPage } from './privacy.page';

const openPage = async () => {
  const write = vi.fn<PageHeadService['write']>();
  TestBed.configureTestingModule({ providers: [{ provide: PageHeadService, useValue: { write } }] });
  const fixture = TestBed.createComponent(PrivacyPage);
  await fixture.whenStable();
  return { fixture, page: fixture.nativeElement as HTMLElement, write };
};

const readWords = (element: Element) => element.textContent.replace(/\s+/g, ' ').trim();

describe('PrivacyPage', () => {
  it('has one title, and under it what the site does not do', async () => {
    const { page } = await openPage();

    const titles = page.querySelectorAll('h1');
    expect(titles.length).toBe(1);
    expect(readWords(titles[0])).toBe('Privacy');
    expect(readWords(titles[0].nextElementSibling as Element)).toBe(
      'This site doesn’t store your data, use cookies or count visits.',
    );
  });

  it('says each part with its paragraphs, in the approved order', async () => {
    const { page } = await openPage();

    const sheet = [...page.querySelectorAll('main.sheet > *')];
    expect(sheet.map((element) => [element.tagName.toLowerCase(), readWords(element)])).toEqual([
      ['h1', 'Privacy'],
      ['p', 'This site doesn’t store your data, use cookies or count visits.'],
      ['h2', 'When you visit'],
      ['p', 'GitHub hosts the site and records the IP address of whoever visits it, for security.'],
      ['p', 'If you switch the language, your choice is saved on your device and never leaves it.'],
      ['h2', 'If you wrote to me through the old form'],
      [
        'p',
        'Your name, your email and your message are still in my email, hosted by Google, and in Web3Forms, the service that delivered it to me. It’s a company from India with servers in the United States and other countries.',
      ],
      [
        'p',
        'Web3Forms keeps its copy for up to three years, with your IP address, your browser, the time and the page you wrote from. To stop spam, it passed your IP address and your email to two filters, CleanTalk and Akismet.',
      ],
      [
        'p',
        'I only use your data to write back to you. I keep it in my email for as long as I need it for that and to keep the conversation going. I don’t give it to anyone else or use it for advertising.',
      ],
      [
        'p',
        'To have it deleted sooner, write to me: I’ll delete it from my email and ask Web3Forms to delete its copy.',
      ],
      ['h2', 'Your rights'],
      [
        'p',
        'You can see your data free of charge, correct it, ask me to delete it, withdraw your permission to use it, know how I have used it, or ask me for proof that you gave me that permission.',
      ],
      [
        'p',
        'Write to me with your name and what you need. I answer a question within 10 business days, and a claim, such as correcting or deleting, within 15. If I need longer I’ll tell you why: at most 5 more business days for a question and 8 for a claim.',
      ],
      [
        'p',
        'If you’re still not satisfied after that, you can complain to Colombia’s data protection authority, the Superintendencia de Industria y Comercio.',
      ],
      ['h2', 'Who answers'],
      ['p', 'Jose Luis Duarte Mesa, in Bogotá, Colombia. I handle anything about your data myself.'],
      ['ul', 'info@jochiduarte.com.co+57 300 657 3177'],
      [
        'p',
        'In effect since December 31, 2026. It follows Colombia’s Law 1581 of 2012 and Decree 1377 of 2013. If something changes, the new version goes here with its date. If I ever want to use your data for something else, I’ll ask you again.',
      ],
      ['a', 'Back to the workshop'],
    ]);
  });

  it('opens the mail and the phone from their own words', async () => {
    const { page } = await openPage();

    const links = [...page.querySelectorAll('ul.contact > li > a')];
    expect(links.map((link) => [link.getAttribute('href'), readWords(link)])).toEqual([
      ['mailto:info@jochiduarte.com.co', 'info@jochiduarte.com.co'],
      ['tel:+573006573177', '+57 300 657 3177'],
    ]);
  });

  it('leads back to the home of the language from the name at the top and from the end', async () => {
    const { page } = await openPage();

    const name = page.querySelector('header.blind > .row > a.name');
    expect(name?.getAttribute('href')).toBe('./');
    expect(readWords(name as Element)).toBe('Jochi Duarte');
    const back = page.querySelector('main > a.back');
    expect(back?.getAttribute('href')).toBe('./');
    expect(back?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('has at its top, after the name, the button to this page in the other language', async () => {
    const { fixture, page } = await openPage();

    expect(page.querySelector('.row > a.name + app-language-link')).not.toBeNull();
    const button = fixture.debugElement.query(By.directive(LanguageLinkComponent));
    expect((button.componentInstance as LanguageLinkComponent).path()).toBe('privacy/');
  });

  it('writes its head once, with its own title, line and address', async () => {
    const { write } = await openPage();

    expect(write).toHaveBeenCalledExactlyOnceWith({
      title: 'Privacy · Jochi Duarte',
      description: 'This site doesn’t store your data, use cookies or count visits.',
      path: 'privacy/',
    });
  });
});
