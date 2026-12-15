export type SafeMediaSource =
  | { kind: 'video'; src: string }
  | { kind: 'iframe'; src: string }
  | null;

function isLocalHttpUrl(parsed: URL): boolean {
  const host = parsed.hostname.toLowerCase();
  return parsed.protocol === 'http:' && (host === 'localhost' || host === '127.0.0.1');
}

export function getSafeImageUrl(url: string): string | null {
  const trimmed = (url || '').trim();
  if (!trimmed) return null;

  if (/^\/(uploads\/images|assets)\/[a-zA-Z0-9._/-]+\.(png|jpe?g|webp)$/i.test(trimmed)) {
    if (trimmed.includes('..')) return null;
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.username || parsed.password) return null;
    if (parsed.protocol === 'https:' || isLocalHttpUrl(parsed)) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function getSafeHttpsUrl(url: string): string | null {
  const trimmed = (url || '').trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.username || parsed.password) return null;
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function isSupportedVideoInputUrl(url: string): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return false;
  if (/^\/(uploads\/)?videos\/[a-zA-Z0-9._-]+\.(mp4|webm|mov|m4v)$/i.test(trimmed)) {
    return !trimmed.includes('..');
  }
  return Boolean(getSafeMediaSource(trimmed));
}

export function getSafeMediaSource(url: string): SafeMediaSource {
  const trimmed = (url || '').trim();
  if (!trimmed) return null;

  // Uploaded or built-in static MP4/WebM/MOV videos
  if (/^\/(uploads\/)?videos\/[a-zA-Z0-9._-]+\.(mp4|webm|mov|m4v)$/i.test(trimmed)) {
    if (trimmed.includes('..')) return null;
    return { kind: 'video', src: trimmed };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.username || parsed.password) return null;
    if (parsed.protocol !== 'https:' && !isLocalHttpUrl(parsed)) return null;

    const host = parsed.hostname.toLowerCase();
    if ((host === 'youtube.com' || host.endsWith('.youtube.com')) && parsed.searchParams.get('v')) {
      const vidId = parsed.searchParams.get('v');
      if (vidId && /^[a-zA-Z0-9_-]{4,24}$/.test(vidId)) {
        return { kind: 'iframe', src: `https://www.youtube.com/embed/${vidId}` };
      }
    }
    if ((host === 'youtube.com' || host.endsWith('.youtube.com')) && parsed.pathname.startsWith('/embed/')) {
      return { kind: 'iframe', src: parsed.toString() };
    }
    if (
      (host === 'youtube.com' || host.endsWith('.youtube.com')) &&
      /^\/(shorts|live)\/([a-zA-Z0-9_-]{4,24})/i.test(parsed.pathname)
    ) {
      const match = parsed.pathname.match(/^\/(shorts|live)\/([a-zA-Z0-9_-]{4,24})/i);
      if (match?.[2]) {
        return { kind: 'iframe', src: `https://www.youtube.com/embed/${match[2]}` };
      }
    }
    if (host === 'youtu.be') {
      const vidId = parsed.pathname.slice(1).split('/')[0];
      if (vidId && /^[a-zA-Z0-9_-]{4,24}$/.test(vidId)) {
        return { kind: 'iframe', src: `https://www.youtube.com/embed/${vidId}` };
      }
    }
    if (host === 'vimeo.com' || host.endsWith('.vimeo.com')) {
      const id = parsed.pathname.split('/').filter(Boolean).pop();
      if (id && /^[0-9]+$/.test(id)) {
        return { kind: 'iframe', src: `https://player.vimeo.com/video/${id}` };
      }
    }
    if (host === 'drive.google.com') {
      const fileMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]{10,120})/);
      const driveId = fileMatch?.[1] || parsed.searchParams.get('id');
      if (driveId && /^[a-zA-Z0-9_-]{10,120}$/.test(driveId)) {
        return { kind: 'iframe', src: `https://drive.google.com/file/d/${driveId}/preview` };
      }
    }
    if (/\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(parsed.pathname)) {
      return { kind: 'video', src: parsed.toString() };
    }
    return { kind: 'iframe', src: parsed.toString() };
  } catch {
    return null;
  }
}

