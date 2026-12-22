import type { Express, Request, Response } from 'express';

const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const ALLOWED_YT_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

export function extractYouTubeVideoId(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (YT_ID_RE.test(trimmed)) return trimmed;

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_YT_HOSTS.has(host)) return null;

    if (host === 'youtu.be' || host === 'www.youtu.be') {
      const seg = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
      return YT_ID_RE.test(seg) ? seg : null;
    }

    const vParam = parsed.searchParams.get('v');
    if (vParam && YT_ID_RE.test(vParam)) return vParam;

    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length >= 2 && (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live')) {
      return YT_ID_RE.test(parts[1]) ? parts[1] : null;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Lightweight zero-API-key YouTube metadata helper (oEmbed only).
 * All 3D pose capture runs 100% locally in the browser via MediaPipe Pose Landmarker.
 */
export function registerYouTubeMotionRoutes(app: Express): void {
  app.get('/api/youtube/oembed', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const videoId = extractYouTubeVideoId(rawUrl);
    if (!videoId) {
      res.status(400).json({ error: 'Link do YouTube inválido.' });
      return;
    }
    const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
    try {
      const oembedRes = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`,
        { signal: AbortSignal.timeout(6000) }
      );
      if (!oembedRes.ok) {
        res.json({
          videoId,
          youtubeUrl: canonicalUrl,
          title: `YouTube (${videoId})`,
          authorName: '',
          thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        });
        return;
      }
      const data = (await oembedRes.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
      };
      res.json({
        videoId,
        youtubeUrl: canonicalUrl,
        title: typeof data.title === 'string' ? data.title : `YouTube (${videoId})`,
        authorName: typeof data.author_name === 'string' ? data.author_name : '',
        thumbnailUrl:
          typeof data.thumbnail_url === 'string'
            ? data.thumbnail_url
            : `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      });
    } catch {
      res.json({
        videoId,
        youtubeUrl: canonicalUrl,
        title: `YouTube (${videoId})`,
        authorName: '',
        thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      });
    }
  });
}
