import { TestBed } from '@angular/core/testing';
import { PauseButtonComponent } from './pause-button.component';

const renderButton = () => {
  const fixture = TestBed.createComponent(PauseButtonComponent);
  fixture.componentRef.setInput('isStill', false);
  return { fixture, button: (fixture.nativeElement as HTMLElement).querySelector('button')! };
};

describe('PauseButtonComponent', () => {
  it('is hidden until the browser can use it', async () => {
    const { fixture, button } = renderButton();
    fixture.changeDetectorRef.detectChanges();
    expect(button.hidden).toBe(true);

    await fixture.whenStable();

    expect(button.hidden).toBe(false);
  });

  it('says what it does: it pauses a scene that moves, and plays one that is still', async () => {
    const { fixture, button } = renderButton();
    await fixture.whenStable();
    expect(button.getAttribute('aria-label')).toBe('Pause the scene');

    fixture.componentRef.setInput('isStill', true);
    await fixture.whenStable();

    expect(button.getAttribute('aria-label')).toBe('Play the scene');
  });

  it('tells each press, and changes nothing by itself', async () => {
    const { fixture, button } = renderButton();
    const onPressed = vi.fn();
    fixture.componentInstance.pressed.subscribe(onPressed);
    await fixture.whenStable();

    button.click();
    await fixture.whenStable();

    expect(onPressed).toHaveBeenCalledOnce();
    expect(button.getAttribute('aria-label')).toBe('Pause the scene');
  });
});
