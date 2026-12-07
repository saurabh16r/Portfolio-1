import { portalStrokes, type GlyphStrokes } from "./portalStrokes";

export function getPortalTitle(title: string, portalTitle?: string) {
  const words = title.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu) ?? [];
  const initials = words.map((word) => Array.from(word)[0]).join("");
  const first = words[0] ?? "";
  let shortName = first.length < 3 ? words.join("") : first;
  if (words.length >= 3 && (/^(of|for)$/i.test(words[1]) || first.length > 8)) {
    shortName = initials;
  }

  return Array.from((portalTitle?.trim() || shortName).toUpperCase()).slice(0, 8).join("");
}

export function fitPortalText(text: SVGTextElement, width: number, height: number, displayFont: boolean) {
  const bounds = text.getBBox();
  if (!bounds.width || !bounds.height) return;

  const capHeight = displayFont ? 138 : 144;
  const scale = Math.min(width * 0.9 / bounds.width, height * 0.64 / capHeight);
  const x = width / 2 - (bounds.x + bounds.width / 2) * scale;
  const y = height / 2 + capHeight * scale / 2;
  const strokes: GlyphStrokes = portalStrokes[displayFont ? "clash" : "arial"];
  let target: { x: number; y: number; zoom: number; score: number } | undefined;

  // SVG supplies each baseline position, including the kerning of the current title.
  // Fit the viewport into a measured interior stroke, leaving room for antialiasing.
  const title = text.textContent ?? "";
  for (let index = 0; index < text.getNumberOfChars(); index++) {
    const glyph = title[index]?.normalize("NFD")[0];
    const shapes = glyph && strokes[glyph];
    if (!shapes) continue;
    const origin = text.getStartPositionOfChar(index);
    for (const [left, top, strokeWidth, strokeHeight] of shapes) {
      const centerX = origin.x + left + strokeWidth / 2;
      const centerY = origin.y + top + strokeHeight / 2;
      const zoom = 1.24 * Math.max(width / (strokeWidth * scale), height / (strokeHeight * scale));
      const distance = Math.abs(x + centerX * scale - width / 2) / width;
      const score = zoom * (1 + 0.46 * distance);
      if (!target || score < target.score) {
        target = { x: centerX, y: centerY, zoom, score };
      }
    }
  }
  if (!target) return;

  const anchor = target;
  const startX = x + anchor.x * scale;
  const startY = y + anchor.y * scale;
  // This fixed origin puts the chosen stroke at the viewport center when the zoom ends.
  // It also keeps the edges of the stencil outside the viewport throughout the zoom.
  const originX = (anchor.zoom * startX - width / 2) / (anchor.zoom - 1);
  const originY = (anchor.zoom * startY - height / 2) / (anchor.zoom - 1);
  return {
    lettering: `translate(${x} ${y}) scale(${scale})`,
    origin: `${originX}px ${originY}px`,
    camera: [0, 0.25, 0.5, 0.75, 1].map((offset) => ({
      offset,
      transform: `scale(${anchor.zoom ** offset})`,
    })),
  };
}

export function coverRect(width: number, height: number, image: HTMLImageElement) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const coverWidth = image.naturalWidth * scale;
  const coverHeight = image.naturalHeight * scale;
  return {
    x: (width - coverWidth) / 2,
    y: (height - coverHeight) / 2,
    width: coverWidth,
    height: coverHeight,
  };
}
