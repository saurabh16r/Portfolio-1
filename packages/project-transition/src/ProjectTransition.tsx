import {
  createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState,
  type ComponentProps, type MouseEvent, type ReactNode, type RefObject,
} from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { LetterPortal, type PortalDestination, type PortalFrame } from "./LetterPortal";
import { decodePortalImage, within } from "./portalAssets";
import { getPortalTitle, portalFontSize } from "./portalGeometry";

type PortalProject = {
  slug: string;
  title: string;
  portalTitle?: string;
  thumbnail?: string;
  image?: string;
  heroImage?: string;
};

type Navigation = {
  path: string;
  slug: string;
  sourceKey: string;
  timer: number;
  navigated: boolean;
  covered: boolean;
  destination?: PortalDestination;
};

type TransitionContext = {
  prepare: (project: PortalProject, element: HTMLAnchorElement) => void;
  start: (project: PortalProject, event: MouseEvent<HTMLAnchorElement>) => void;
  ready: (slug: string, destination: PortalDestination) => void;
  arrivalSlug: string | null;
};

const ProjectTransitionContext = createContext<TransitionContext | null>(null);
const motionPreference = "(prefers-reduced-motion: reduce)";
const defaultResetScroll = () => window.scrollTo({ top: 0, left: 0, behavior: "instant" });

function getPortalFont(link: HTMLAnchorElement) {
  const family = getComputedStyle(link).getPropertyValue("--app-font-display").trim();
  return family.split(",")[0] || "sans-serif";
}

function projectPath(slug: string) {
  return `/work/${encodeURIComponent(slug)}`;
}

export function ProjectTransitionProvider({
  children,
  prepareProject,
  imageUrl,
  resetScroll = defaultResetScroll,
}: {
  children: ReactNode;
  prepareProject: (slug: string) => void;
  imageUrl: (source: string, width: number) => string;
  resetScroll?: () => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const active = useRef<Navigation | null>(null);
  const router = useRef({ location, navigate });
  const [frame, setFrame] = useState<PortalFrame | null>(null);
  const [destination, setDestination] = useState<PortalDestination | null>(null);
  const [arrivalSlug, setArrivalSlug] = useState<string | null>(null);
  const [pendingFocus, setPendingFocus] = useState<{ heading: HTMLElement; path: string } | null>(null);
  const isVisible = frame !== null;

  const finish = useCallback((restoreFocus = true) => {
    const run = active.current;
    if (!run) return;
    window.clearTimeout(run.timer);
    active.current = null;
    setFrame(null);
    setDestination(null);
    setArrivalSlug(null);

    const heading = run.destination?.heading;
    if (restoreFocus && heading) {
      setPendingFocus({ heading, path: run.path });
    }
  }, []);

  const navigateToProject = useCallback((run: Navigation) => {
    if (active.current !== run || run.navigated) return;
    run.navigated = true;
    void router.current.navigate(run.path);
  }, []);

  const skipAnimation = useCallback(() => {
    const run = active.current;
    if (!run) return;
    run.covered = false;
    setFrame(null);
    setDestination(null);
    setArrivalSlug(null);
    navigateToProject(run);
    if (run.destination) finish();
  }, [finish, navigateToProject]);

  useLayoutEffect(() => {
    router.current = { location, navigate };
    const run = active.current;
    if (run && location.key !== run.sourceKey && (!run.navigated || location.pathname !== run.path)) {
      finish(false);
    }
  }, [location, navigate, finish]);

  useLayoutEffect(() => {
    if (!isVisible) return;
    const html = document.documentElement;
    const body = document.body;
    const root = document.getElementById("root");
    const htmlOverflow = html.style.overflow;
    const bodyOverflow = body.style.overflow;
    const wasInert = root?.inert ?? false;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    if (root) root.inert = true;
    return () => {
      html.style.overflow = htmlOverflow;
      body.style.overflow = bodyOverflow;
      if (root) root.inert = wasInert;
    };
  }, [isVisible]);

  useLayoutEffect(() => {
    if (isVisible || !pendingFocus) return;
    const { heading, path } = pendingFocus;
    if (!active.current && heading.isConnected && location.pathname === path) {
      heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
    }
    setPendingFocus(null);
  }, [isVisible, location.pathname, pendingFocus]);

  useEffect(() => {
    const onHistory = () => finish(false);
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") skipAnimation();
    };
    const preference = window.matchMedia(motionPreference);
    const onMotionChange = () => {
      if (preference.matches) skipAnimation();
    };
    window.addEventListener("popstate", onHistory);
    window.addEventListener("keydown", onEscape);
    preference.addEventListener("change", onMotionChange);
    return () => {
      window.removeEventListener("popstate", onHistory);
      window.removeEventListener("keydown", onEscape);
      preference.removeEventListener("change", onMotionChange);
      if (active.current) window.clearTimeout(active.current.timer);
      active.current = null;
    };
  }, [finish, skipAnimation]);

  const getAsset = useCallback((project: PortalProject) => {
    const source = project.thumbnail || project.image || project.heroImage;
    if (!source) return;
    const width = window.innerWidth <= 720 ? 960 : 1600;
    return imageUrl(source, width);
  }, [imageUrl]);

  const prepare = useCallback((project: PortalProject, element: HTMLAnchorElement) => {
    prepareProject(project.slug);
    if (window.matchMedia(motionPreference).matches) return;
    const asset = getAsset(project);
    if (asset) void decodePortalImage(asset);
    const title = getPortalTitle(project.title, project.portalTitle);
    if (title && document.fonts) {
      void document.fonts.load(`700 ${portalFontSize}px ${getPortalFont(element)}`, title).catch(() => {});
    }
  }, [getAsset, prepareProject]);

  const start = useCallback((project: PortalProject, event: MouseEvent<HTMLAnchorElement>) => {
    const path = projectPath(project.slug);
    if (!active.current && router.current.location.pathname === path) return;
    event.preventDefault();
    if (active.current) return;

    const run: Navigation = {
      path, slug: project.slug, sourceKey: router.current.location.key, timer: 0, navigated: false, covered: false,
    };
    active.current = run;
    run.timer = window.setTimeout(() => {
      navigateToProject(run);
      finish();
    }, 1000);
    prepareProject(project.slug);

    const asset = getAsset(project);
    const title = getPortalTitle(project.title, project.portalTitle);
    if (
      !title || !asset || !Element.prototype.animate
      || !window.CSS?.supports("clip-path", "url(#project-portal-mask)")
      || window.matchMedia(motionPreference).matches
    ) {
      navigateToProject(run);
      return;
    }

    const link = event.currentTarget;
    link.animate([{ opacity: 1 }, { opacity: 0.76, offset: 0.4 }, { opacity: 1 }], { duration: 145 });
    const font = getPortalFont(link);
    const fontReady = document.fonts?.load(`700 ${portalFontSize}px ${font}`, title) ?? Promise.resolve([]);
    void Promise.all([within(decodePortalImage(asset), 360), within(fontReady, 300)]).then(([image, fonts]) => {
      if (active.current !== run || run.navigated) return;
      if (image) {
        setFrame({
          title,
          projectName: project.title,
          font: fonts?.length ? font : "Arial, sans-serif",
          image,
        });
        window.clearTimeout(run.timer);
        run.timer = window.setTimeout(skipAnimation, 800);
      } else {
        navigateToProject(run);
      }
    });
  }, [finish, getAsset, navigateToProject, prepareProject, skipAnimation]);

  const presented = useCallback(() => {
    const run = active.current;
    if (!run || run.navigated) return;
    window.clearTimeout(run.timer);
    run.timer = window.setTimeout(skipAnimation, 2400);
  }, [skipAnimation]);

  const covered = useCallback(() => {
    const run = active.current;
    if (!run || run.navigated) return;
    run.covered = true;
    setArrivalSlug(run.slug);
    window.clearTimeout(run.timer);
    run.timer = window.setTimeout(finish, 3000);
    navigateToProject(run);
  }, [finish, navigateToProject]);

  const ready = useCallback((slug: string, details: PortalDestination) => {
    const run = active.current;
    if (!run?.navigated || run.slug !== slug || run.destination) return;
    run.destination = details;
    resetScroll();
    if (run.covered) {
      window.clearTimeout(run.timer);
      run.timer = window.setTimeout(finish, 1200);
      setDestination(details);
    } else {
      finish();
    }
  }, [finish, resetScroll]);

  const context = useMemo(() => ({ prepare, start, ready, arrivalSlug }), [prepare, start, ready, arrivalSlug]);
  const finishReveal = useCallback(() => finish(), [finish]);
  return (
    <ProjectTransitionContext.Provider value={context}>
      {children}
      {frame && (
        <LetterPortal
          frame={frame}
          destination={destination}
          onPresented={presented}
          onCovered={covered}
          onUnsupported={skipAnimation}
          onFinish={finishReveal}
        />
      )}
    </ProjectTransitionContext.Provider>
  );
}

type ProjectLinkProps = Omit<ComponentProps<typeof Link>, "to"> & { project: PortalProject };

export function ProjectLink({
  project, onClick, onFocus, onPointerEnter, reloadDocument, ...props
}: ProjectLinkProps) {
  const transition = useContext(ProjectTransitionContext);
  return (
    <Link
      {...props}
      to={projectPath(project.slug)}
      reloadDocument={reloadDocument}
      data-no-transition=""
      onClick={(event) => {
        onClick?.(event);
        if (
          event.defaultPrevented || reloadDocument || event.button !== 0
          || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey
          || (props.target && props.target !== "_self") || props.download != null
        ) return;
        transition?.start(project, event);
      }}
      onFocus={(event) => {
        onFocus?.(event);
        if (!reloadDocument) transition?.prepare(project, event.currentTarget);
      }}
      onPointerEnter={(event) => {
        onPointerEnter?.(event);
        if (!reloadDocument && event.pointerType !== "touch") {
          transition?.prepare(project, event.currentTarget);
        }
      }}
    />
  );
}

export function useProjectDestination(
  slug: string | undefined,
  isReady: boolean,
  page: RefObject<HTMLDivElement | null>,
  banner: RefObject<HTMLDivElement | null>,
) {
  const transition = useContext(ProjectTransitionContext);
  useLayoutEffect(() => {
    if (!slug || !isReady || !page.current) return;
    transition?.ready(slug, {
      heading: page.current.querySelector("h1"),
      banner: banner.current,
    });
  }, [banner, isReady, page, slug, transition]);
  return Boolean(slug && slug === transition?.arrivalSlug);
}
