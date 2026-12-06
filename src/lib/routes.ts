import type { Lang } from '@/i18n';
import { galleryHref, localHref } from '@/i18n';
import { findUnitByAnyPath, unitPath } from '@/lib/calendar';

// Maps the page a visitor is on to its equivalent in another language.
// `requested` is the raw pathname, which may start with /en.
export async function alternatePath(requested: string, target: Lang): Promise<string> {
  const base = requested.replace(/^\/en(?=\/|$)/, '') || '/';

  const gallery = /^\/(?:galeria|gallery)\/([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(base);
  if (gallery) return galleryHref(target, gallery[1]);

  if (base !== '/') {
    const unit = await findUnitByAnyPath(base.slice(1));
    if (unit) return localHref(target, unitPath(unit, target));
  }
  return localHref(target);
}
