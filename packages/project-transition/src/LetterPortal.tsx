import { useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { coverRect, fitPortalText, portalFontSize } from "./portalGeometry";
import "./letterPortal.css";

export type PortalFrame = {
  title: string;
  projectName: string;
  font: string;
  image: HTMLImageElement;
};

export type PortalDestination = {
  heading: HTMLElement | null;
  banner: HTMLElement | null;
};

const zoomEasing = "cubic-bezier(0.48, 0.08, 0.35, 0.96)";
const revealEasing = "cubic-bezier(0.32, 0.08, 0.22, 1)";
const titleHold = 360;
const zoomDuration = 860;
const revealDuration = 355;

export function LetterPortal({
  frame,
  destination,
  onPresented,
  onCovered,
  onUnsupported,
  onFinish,
}: {
  frame: PortalFrame;
  destination: PortalDestination | null;
  onPresented: () => void;
  onCovered: () => void;
  onUnsupported: () => void;
  onFinish: () => void;
}) {
  const clipId = useId();
  const layer = useRef<HTMLDivElement>(null);
  const cover = useRef<HTMLDivElement>(null);
  const aperture = useRef<HTMLDivElement>(null);
  const graphic = useRef<SVGSVGElement>(null);
  const lettering = useRef<SVGTextElement>(null);
  const artwork = useRef<SVGImageElement>(null);
  const tint = useRef<SVGRectElement>(null);
  const restorePageVisibility = useRef<(() => void) | null>(null);
  const [imageReady, setImageReady] = useState(false);

  useLayoutEffect(() => {
    if (!imageReady) return;
    const surface = layer.current!;
    const { width, height } = surface.getBoundingClientRect();
    const geometry = fitPortalText(frame.title, frame.font, width, height);
    if (!geometry) {
      onUnsupported();
      return;
    }

    const imageBounds = coverRect(width, height, frame.image);
    const image = artwork.current!;
    image.setAttribute("x", String(imageBounds.x));
    image.setAttribute("y", String(imageBounds.y));
    image.setAttribute("width", String(imageBounds.width));
    image.setAttribute("height", String(imageBounds.height));
    lettering.current!.setAttribute("transform", geometry.lettering);
    const mask = aperture.current!;
    const plane = graphic.current!;
    mask.style.transformOrigin = geometry.origin;
    plane.style.transformOrigin = geometry.origin;

    const page = document.getElementById("root");
    const previousVisibility = page?.style.visibility ?? "";
    const showPage = () => {
      if (page) page.style.visibility = previousVisibility;
    };
    restorePageVisibility.current = showPage;
    // Show the opaque backdrop and the already decoded, clipped image in the same paint.
    surface.dataset.portalPhase = "lettering";
    if (page) page.style.visibility = "hidden";

    const zoomOptions = {
      delay: titleHold,
      duration: zoomDuration,
      easing: zoomEasing,
      fill: "both",
    } as const;
    const zoom = mask.animate(geometry.camera, zoomOptions);
    const keepImageStill = plane.animate(geometry.image, zoomOptions);
    void Promise.all([zoom.ready, keepImageStill.ready]).then(() => {
      if (zoom.startTime !== null && keepImageStill.startTime !== zoom.startTime) {
        keepImageStill.startTime = zoom.startTime;
      }
    }, () => {});
    const tone = tint.current!.animate([{ opacity: 0.24 }, { opacity: 0 }], {
      delay: titleHold + 120,
      duration: 560,
      easing: "ease-in-out",
      fill: "both",
    });
    const arrival = () => {
      mask.style.clipPath = "none";
      zoom.cancel();
      keepImageStill.cancel();
      plane.style.removeProperty("transform-origin");
      surface.dataset.portalPhase = "covered";
      onCovered();
    };
    const resize = () => {
      if (Math.abs(surface.clientWidth - width) > 4 || Math.abs(surface.clientHeight - height) > 4) {
        onUnsupported();
      }
    };
    zoom.addEventListener("finish", arrival);
    window.addEventListener("resize", resize);
    onPresented();
    return () => {
      zoom.removeEventListener("finish", arrival);
      window.removeEventListener("resize", resize);
      zoom.cancel();
      keepImageStill.cancel();
      tone.cancel();
      showPage();
      restorePageVisibility.current = null;
    };
  }, [frame, imageReady, onCovered, onPresented, onUnsupported]);

  useLayoutEffect(() => {
    if (!destination) return;
    const surface = layer.current!;
    const pane = cover.current!;
    const plane = graphic.current!;
    const { width, height } = surface.getBoundingClientRect();
    const banner = destination.banner?.getBoundingClientRect();
    // On short viewports the image can settle below the fold without moving the page.
    const target = banner?.width && banner.height ? {
      left: banner.left,
      top: Math.min(banner.top, height + 4),
      width: banner.width,
      height: banner.height,
    } : { left: 0, top: height, width, height: 1 };

    const from = coverRect(width, height, frame.image);
    const to = coverRect(target.width, target.height, frame.image);
    const scale = to.width / from.width;
    const x = target.left + to.x - from.x * scale;
    const y = target.top + to.y - from.y * scale;
    const radius = destination.banner ? getComputedStyle(destination.banner).borderTopLeftRadius : "0px";
    const right = width - target.left - target.width;
    const bottom = height - target.top - target.height;
    const targetClip = `inset(${target.top}px ${right}px ${bottom}px ${target.left}px round ${radius})`;
    const transform = `translate(${x}px, ${y}px) scale(${scale})`;

    // The image is already opaque across the viewport. It exposes the new page
    // as its border moves into the banner, with a final blend inside that border.
    restorePageVisibility.current?.();
    surface.dataset.portalPhase = "reveal";
    const options = { duration: revealDuration, fill: "forwards" } as const;
    const border = pane.animate([
      { clipPath: "inset(0px 0px 0px 0px round 0px)", easing: revealEasing },
      { clipPath: targetClip, offset: 0.87 },
      { clipPath: targetClip },
    ], options);
    const movement = plane.animate([
      { transform: "translate(0px, 0px) scale(1)", easing: revealEasing },
      { transform, offset: 0.87 },
      { transform },
    ], options);
    const blend = pane.animate([
      { opacity: 1 },
      { opacity: 1, offset: 0.87 },
      { opacity: 0 },
    ], options);
    border.addEventListener("finish", onFinish);
    return () => {
      border.removeEventListener("finish", onFinish);
      border.cancel();
      movement.cancel();
      blend.cancel();
    };
  }, [destination, frame, onFinish]);

  return createPortal(
    <div className="letter-portal" ref={layer} data-portal-phase="preparing" data-lenis-prevent>
      <span className="letter-portal__status" role="status">Opening {frame.projectName}</span>
      <div className="letter-portal__cover" ref={cover} aria-hidden="true">
        <div className="letter-portal__aperture" ref={aperture} style={{ clipPath: `url("#${clipId}")` }}>
          <svg className="letter-portal__artwork" ref={graphic} width="100%" height="100%" focusable="false">
            <rect width="100%" height="100%" fill="var(--portal-background)" />
            <image
              ref={artwork}
              href={frame.image.src}
              width="100%"
              height="100%"
              onLoad={() => setImageReady(true)}
              onError={onUnsupported}
            />
            <rect ref={tint} width="100%" height="100%" fill="#F5F2EB" opacity="0.24" />
          </svg>
        </div>
        <svg className="letter-portal__definition" width="100%" height="100%" focusable="false">
          <defs>
            <clipPath id={clipId} clipPathUnits="userSpaceOnUse">
              <text ref={lettering} x="0" y="0" fontSize={portalFontSize} fontWeight="700" fontFamily={frame.font}>
                {frame.title}
              </text>
            </clipPath>
          </defs>
        </svg>
      </div>
    </div>,
    document.body,
  );
}
