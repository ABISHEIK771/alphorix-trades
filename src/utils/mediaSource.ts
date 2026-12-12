export type SafeMediaSource =
  | { kind: 'video'; src: string }
  | { kind: 'iframe'; src: string }
  | null;

export function getSafeMediaSource(url: string): SafeMediaSource {
  const trimmed = url.trim();
  if (!trimmed) return null;

  // Uploaded or built-in static MP4/WebM/MOV videos
  if (/^\/(uploads\/)?videos\/[a-zA-Z0-9._-]+\.(mp4|webm|mov|m4v)$/i.test(trimmed)) {
    return { kind: 'video', src: trimmed };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;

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
    if (/\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(parsed.pathname)) {
      return { kind: 'video', src: parsed.toString() };
    }
    return { kind: 'iframe', src: parsed.toString() };
  } catch {
    return null;
  }
}
