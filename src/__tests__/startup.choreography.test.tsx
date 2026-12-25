import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StartupIntro } from '../components/StartupIntro';

function mockRect(
  element: Element,
  rect: { left: number; top: number; width: number; height: number }
): void {
  vi.spyOn(element, 'getBoundingClientRect').mockReturnValue({
    ...rect,
    right: rect.left + rect.width,
    bottom: rect.top + rect.height,
    x: rect.left,
    y: rect.top,
    toJSON: () => ({}),
  } as DOMRect);
}

describe('StartupIntro launch choreography', () => {
  const originalCanPlayType = HTMLMediaElement.prototype.canPlayType;
  const originalPlay = HTMLMediaElement.prototype.play;
  const originalPause = HTMLMediaElement.prototype.pause;
  const originalLoad = HTMLMediaElement.prototype.load;

  beforeEach(() => {
    vi.useFakeTimers();
    HTMLMediaElement.prototype.canPlayType = vi.fn((): CanPlayTypeResult => 'maybe');
    HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
    HTMLMediaElement.prototype.pause = vi.fn();
    HTMLMediaElement.prototype.load = vi.fn();
  });

  afterEach(() => {
    HTMLMediaElement.prototype.canPlayType = originalCanPlayType;
    HTMLMediaElement.prototype.play = originalPlay;
    HTMLMediaElement.prototype.pause = originalPause;
    HTMLMediaElement.prototype.load = originalLoad;
    document.querySelectorAll('[data-startup-logo-target]').forEach((el) => el.remove());
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  function renderTarget(rect = { left: 20, top: 21, width: 40, height: 40 }) {
    const target = document.createElement('div');
    target.dataset.startupLogoTarget = '';
    target.dataset.startupLogoKind = 'brandmark';
    const image = document.createElement('img');
    image.src = '/branding/kitchen-ledger-app-icon.png';
    target.appendChild(image);
    document.body.appendChild(target);
    mockRect(target, rect);
    return target;
  }

  it('plays the full video, holds the centered logo, then flies to the exact navbar rect', () => {
    const target = renderTarget();
    const onDone = vi.fn();
    const { container } = render(
      <StartupIntro ready={true} reducedMotion={false} onTransitionEnd={onDone} />
    );

    const root = container.querySelector('.startup-intro') as HTMLElement;
    const video = container.querySelector('video') as HTMLVideoElement;
    expect(root.dataset.phase).toBe('video');
    expect(video).toBeInTheDocument();
    expect(video.getAttribute('src')).toBe('/branding/kitchen-ledger-intro-alpha.webm');
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);

    fireEvent.ended(video);
    expect(root.dataset.phase).toBe('hold');
    expect(container.querySelector('video')).not.toBeInTheDocument();
    const holdLogo = container.querySelector('#startup-hold-logo') as HTMLElement;
    expect(holdLogo).toBeInTheDocument();
    mockRect(holdLogo, { left: 352, top: 227, width: 320, height: 314.69 });

    act(() => {
      vi.advanceTimersByTime(1399);
    });
    expect(root.dataset.phase).toBe('hold');
    expect(onDone).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(root.dataset.phase).toBe('flight');
    expect(root).toHaveClass('is-transitioning');
    expect(target.style.visibility).toBe('hidden');

    const flying = container.querySelector('.startup-flight-logo') as HTMLElement;
    expect(flying).toBeInTheDocument();
    // Start transform matches the centered hold logo and ends at the target rect.
    expect(flying.style.left).toBe('20px');
    expect(flying.style.top).toBe('21px');
    expect(flying.style.width).toBe('40px');
    expect(flying.style.height).toBe('40px');
    expect(flying.style.transform).toContain('translate(472px, 343.345');
    expect(flying.style.transform).toContain('scale(8, 7.86725)');
    expect(flying.querySelector('.startup-flight-target')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(20);
    });
    expect(flying).toHaveClass('is-flying');
    expect(flying.style.transform).toMatch(/translate\(0px(?:, 0px)?\) scale\(1(?:, 1)?\)/);

    fireEvent.transitionEnd(flying, { propertyName: 'transform' });
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(target.style.visibility).toBe('');

    // Duplicate events/timers must not dismiss twice.
    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('still attempts both bundled videos when Android reports unknown codec support', () => {
    HTMLMediaElement.prototype.canPlayType = vi.fn((): CanPlayTypeResult => '');
    const onDone = vi.fn();
    const { container } = render(
      <StartupIntro ready={true} reducedMotion={false} onTransitionEnd={onDone} />
    );
    const video = container.querySelector('video') as HTMLVideoElement;
    expect(video).toBeInTheDocument();
    expect(video.getAttribute('src')).toBe('/branding/kitchen-ledger-intro-alpha.webm');

    fireEvent.error(video);
    expect(video.getAttribute('src')).toBe('/branding/kitchen-ledger-intro-alpha.mp4');
    expect(container.querySelector('#startup-hold-logo')).not.toBeInTheDocument();
  });

  it('waits for app readiness after the video hold before starting the flight', () => {
    renderTarget();
    const onDone = vi.fn();
    const { container, rerender } = render(
      <StartupIntro ready={false} reducedMotion={false} onTransitionEnd={onDone} />
    );
    fireEvent.ended(container.querySelector('video') as HTMLVideoElement);
    mockRect(container.querySelector('#startup-hold-logo') as HTMLElement, {
      left: 352,
      top: 227,
      width: 320,
      height: 314.69,
    });

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(container.querySelector('.startup-intro')?.getAttribute('data-phase')).toBe('hold');
    expect(container.querySelector('.startup-flight-logo')).not.toBeInTheDocument();

    rerender(
      <StartupIntro ready={true} reducedMotion={false} onTransitionEnd={onDone} />
    );
    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(container.querySelector('.startup-intro')?.getAttribute('data-phase')).toBe('flight');
  });

  it('falls back to the logo hold when video playback fails, and finishes without transitionend', async () => {
    HTMLMediaElement.prototype.play = vi.fn(() => Promise.reject(new Error('blocked')));
    const onDone = vi.fn();
    const { container } = render(
      <StartupIntro ready={true} reducedMotion={false} onTransitionEnd={onDone} />
    );

    // Let the rejected play promise settle.
    await act(async () => {
      await Promise.resolve();
    });
    const root = container.querySelector('.startup-intro') as HTMLElement;
    expect(root.dataset.phase).toBe('hold');
    expect(container.querySelector('#startup-hold-logo')).toBeInTheDocument();
    expect(container.querySelector('.startup-flight-logo')).not.toBeInTheDocument();

    mockRect(container.querySelector('#startup-hold-logo') as HTMLElement, {
      left: 352,
      top: 227,
      width: 320,
      height: 314.69,
    });
    act(() => {
      vi.advanceTimersByTime(1400);
    });
    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(root.dataset.phase).toBe('flight');
    expect(root).toHaveClass('is-leaving');
    expect(root).toHaveClass('is-transitioning');

    act(() => {
      vi.advanceTimersByTime(450);
    });
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('uses the black-matted MP4 fallback when WebM VP9 alpha is unavailable', () => {
    HTMLMediaElement.prototype.canPlayType = vi.fn((type: string): CanPlayTypeResult =>
      type.startsWith('video/mp4') ? 'maybe' : ''
    );
    const onDone = vi.fn();
    const { container } = render(
      <StartupIntro ready={true} reducedMotion={false} onTransitionEnd={onDone} />
    );
    const video = container.querySelector('video') as HTMLVideoElement;
    expect(video).toBeInTheDocument();
    expect(video.getAttribute('src')).toBe('/branding/kitchen-ledger-intro-alpha.mp4');
    expect(container.querySelector('.startup-intro')?.getAttribute('data-phase')).toBe('video');
  });

  it('falls back from a WebM error to the MP4 source, then safely to the logo hold', () => {
    const onDone = vi.fn();
    const { container } = render(
      <StartupIntro ready={true} reducedMotion={false} onTransitionEnd={onDone} />
    );
    const root = container.querySelector('.startup-intro') as HTMLElement;
    const video = container.querySelector('video') as HTMLVideoElement;
    expect(video.getAttribute('src')).toBe('/branding/kitchen-ledger-intro-alpha.webm');
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1);

    fireEvent.error(video);
    expect(root.dataset.phase).toBe('video');
    expect(video.getAttribute('src')).toBe('/branding/kitchen-ledger-intro-alpha.mp4');
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2);

    fireEvent.error(video);
    expect(root.dataset.phase).toBe('hold');
    expect(container.querySelector('video')).not.toBeInTheDocument();
    expect(container.querySelector('#startup-hold-logo')).toBeInTheDocument();
  });

  it('advances through fallback and hold when video events never arrive', () => {
    const onDone = vi.fn();
    const { container } = render(
      <StartupIntro ready={true} reducedMotion={false} onTransitionEnd={onDone} />
    );
    const root = container.querySelector('.startup-intro') as HTMLElement;

    act(() => {
      vi.advanceTimersByTime(4000);
    });
    const video = container.querySelector('video') as HTMLVideoElement;
    expect(root.dataset.phase).toBe('video');
    expect(video.getAttribute('src')).toBe('/branding/kitchen-ledger-intro-alpha.mp4');

    act(() => {
      vi.advanceTimersByTime(4000);
    });
    expect(root.dataset.phase).toBe('hold');
    expect(container.querySelector('#startup-hold-logo')).toBeInTheDocument();
  });

  it('finishes the video when timeupdate reaches the end even if ended never fires', () => {
    const onDone = vi.fn();
    const { container } = render(
      <StartupIntro ready={true} reducedMotion={false} onTransitionEnd={onDone} />
    );
    const root = container.querySelector('.startup-intro') as HTMLElement;
    const video = container.querySelector('video') as HTMLVideoElement;
    Object.defineProperty(video, 'duration', { configurable: true, value: 8 });
    video.currentTime = 7.95;

    fireEvent.timeUpdate(video);
    expect(root.dataset.phase).toBe('hold');
    expect(container.querySelector('#startup-hold-logo')).toBeInTheDocument();
  });

  it('remounts on refresh and replays the complete animation each time', () => {
    const firstDone = vi.fn();
    const first = render(
      <StartupIntro ready={true} reducedMotion={false} onTransitionEnd={firstDone} />
    );
    const firstRoot = first.container.querySelector('.startup-intro') as HTMLElement;
    expect(firstRoot.dataset.phase).toBe('video');
    fireEvent.ended(first.container.querySelector('video') as HTMLVideoElement);
    expect(firstRoot.dataset.phase).toBe('hold');
    act(() => {
      vi.advanceTimersByTime(1400);
    });
    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(firstRoot.dataset.phase).toBe('flight');
    act(() => {
      vi.advanceTimersByTime(450);
    });
    expect(firstDone).toHaveBeenCalledTimes(1);
    first.unmount();

    const secondDone = vi.fn();
    const second = render(
      <StartupIntro ready={true} reducedMotion={false} onTransitionEnd={secondDone} />
    );
    const secondRoot = second.container.querySelector('.startup-intro') as HTMLElement;
    const secondVideo = second.container.querySelector('video') as HTMLVideoElement;
    expect(secondRoot.dataset.phase).toBe('video');
    expect(secondVideo.getAttribute('src')).toBe('/branding/kitchen-ledger-intro-alpha.webm');
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2);

    fireEvent.ended(secondVideo);
    expect(secondRoot.dataset.phase).toBe('hold');
  });

  it('does not stay on the splash when startup readiness never arrives', () => {
    renderTarget();
    const onDone = vi.fn();
    const { container } = render(
      <StartupIntro ready={false} reducedMotion={false} onTransitionEnd={onDone} />
    );
    const root = container.querySelector('.startup-intro') as HTMLElement;
    fireEvent.ended(container.querySelector('video') as HTMLVideoElement);
    mockRect(container.querySelector('#startup-hold-logo') as HTMLElement, {
      left: 352,
      top: 227,
      width: 320,
      height: 314.69,
    });
    act(() => {
      vi.advanceTimersByTime(1400);
    });
    expect(root.dataset.phase).toBe('hold');

    act(() => {
      vi.advanceTimersByTime(8000);
    });
    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(root.dataset.phase).toBe('flight');

    act(() => {
      vi.advanceTimersByTime(1250);
    });
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('keeps the first-frame placeholder hidden after the splash unmounts', () => {
    const placeholder = document.createElement('div');
    placeholder.id = 'startup-placeholder';
    document.body.appendChild(placeholder);

    const rendered = render(
      <StartupIntro ready={true} reducedMotion={true} onTransitionEnd={vi.fn()} />
    );
    expect(placeholder).toHaveAttribute('hidden');

    rendered.unmount();
    expect(placeholder).toHaveAttribute('hidden');
    placeholder.remove();
  });

  it('skips video and flight for reduced motion, dismissing once the app is ready', () => {
    const onDone = vi.fn();
    const { container, rerender } = render(
      <StartupIntro ready={false} reducedMotion={true} onTransitionEnd={onDone} />
    );
    const root = container.querySelector('.startup-intro') as HTMLElement;
    expect(root.dataset.phase).toBe('still');
    expect(container.querySelector('video')).not.toBeInTheDocument();
    expect(container.querySelector('#startup-hold-logo')).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();

    rerender(<StartupIntro ready={true} reducedMotion={true} onTransitionEnd={onDone} />);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(container.querySelector('.startup-flight-logo')).not.toBeInTheDocument();
  });

  it('fades out safely when no visible navbar logo is available', () => {
    const onDone = vi.fn();
    const { container } = render(
      <StartupIntro ready={true} reducedMotion={false} onTransitionEnd={onDone} />
    );
    fireEvent.ended(container.querySelector('video') as HTMLVideoElement);
    mockRect(container.querySelector('#startup-hold-logo') as HTMLElement, {
      left: 352,
      top: 227,
      width: 320,
      height: 314.69,
    });
    act(() => {
      vi.advanceTimersByTime(1400);
    });
    act(() => {
      vi.advanceTimersByTime(0);
    });
    const root = container.querySelector('.startup-intro') as HTMLElement;
    expect(root.dataset.phase).toBe('flight');
    expect(root).toHaveClass('is-leaving');
    expect(container.querySelector('.startup-flight-logo')).not.toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(450);
    });
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
