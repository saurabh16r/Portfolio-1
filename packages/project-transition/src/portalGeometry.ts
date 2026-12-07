export const portalFontSize = 200;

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

function largestStroke(ink: ImageData, aspect: number) {
  const { width, height, data } = ink;
  const stride = width + 1;
  const holes = new Uint32Array(stride * (height + 1));
  for (let y = 1; y <= height; y++) {
    let row = 0;
    for (let x = 1; x <= width; x++) {
      // Exclude antialiased edges as well as transparent counters and gaps.
      row += Number(data[((y - 1) * width + x - 1) * 4 + 3] < 250);
      holes[y * stride + x] = holes[(y - 1) * stride + x] + row;
    }
  }

  const unitWidth = Math.max(1, aspect);
  const unitHeight = Math.max(1, 1 / aspect);
  function find(size: number, preferCenter: boolean) {
    const w = Math.ceil(size * unitWidth);
    const h = Math.ceil(size * unitHeight);
    let best: { x: number; y: number; width: number; height: number } | undefined;
    let bestDistance = Infinity;
    for (let y = 0; y <= height - h; y++) {
      const top = y * stride;
      const bottom = (y + h) * stride;
      for (let x = 0; x <= width - w; x++) {
        const missing = holes[bottom + x + w] - holes[top + x + w] - holes[bottom + x] + holes[top + x];
        if (missing) continue;
        const centerX = x + w / 2;
        const centerY = y + h / 2;
        if (!preferCenter) return { x: centerX, y: centerY, width: w, height: h };
        const distance = ((centerX - width / 2) / width) ** 2 + ((centerY - height / 2) / height) ** 2;
        if (distance < bestDistance) {
          bestDistance = distance;
          best = { x: centerX, y: centerY, width: w, height: h };
        }
      }
    }
    return best;
  }

  let low = 0;
  let high = Math.floor(Math.min(width / unitWidth, height / unitHeight));
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (find(mid, false)) low = mid;
    else high = mid - 1;
  }
  return low >= 3 ? find(low, true) : undefined;
}

export function fitPortalText(title: string, fontFamily: string, width: number, height: number) {
  if (!width || !height) return;
  // The tiny canvas measures the font loaded by the browser. The visible mask stays SVG.
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  const font = `700 ${portalFontSize}px ${fontFamily}`;
  ctx.font = font;
  ctx.direction = "ltr";
  ctx.fontKerning = "normal";
  const metrics = ctx.measureText(title);
  const { actualBoundingBoxLeft: left, actualBoundingBoxRight: right,
    actualBoundingBoxAscent: ascender, actualBoundingBoxDescent: descender } = metrics;
  const inkWidth = left + right;
  const inkHeight = ascender + descender;
  if (inkWidth <= 0 || inkHeight <= 0) return;
  const baselineX = 3 + left;
  const baselineY = 3 + ascender;
  canvas.width = Math.ceil(inkWidth) + 6;
  canvas.height = Math.ceil(inkHeight) + 6;
  ctx.font = font;
  ctx.direction = "ltr";
  ctx.fontKerning = "normal";
  ctx.fillText(title, baselineX, baselineY);
  const stroke = largestStroke(ctx.getImageData(0, 0, canvas.width, canvas.height), width / height);
  if (!stroke) return;

  const scale = Math.min(width * 0.9 / inkWidth, height * 0.72 / inkHeight);
  const x = width / 2 - (inkWidth / 2 - left) * scale;
  const y = height / 2 - (inkHeight / 2 - ascender) * scale;
  const startX = x + (stroke.x - baselineX) * scale;
  const startY = y + (stroke.y - baselineY) * scale;
  const zoom = 1.2 * Math.max(width / (stroke.width * scale), height / (stroke.height * scale));
  const originX = (zoom * startX - width / 2) / (zoom - 1);
  const originY = (zoom * startY - height / 2) / (zoom - 1);
  // Match the two transform curves closely between samples so the cover stays
  // stationary under the enlarging clip, even when the final zoom is large.
  const samples = Array.from({ length: 81 }, (_, index) => zoom ** (index / 80));
  return {
    lettering: `translate(${x} ${y}) scale(${scale})`,
    origin: `${originX}px ${originY}px`,
    camera: samples.map((factor, index) => ({ offset: index / 80, transform: `scale(${factor})` })),
    image: samples.map((factor, index) => ({ offset: index / 80, transform: `scale(${1 / factor})` })),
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
