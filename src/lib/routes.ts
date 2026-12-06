import { findUnitByAnyPath, unitPath } from '@/lib/calendar';
import { galleryHref, localHref, type Lang } from '@/i18n';

// Maps the page a visitor is on to its equivalent in another language.
// `requested` is the raw pathname, which may start with a language prefix such as /en or /fr.
export async function alternatePath(requested: string, target: Lang): Promise<string> {
  const base = requested.replace(/^\/(en|fr|es)(?=\/|$)/, '') || '/';

  const gallery = /^\/(?:galeria|gallery|galerie)\/([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(base);
  if (gallery) return galleryHref(target, gallery[1]);

  if (base !== '/') {
    const unit = await findUnitByAnyPath(base.slice(1));
    if (unit) return localHref(target, unitPath(unit, target));
  }
  return localHref(target);
}
