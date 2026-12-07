const images = new Map<string, Promise<HTMLImageElement | null>>();

export function decodePortalImage(url: string) {
  const cached = images.get(url);
  if (cached) return cached;

  const image = new Image();
  image.src = url;
  const pending = image.decode().then(() => image, () => {
    if (images.get(url) === pending) images.delete(url);
    return null;
  });
  images.set(url, pending);
  if (images.size > 4) {
    const oldest = images.keys().next().value;
    if (oldest !== undefined) images.delete(oldest);
  }
  return pending;
}

export function within<T>(promise: Promise<T>, duration: number): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(null), duration);
    promise.then(
      (result) => { window.clearTimeout(timer); resolve(result); },
      () => { window.clearTimeout(timer); resolve(null); },
    );
  });
}
