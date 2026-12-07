import { useId, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { decodePortalImage, within } from "./portalAssets";
import { coverRect, fitPortalText } from "./portalGeometry";
import "./letterPortal.css";

export type PortalFrame = {
  title: string;
  projectName: string;
  font: string;
  displayFont: boolean;
  asset: string;
  image: HTMLImageElement;
};

export type PortalDestination = {
  heading: HTMLElement | null;
  banner: HTMLElement | null;
  asset?: string;
  imageUrl?: string;
};

const zoomEasing = "cubic-bezier(0.76, 0, 0.24, 1)";
const revealEasing = "cubic-bezier(0.22, 1, 0.36, 1)";

export function LetterPortal({
  frame,
  destination,
  onCovered,
  onUnsupported,
  onFinish,
}: {
  frame: PortalFrame;
  destination: PortalDestination | null;
  onCovered: () => void;
  onUnsupported: () => void;
  onFinish: () => void;
}) {
  const maskId = useId();
  const layer = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const media = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const tint = useRef<HTMLDivElement>(null);
  const stencil = useRef<HTMLDivElement>(null);
  const text = useRef<SVGTextElement>(null);
  const restorePageVisibility = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    const surface = layer.current!;
    const lettering = text.current!;
    const shade = stencil.current!;
    const picture = media.current!;
    const { width, height } = surface.getBoundingClientRect();
    const geometry = fitPortalText(lettering, width, height, frame.displayFont);
    if (!geometry) {
      onUnsupported();
      return;
    }

    lettering.setAttribute("transform", geometry.lettering);
    shade.style.transformOrigin = geometry.origin;
    const entranceDuration = 175;
    const zoomDelay = 320;
    const backgroundEntrance = backdrop.current!.animate(
      [{ opacity: 0 }, { opacity: 1 }], { duration: entranceDuration, easing: "ease-out", fill: "forwards" },
    );
    const page = document.getElementById("root");
    const pageVisibility = page?.style.visibility ?? "";
    const concealPage = () => {
      if (page) page.style.visibility = "hidden";
    };
    const showPage = () => {
      if (page) page.style.visibility = pageVisibility;
    };
    restorePageVisibility.current = showPage;
    // Once the backdrop is opaque, spare the browser from painting the outgoing page.
    backgroundEntrance.addEventListener("finish", concealPage);
    // The stencil becomes opaque before the image appears, keeping it inside the letters.
    const stencilEntrance = shade.animate(
      [{ opacity: 0 }, { opacity: 1 }],
      { duration: entranceDuration, easing: "steps(1, end)", fill: "both" },
    );
    const pictureEntrance = picture.animate(
      [{ opacity: 0 }, { opacity: 1 }], { duration: 140, delay: entranceDuration, easing: "ease-out", fill: "both" },
    );
    const tonalLift = tint.current!.animate(
      [{ opacity: 1 }, { opacity: 0 }],
      { duration: 380, delay: zoomDelay, easing: "ease-in-out", fill: "both" },
    );
    const zoom = shade.animate(
      geometry.camera,
      { duration: 790, delay: zoomDelay, easing: zoomEasing, fill: "both" },
    );
    const cover = () => {
      shade.style.visibility = "hidden";
      onCovered();
    };
    const resize = () => {
      if (Math.abs(surface.clientWidth - width) > 2 || Math.abs(surface.clientHeight - height) > 2) {
        onUnsupported();
      }
    };
    zoom.addEventListener("finish", cover);
    window.addEventListener("resize", resize);
    return () => {
      zoom.removeEventListener("finish", cover);
      backgroundEntrance.removeEventListener("finish", concealPage);
      showPage();
      restorePageVisibility.current = null;
      zoom.cancel();
      backgroundEntrance.cancel();
      stencilEntrance.cancel();
      pictureEntrance.cancel();
      tonalLift.cancel();
      window.removeEventListener("resize", resize);
    };
  }, [frame, onCovered, onUnsupported]);

  useLayoutEffect(() => {
    if (!destination) return;
    const surface = layer.current!;
    const cover = image.current!;
    const animations: Animation[] = [];
    let cancelled = false;

    const reveal = async () => {
      const { width, height } = surface.getBoundingClientRect();
      const { banner, asset, imageUrl } = destination;
      const rect = banner?.getBoundingClientRect();
      const bannerVisible = rect && rect.top < height - 48 && rect.bottom > 48;
      const sharesCover = bannerVisible && imageUrl && asset === frame.asset
        && (imageUrl === frame.image.src || await within(decodePortalImage(imageUrl), 120));
      if (cancelled) return;

      restorePageVisibility.current?.();
      const duration = 310;
      const options = { duration, easing: revealEasing, fill: "forwards" } as const;
      if (banner && sharesCover) {
        const target = banner.getBoundingClientRect();
        const from = coverRect(width, height, cover);
        const to = coverRect(target.width, target.height, cover);
        const scale = to.width / from.width;
        const x = target.left + to.x - from.x * scale;
        const y = target.top + to.y - from.y * scale;

        animations.push(cover.animate([
          { transform: "translate(0px, 0px) scale(1)" },
          { transform: `translate(${x}px, ${y}px) scale(${scale})` },
        ], options));
      }
      // Composite the whole overlay as one fade while the cover moves toward the banner.
      const exit = surface.animate([{ opacity: 1 }, { opacity: 0 }], options);
      animations.push(exit);
      exit.addEventListener("finish", onFinish);
    };

    void reveal();
    return () => {
      cancelled = true;
      animations.forEach((animation) => animation.cancel());
    };
  }, [destination, frame, onFinish]);

  return createPortal(
    <div className="letter-portal" ref={layer} data-lenis-prevent>
      <span className="letter-portal__status" role="status">Opening {frame.projectName}</span>
      <div className="letter-portal__backdrop" ref={backdrop} aria-hidden="true" />
      <div className="letter-portal__media" ref={media} aria-hidden="true">
        <img ref={image} src={frame.image.src} alt="" draggable="false" />
        <div className="letter-portal__tint" ref={tint} />
      </div>
      <div className="letter-portal__stencil" ref={stencil} aria-hidden="true">
        <svg width="100%" height="100%" focusable="false">
          <defs>
            <mask id={maskId} maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
              <rect width="100%" height="100%" fill="white" />
              <text ref={text} fontSize="200" fontWeight="700" fontFamily={frame.font} fill="black">
                {frame.title}
              </text>
            </mask>
          </defs>
          <rect width="100%" height="100%" fill="var(--portal-background)" mask={`url(#${maskId})`} />
        </svg>
      </div>
    </div>,
    document.body,
  );
}
