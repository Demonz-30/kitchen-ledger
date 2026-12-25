import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

interface StartupIntroProps {
  visible?: boolean;
  ready?: boolean;
  reducedMotion: boolean;
  onTransitionEnd: () => void;
}

type Stage = 'video' | 'hold' | 'flight';
type EffectiveStage = Stage | 'still';

interface FlightGeometry {
  left: number;
  top: number;
  width: number;
  height: number;
  dx: number;
  dy: number;
  sx: number;
  sy: number;
  kind: 'brandmark' | 'image';
  imgSrc: string;
}

const INTRO_VIDEO_ALPHA = '/branding/kitchen-ledger-intro-alpha.webm';
const INTRO_VIDEO_FALLBACK = '/branding/kitchen-ledger-intro-alpha.mp4';
const FULL_LOGO = '/branding/kitchen-ledger-logo-transparent.png';
const LOGO_NATURAL_WIDTH = 784;
const LOGO_NATURAL_HEIGHT = 771;
const LOGO_HOLD_MS = 1400;
const FLIGHT_MS = 900;
const VIDEO_START_TIMEOUT_MS = 4000;
const VIDEO_STALL_TIMEOUT_MS = 4000;
const VIDEO_FAILSAFE_MS = 15000;
const READY_WAIT_FAILSAFE_MS = 8000;
const LEAVE_FALLBACK_MS = 450;

function getIntroVideoSources(): string[] {
  if (typeof document === 'undefined') return [];
  const video = document.createElement('video');
  const sources: string[] = [];
  // Android WebView can return an empty canPlayType result for local codecs it can
  // actually decode. Keep both known-good assets in the retry chain; the media
  // error event is the authoritative capability check.
  const webmSupported = video.canPlayType('video/webm; codecs="vp9"') !== '';
  const mp4Supported = video.canPlayType('video/mp4') !== '';
  if (webmSupported) sources.push(INTRO_VIDEO_ALPHA);
  if (mp4Supported) sources.push(INTRO_VIDEO_FALLBACK);
  if (!sources.includes(INTRO_VIDEO_ALPHA)) sources.push(INTRO_VIDEO_ALPHA);
  if (!sources.includes(INTRO_VIDEO_FALLBACK)) sources.push(INTRO_VIDEO_FALLBACK);
  return sources;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function nextFrame(callback: FrameRequestCallback): number {
  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    return window.requestAnimationFrame(callback);
  }
  return window.setTimeout(() => callback(performance.now()), 16);
}

function cancelFrame(id: number): void {
  if (typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
    window.cancelAnimationFrame(id);
    return;
  }
  window.clearTimeout(id);
}

function measureHoldLogo(): {
  left: number;
  top: number;
  width: number;
  height: number;
} | null {
  if (typeof window === 'undefined') return null;
  const element = document.getElementById('startup-hold-logo');
  const rect = element?.getBoundingClientRect();
  if (rect && rect.width > 0 && rect.height > 0) {
    return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
  }
  const width = Math.min(window.innerWidth * 0.7, 320);
  const height = width * (LOGO_NATURAL_HEIGHT / LOGO_NATURAL_WIDTH);
  return {
    left: (window.innerWidth - width) / 2,
    top: (window.innerHeight - height) / 2,
    width,
    height,
  };
}

export function StartupIntro({
  visible = true,
  ready = false,
  reducedMotion,
  onTransitionEnd,
}: StartupIntroProps) {
  const leaving = visible === false;
  const systemReducedMotion = prefersReducedMotion();
  const motionDisabled = reducedMotion || systemReducedMotion;
  const videoRef = useRef<HTMLVideoElement>(null);
  const flyingRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLElement | null>(null);
  const targetPreviousVisibilityRef = useRef('');
  const finishedRef = useRef(false);

  const [videoSources] = useState<string[]>(getIntroVideoSources);
  const [videoFailed, setVideoFailed] = useState(false);
  const [stage, setStage] = useState<Stage>(() => {
    if (motionDisabled) return 'hold';
    return videoSources.length > 0 ? 'video' : 'hold';
  });
  const [holdDone, setHoldDone] = useState(false);
  const [readinessTimedOut, setReadinessTimedOut] = useState(false);
  const [geometry, setGeometry] = useState<FlightGeometry | null>(null);
  const [flightActive, setFlightActive] = useState(false);

  const effectiveStage: EffectiveStage = motionDisabled ? 'still' : stage;
  const showVideo = effectiveStage === 'video' && !videoFailed && videoSources.length > 0;
  const isLeaving = leaving || (effectiveStage === 'flight' && !geometry);

  useLayoutEffect(() => {
    const bootstrap = document.getElementById('startup-bootstrap-video');
    const intro = document.querySelector('.startup-intro');
    if (bootstrap instanceof HTMLVideoElement && intro && bootstrap.parentElement !== intro) {
      videoRef.current = bootstrap;
      bootstrap.classList.add('is-adopted');
      intro.appendChild(bootstrap);
    }
  }, []);

  // Remove the static HTML placeholder only after this overlay exists, so a slow Android
  // WebView never exposes an empty frame between native startup and React initialization.
  useEffect(() => {
    const placeholder = document.getElementById('startup-placeholder');
    if (placeholder) placeholder.setAttribute('hidden', '');
    return () => placeholder?.setAttribute('hidden', '');
  }, []);

  const restoreTarget = useCallback(() => {
    const target = targetRef.current;
    if (!target) return;
    target.style.visibility = targetPreviousVisibilityRef.current;
    targetRef.current = null;
  }, []);

  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    restoreTarget();
    onTransitionEnd();
  }, [onTransitionEnd, restoreTarget]);

  // Legacy/fallback path: if the overlay is explicitly hidden, dismiss even without transitionend.
  useEffect(() => {
    if (!leaving) return;
    const timeout = window.setTimeout(finish, LEAVE_FALLBACK_MS);
    return () => window.clearTimeout(timeout);
  }, [finish, leaving]);

  // Restore the navbar logo visibility if the intro unmounts mid-flight.
  useEffect(() => restoreTarget, [restoreTarget]);

  // Preload the centered logo during the video so the handoff never flashes an empty frame.
  useEffect(() => {
    const image = new Image();
    image.src = FULL_LOGO;
    if (typeof image.decode === 'function') {
      void image.decode().catch(() => undefined);
    }
  }, []);

  // Play the full intro video once on launch, retrying the fallback source on media failures.
  useEffect(() => {
    const bootstrap = document.getElementById('startup-bootstrap-video');
    if (!videoRef.current && bootstrap instanceof HTMLVideoElement) {
      videoRef.current = bootstrap;
    }
    const video = videoRef.current;
    if (leaving || effectiveStage !== 'video' || !showVideo || !video) {
      try {
        video?.pause();
      } catch {
        // Ignore media elements that cannot be paused yet.
      }
      if (video && bootstrap) video.style.display = 'none';
      return;
    }

    if (bootstrap) video.style.display = 'block';

    const sources = videoSources;

    let cancelled = false;
    let sourceIndex = 0;
    let attemptId = 0;
    let sourceCleanup: (() => void) | null = null;

    const setHold = () => {
      if (cancelled) return;
      if (bootstrap) video.style.display = 'none';
      setVideoFailed(true);
      setStage('hold');
    };

    const finishVideo = () => {
      if (cancelled) return;
      if (bootstrap) video.style.display = 'none';
      setStage('hold');
    };

    const dropAttempt = () => {
      sourceCleanup?.();
      sourceCleanup = null;
    };

    const failSource = () => {
      if (cancelled) return;
      dropAttempt();
      if (sourceIndex + 1 < sources.length) {
        sourceIndex += 1;
        loadSource(video);
      } else {
        setHold();
      }
    };

    function loadSource(media: HTMLVideoElement): void {
      if (cancelled) return;
      const id = ++attemptId;
      const src = sources[sourceIndex];
      let started = false;
      let startTimer = 0;
      let stallTimer = 0;

      const isCurrent = () => !cancelled && id === attemptId;

      const clearTimers = () => {
        if (startTimer) window.clearTimeout(startTimer);
        if (stallTimer) window.clearTimeout(stallTimer);
        startTimer = 0;
        stallTimer = 0;
      };

      const armStall = () => {
        if (!isCurrent()) return;
        if (stallTimer) window.clearTimeout(stallTimer);
        stallTimer = window.setTimeout(() => {
          if (isCurrent()) failSource();
        }, VIDEO_STALL_TIMEOUT_MS);
      };

      const fail = () => {
        if (!isCurrent()) return;
        cleanup();
        failSource();
      };

      const onPlaying = () => {
        if (!isCurrent()) return;
        started = true;
        if (startTimer) window.clearTimeout(startTimer);
        startTimer = 0;
        armStall();
      };

      const onTimeUpdate = () => {
        if (!isCurrent()) return;
        if (!started) {
          started = true;
          if (startTimer) window.clearTimeout(startTimer);
          startTimer = 0;
        }
        // Some browsers can miss the final ended event; finish once playback reaches the end.
        const duration = media.duration;
        const reachedEnd =
          media.ended ||
          (Number.isFinite(duration) &&
            duration > 0 &&
            media.currentTime >= duration - 0.08);
        if (reachedEnd) {
          cleanup();
          finishVideo();
          return;
        }
        if (media.currentTime > 0.05) armStall();
      };

      const onEnded = () => {
        if (!isCurrent()) return;
        cleanup();
        finishVideo();
      };

      const onError = () => {
        if (!isCurrent()) return;
        fail();
      };

      const onStalled = () => {
        if (!isCurrent()) return;
        if (started) armStall();
      };

      const cleanup = () => {
        // Invalidate this attempt so late events and promise settlements are ignored.
        attemptId += 1;
        media.removeEventListener('ended', onEnded);
        media.removeEventListener('error', onError);
        media.removeEventListener('playing', onPlaying);
        media.removeEventListener('timeupdate', onTimeUpdate);
        media.removeEventListener('stalled', onStalled);
        clearTimers();
        if (sourceCleanup === cleanup) sourceCleanup = null;
      };

      sourceCleanup = cleanup;
      media.addEventListener('ended', onEnded);
      media.addEventListener('error', onError);
      media.addEventListener('playing', onPlaying);
      media.addEventListener('timeupdate', onTimeUpdate);
      media.addEventListener('stalled', onStalled);

      const currentSource = media.currentSrc || media.getAttribute('src') || '';
      const bootstrapAlreadyPlaying =
        media.id === 'startup-bootstrap-video' &&
        media.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
        !media.paused &&
        (currentSource === src || currentSource.endsWith(src));

      // React adopts the already-playing HTML bootstrap video; it must not restart it.
      if (bootstrapAlreadyPlaying) {
        started = true;
        armStall();
        return;
      }

      startTimer = window.setTimeout(() => {
        if (isCurrent()) failSource();
      }, VIDEO_START_TIMEOUT_MS);

      try {
        media.pause();
      } catch {
        // Ignore pause failures before the source is ready.
      }

      try {
        media.muted = true;
        media.defaultMuted = true;
        media.playsInline = true;
        media.setAttribute('playsinline', '');
        media.setAttribute('webkit-playsinline', '');
        media.setAttribute('src', src);
        media.load();
        try {
          media.currentTime = 0;
        } catch {
          // Some browsers reject seeking before metadata loads.
        }
        const playRequest = media.play();
        if (playRequest && typeof playRequest.catch === 'function') {
          playRequest.catch((error: unknown) => {
            if (!isCurrent()) return;
            const name =
              error && typeof error === 'object' && 'name' in error
                ? String((error as { name?: unknown }).name)
                : '';
            if (name === 'NotSupportedError' || name === 'TypeError') {
              fail();
            } else {
              // Autoplay rejection or unknown playback error: skip to the safe logo hold.
              cleanup();
              setHold();
            }
          });
        }
      } catch (error) {
        if (!isCurrent()) return;
        const name =
          error && typeof error === 'object' && 'name' in error
            ? String((error as { name?: unknown }).name)
            : '';
        if (name === 'NotSupportedError' || name === 'TypeError') {
          fail();
        } else {
          cleanup();
          setHold();
        }
      }
    }

    const absoluteTimer = window.setTimeout(() => {
      if (cancelled) return;
      dropAttempt();
      setHold();
    }, VIDEO_FAILSAFE_MS);

    loadSource(video);

    return () => {
      cancelled = true;
      attemptId += 1;
      window.clearTimeout(absoluteTimer);
      dropAttempt();
      try {
        video.pause();
      } catch {
        // Ignore teardown errors.
      }
    };
  }, [effectiveStage, leaving, showVideo, videoSources]);

  // After the video (or fallback logo) show the centered logo, then hold it for 1-2 seconds.
  useEffect(() => {
    if (leaving || effectiveStage !== 'hold') return;
    const timer = window.setTimeout(() => setHoldDone(true), LOGO_HOLD_MS);
    return () => window.clearTimeout(timer);
  }, [effectiveStage, leaving]);

  // Failsafe: never wait forever for app readiness after the logo hold completes.
  useEffect(() => {
    if (leaving || effectiveStage !== 'hold' || !holdDone || ready) return;
    const timer = window.setTimeout(() => setReadinessTimedOut(true), READY_WAIT_FAILSAFE_MS);
    return () => window.clearTimeout(timer);
  }, [effectiveStage, holdDone, leaving, ready]);

  // Reduced motion: keep the static logo until the app is ready, then dismiss without animation.
  useEffect(() => {
    if (leaving || effectiveStage !== 'still' || !ready) return;
    finish();
  }, [effectiveStage, finish, leaving, ready]);

  // Wait for both the logo hold and app readiness, then measure the navbar target for a FLIP transition.
  useEffect(() => {
    if (leaving || effectiveStage !== 'hold' || !holdDone || (!ready && !readinessTimedOut)) {
      return;
    }
    let cancelled = false;

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const target = document.querySelector<HTMLElement>('[data-startup-logo-target]');
      const targetRect = target?.getBoundingClientRect();
      const targetImage = target
        ? target.tagName === 'IMG'
          ? target
          : target.querySelector('img')
        : null;
      const source = measureHoldLogo();
      const targetVisible =
        target && targetRect && targetRect.width > 0 && targetRect.height > 0;
      const targetRenderable = targetVisible && targetImage && source;

      if (target && targetRect && targetRenderable) {
        targetPreviousVisibilityRef.current = target.style.visibility;
        target.style.visibility = 'hidden';
        targetRef.current = target;

        const targetCenterX = targetRect.left + targetRect.width / 2;
        const targetCenterY = targetRect.top + targetRect.height / 2;
        const sourceCenterX = source.left + source.width / 2;
        const sourceCenterY = source.top + source.height / 2;
        const kind =
          target.dataset.startupLogoKind === 'image' ? 'image' : 'brandmark';
        const imgSrc =
          targetImage.getAttribute('src') ||
          (targetImage instanceof HTMLImageElement ? targetImage.src : '');

        setGeometry({
          left: targetRect.left,
          top: targetRect.top,
          width: targetRect.width,
          height: targetRect.height,
          dx: sourceCenterX - targetCenterX,
          dy: sourceCenterY - targetCenterY,
          sx: source.width / targetRect.width,
          sy: source.height / targetRect.height,
          kind,
          imgSrc,
        });
      } else {
        setGeometry(null);
      }
      setStage('flight');
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [effectiveStage, holdDone, leaving, readinessTimedOut, ready]);

  // Animate the measured logo to the navbar target and finish even if transitionend is skipped.
  useEffect(() => {
    if (leaving || effectiveStage !== 'flight') return;

    if (!geometry) {
      const timeout = window.setTimeout(finish, LEAVE_FALLBACK_MS);
      return () => window.clearTimeout(timeout);
    }

    const flying = flyingRef.current;
    if (flying) {
      // Flush the initial transform so the CSS transition reliably starts from it.
      void flying.offsetWidth;
    }
    let frame = nextFrame(() => setFlightActive(true));
    const fallback = window.setTimeout(finish, FLIGHT_MS + 350);

    return () => {
      cancelFrame(frame);
      frame = 0;
      window.clearTimeout(fallback);
    };
  }, [effectiveStage, finish, geometry, leaving]);

  return (
    <div
      className={`startup-intro${effectiveStage === 'flight' ? ' is-transitioning' : ''}${
        isLeaving ? ' is-leaving' : ''
      }`}
      data-phase={effectiveStage}
      aria-hidden="true"
      onTransitionEnd={(event) => {
        if (
          event.target === event.currentTarget &&
          event.propertyName === 'opacity' &&
          (leaving || (effectiveStage === 'flight' && !geometry))
        ) {
          finish();
        }
      }}
    >
      {showVideo && !document.getElementById('startup-bootstrap-video') && (
        <video
          ref={videoRef}
          className="startup-intro-video"
          muted
          playsInline
          preload="auto"
          poster={FULL_LOGO}
        />
      )}

      {!showVideo &&
        (effectiveStage === 'still' || effectiveStage === 'hold' || leaving) && (
          <img
            id="startup-hold-logo"
            className="startup-intro-logo"
            src={FULL_LOGO}
            alt=""
          />
        )}

      {effectiveStage === 'flight' && geometry && (
        <div
          ref={flyingRef}
          className={`startup-flight-logo${flightActive ? ' is-flying' : ''}`}
          style={{
            left: geometry.left,
            top: geometry.top,
            width: geometry.width,
            height: geometry.height,
            transform: flightActive
              ? 'translate(0px, 0px) scale(1, 1)'
              : `translate(${geometry.dx}px, ${geometry.dy}px) scale(${geometry.sx}, ${geometry.sy})`,
          }}
          onTransitionEnd={(event) => {
            if (event.target === event.currentTarget && event.propertyName === 'transform') {
              finish();
            }
          }}
        >
          {geometry.kind === 'image' ? (
            <img
              className="brandmark-img startup-flight-target"
              src={geometry.imgSrc}
              alt=""
            />
          ) : (
            <div className="brandmark startup-flight-target">
              <img className="brandmark-symbol" src={geometry.imgSrc} alt="" />
            </div>
          )}
          <img className="startup-flight-full-logo" src={FULL_LOGO} alt="" />
        </div>
      )}
    </div>
  );
}
