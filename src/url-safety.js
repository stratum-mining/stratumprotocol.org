export const SAFE_LINK_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);

const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;
const SAFE_DATA_IMAGE_RE = /^data:image\/(?:png|jpe?g|gif|webp|avif);base64,[a-z0-9+/=\s]+$/i;

export function hasUnsafePathSegments(path) {
  return String(path || '').split('/').some(segment => segment === '.' || segment === '..');
}

export function normalizeBlogPermalink(rawPermalink, slug) {
  const fallback = `/blog/${slug}/`;
  if (!rawPermalink) return fallback;

  const trimmed = String(rawPermalink).trim();
  if (!trimmed || CONTROL_CHARS_RE.test(trimmed) || !trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return fallback;
  }

  const [withoutHash] = trimmed.split('#');
  const [pathname] = withoutHash.split('?');
  if (!pathname.startsWith('/blog/')) return fallback;
  if (hasUnsafePathSegments(pathname)) return fallback;

  const segments = pathname.split('/').filter(Boolean);
  if (!segments.every(segment => /^[a-z0-9._~-]+$/i.test(segment))) return fallback;
  return trimmed.endsWith('/') ? trimmed : `${trimmed}/`;
}

export function sanitizeMarkdownLinkHref(href) {
  if (!href || typeof href !== 'string') return null;
  const value = href.trim();
  if (!value || CONTROL_CHARS_RE.test(value)) return null;

  if (value.startsWith('#')) return value;
  if (value.startsWith('/')) {
    if (value.startsWith('//') || hasUnsafePathSegments(value)) return null;
    return value;
  }

  const schemeMatch = value.match(/^([a-zA-Z][a-zA-Z+.-]*):/);
  if (schemeMatch) {
    const protocol = `${schemeMatch[1].toLowerCase()}:`;
    return SAFE_LINK_PROTOCOLS.has(protocol) ? value : null;
  }

  const clean = value.replace(/^\.\//, '');
  return hasUnsafePathSegments(clean) ? null : clean;
}

export function sanitizeMarkdownImageSrc(href) {
  if (!href || typeof href !== 'string') return null;
  const value = href.trim();
  if (!value || CONTROL_CHARS_RE.test(value)) return null;

  if (value.startsWith('/')) {
    if (value.startsWith('//') || hasUnsafePathSegments(value)) return null;
    return value;
  }

  const schemeMatch = value.match(/^([a-zA-Z][a-zA-Z+.-]*):/);
  if (schemeMatch) {
    const protocol = `${schemeMatch[1].toLowerCase()}:`;
    if (protocol === 'http:' || protocol === 'https:') return value;
    if (protocol === 'data:' && SAFE_DATA_IMAGE_RE.test(value)) return value;
    return null;
  }

  const clean = value.replace(/^\.\//, '');
  return hasUnsafePathSegments(clean) ? null : clean;
}

export function isExternalHttpHref(href) {
  return /^https?:\/\//i.test(String(href || ''));
}

export function isLikelyHtmlResponse(response, body) {
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('text/html')) return true;
  if (/^\s*<!doctype html[\s>]/i.test(body)) return true;
  if (/^\s*<html[\s>]/i.test(body)) return true;
  return false;
}
