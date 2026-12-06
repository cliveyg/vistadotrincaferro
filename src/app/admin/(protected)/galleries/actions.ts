'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireStaff } from '@/lib/auth';
import { SLUG_RE, deleteGallery, getGalleryPhotoIds, moveId, saveGallery, setGalleryPhotos } from '@/lib/galleries';

// Server actions are public endpoints, so the staff session is checked in each one.

export async function saveGalleryAction(formData: FormData) {
  await requireStaff();
  const idRaw = String(formData.get('id') ?? '');
  const id = idRaw ? Number(idRaw) : undefined;
  const back = id ? `/admin/galleries/${id}` : '/admin/galleries';

  const slug = String(formData.get('slug') ?? '').trim().toLowerCase();
  const titlePt = String(formData.get('title_pt') ?? '').trim();
  const titleEn = String(formData.get('title_en') ?? '').trim();
  const titleFr = String(formData.get('title_fr') ?? '').trim();
  const titleEs = String(formData.get('title_es') ?? '').trim();
  const unitRaw = String(formData.get('unit_id') ?? '');
  const unitId = unitRaw ? Number(unitRaw) : null;

  const valid =
    SLUG_RE.test(slug) &&
    [titlePt, titleEn, titleFr, titleEs].every((x) => x.length > 0 && x.length <= 200) &&
    (unitId === null || Number.isInteger(unitId)) &&
    (id === undefined || Number.isInteger(id));
  if (!valid) redirect(`${back}?msg=invalid`);

  let savedId: number;
  try {
    savedId = await saveGallery({
      id,
      slug,
      unit_id: unitId,
      title_pt: titlePt,
      title_en: titleEn,
      title_fr: titleFr,
      title_es: titleEs,
    });
  } catch (err) {
    // 23505 = unique violation, i.e. the slug is already used by another gallery.
    if ((err as { code?: string }).code === '23505') redirect(`${back}?msg=slug-taken`);
    throw err;
  }
  revalidatePath('/', 'layout');
  redirect(`/admin/galleries/${savedId}?msg=saved`);
}

export async function deleteGalleryAction(formData: FormData) {
  await requireStaff();
  const id = Number(formData.get('id'));
  if (!Number.isInteger(id) || id <= 0) redirect('/admin/galleries');
  await deleteGallery(id);
  revalidatePath('/', 'layout');
  redirect('/admin/galleries?msg=deleted');
}

function galleryAndPhoto(formData: FormData) {
  const galleryId = Number(formData.get('galleryId'));
  const photoId = Number(formData.get('photoId'));
  if (!Number.isInteger(galleryId) || galleryId <= 0) redirect('/admin/galleries');
  return { galleryId, photoId: Number.isInteger(photoId) && photoId > 0 ? photoId : null };
}

export async function addPhotosToGalleryAction(formData: FormData) {
  await requireStaff();
  const { galleryId } = galleryAndPhoto(formData);
  const current = await getGalleryPhotoIds(galleryId);
  const added = formData.getAll('photoId').map(Number).filter((n) => Number.isInteger(n) && !current.includes(n));
  await setGalleryPhotos(galleryId, [...current, ...added]);
  revalidatePath('/', 'layout');
  redirect(`/admin/galleries/${galleryId}?msg=photos-added`);
}

export async function removePhotoFromGalleryAction(formData: FormData) {
  await requireStaff();
  const { galleryId, photoId } = galleryAndPhoto(formData);
  const current = await getGalleryPhotoIds(galleryId);
  await setGalleryPhotos(galleryId, current.filter((id) => id !== photoId));
  revalidatePath('/', 'layout');
  redirect(`/admin/galleries/${galleryId}?msg=photo-removed`);
}

export async function movePhotoInGalleryAction(formData: FormData) {
  await requireStaff();
  const { galleryId, photoId } = galleryAndPhoto(formData);
  const dir = formData.get('dir') === 'up' ? 'up' : 'down';
  const next = moveId(await getGalleryPhotoIds(galleryId), photoId ?? -1, dir);
  await setGalleryPhotos(galleryId, next);
  revalidatePath('/', 'layout');
  redirect(`/admin/galleries/${galleryId}?msg=order-saved`);
}
