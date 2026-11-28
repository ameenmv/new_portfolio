import gsap from "gsap";

/**
 * Polaroid → project hero.
 * A copy of the clicked photo lifts off the wall, grows to the middle of the screen while the
 * home page fades out, then lands exactly on the cover image of the project page.
 */

const LIFT_DURATION = 0.6;
const LAND_DURATION = 0.65;
const GIVE_UP_AFTER = 4000; // the project never showed a cover: just fade the copy out

let overlay: HTMLElement | null = null;
let lifted: Promise<void> | null = null;
let giveUpTimer: ReturnType<typeof setTimeout> | null = null;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const cleanup = () => {
  if (giveUpTimer) clearTimeout(giveUpTimer);
  giveUpTimer = null;
  overlay?.remove();
  overlay = null;
  lifted = null;
};

const fadeOut = () => {
  if (!overlay) return;
  gsap.to(overlay, { opacity: 0, duration: 0.25, onComplete: cleanup });
};

/** Starts the zoom from the photo that was clicked. */
const start = (photo: HTMLElement, src: string) => {
  if (reducedMotion()) return;
  cleanup();

  const rect = photo.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  overlay = document.createElement("div");
  overlay.className = "photo-zoom";
  overlay.setAttribute("aria-hidden", "true");
  const img = document.createElement("img");
  img.src = src;
  img.alt = "";
  overlay.appendChild(img);
  Object.assign(overlay.style, {
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
  });
  document.body.appendChild(overlay);

  // lifted, straightened and centred while the home page fades out
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const width = Math.min(vw * 0.86, 1100);
  const height = Math.min(width * (rect.height / rect.width), vh * 0.7);
  const fitWidth = height * (rect.width / rect.height);

  lifted = new Promise((resolve) => {
    gsap
      .timeline({ onComplete: resolve })
      .fromTo(overlay, { rotation: -3, boxShadow: "0 6px 14px rgba(45,42,36,.25)" }, { rotation: 0, duration: LIFT_DURATION * 0.4, ease: "power2.out" }, 0)
      .to(
        overlay,
        {
          left: (vw - fitWidth) / 2,
          top: (vh - height) / 2,
          width: fitWidth,
          height,
          boxShadow: "0 30px 70px rgba(45,42,36,.35)",
          duration: LIFT_DURATION,
          ease: "power3.inOut",
        },
        0,
      );
  });

  giveUpTimer = setTimeout(fadeOut, GIVE_UP_AFTER);
};

const imageReady = (el: HTMLElement) => {
  const img = el.querySelector("img");
  if (!img || img.complete) return Promise.resolve();
  return new Promise<void>((resolve) => {
    img.addEventListener("load", () => resolve(), { once: true });
    img.addEventListener("error", () => resolve(), { once: true });
  });
};

/** Lands the copy on the project's cover, then hands over to the real image. */
const land = async (target: HTMLElement) => {
  if (!overlay || !lifted) return;
  const current = overlay;
  target.style.opacity = "0";

  await Promise.all([lifted, imageReady(target)]);
  // wait for the project page to finish fading in so the cover is where it will stay
  await new Promise((resolve) => setTimeout(resolve, 120));
  if (overlay !== current) {
    target.style.opacity = "";
    return;
  }
  if (giveUpTimer) clearTimeout(giveUpTimer);

  const rect = target.getBoundingClientRect();
  const radius = getComputedStyle(target).borderRadius;
  gsap.to(current, {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
    borderRadius: radius,
    boxShadow: "0 10px 30px rgba(45,42,36,.18)",
    duration: LAND_DURATION,
    ease: "power3.inOut",
    onComplete: () => {
      target.style.opacity = "";
      gsap.to(current, { opacity: 0, duration: 0.2, onComplete: cleanup });
    },
  });
};

/** True while a zoom is waiting to land. */
const isActive = () => overlay !== null;

export const photoZoom = { start, land, isActive };
