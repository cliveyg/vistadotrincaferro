'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireStaff } from '@/lib/auth';
import {
  MAX_UPLOAD_BYTES,
  addPhotoToGalleries,
  countPhotoGalleries,
  deletePhoto,
  detectImageType,
  insertPhoto,
  removeUpload,
  updatePhotoAlt,
  writeUploadVariants,
} from '@/lib/galleries';

// Server actions are public endpoints, so the staff session is checked in each one.

export async function uploadPhotoAction(formData: FormData) {
  await requireStaff();
  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) redirect('/admin/photos?msg=no-file');
  if (file.size > MAX_UPLOAD_BYTES) redirect('/admin/photos?msg=too-big');

  const buf = Buffer.from(await file.arrayBuffer());
  const type = detectImageType(buf);
  if (!type) redirect('/admin/photos?msg=bad-type');

  const altPt = String(formData.get('alt_pt') ?? '').trim();
  const altEn = String(formData.get('alt_en') ?? '').trim();
  const altFr = String(formData.get('alt_fr') ?? '').trim();
  const altEs = String(formData.get('alt_es') ?? '').trim();
  if (!altPt || !altEn || altPt.length > 300 || altEn.length > 300 || altFr.length > 300 || altEs.length > 300) {
    redirect('/admin/photos?msg=alt-required');
  }

  const { src, src_mobile } = await writeUploadVariants(buf, type);
  const credit = String(formData.get('attribution') ?? '').trim().slice(0, 300) || null;
  const id = await insertPhoto({
    src,
    src_mobile,
    alt_pt: altPt,
    alt_en: altEn,
    alt_fr: altFr,
    alt_es: altEs,
    attribution: credit,
  });
  await addPhotoToGalleries(id, formData.getAll('galleryId').map(Number).filter(Number.isInteger));

  revalidatePath('/', 'layout');
  redirect('/admin/photos?msg=uploaded');
}

export async function updatePhotoAltAction(formData: FormData) {
  await requireStaff();
  const id = Number(formData.get('id'));
  if (!Number.isInteger(id) || id <= 0) redirect('/admin/photos');

  const altPt = String(formData.get('alt_pt') ?? '').trim();
  const altEn = String(formData.get('alt_en') ?? '').trim();
  const altFr = String(formData.get('alt_fr') ?? '').trim();
  const altEs = String(formData.get('alt_es') ?? '').trim();
  if (!altPt || !altEn || altPt.length > 300 || altEn.length > 300 || altFr.length > 300 || altEs.length > 300) {
    redirect(`/admin/photos?photo=${id}&msg=alt-required`);
  }

  await updatePhotoAlt(id, { alt_pt: altPt, alt_en: altEn, alt_fr: altFr, alt_es: altEs });
  revalidatePath('/', 'layout');
  redirect(`/admin/photos?photo=${id}&msg=updated`);
}

export async function deletePhotoAction(formData: FormData) {
  await requireStaff();
  const id = Number(formData.get('id'));
  if (!Number.isInteger(id) || id <= 0) redirect('/admin/photos');

  // A photo in any gallery cannot be deleted. Remove it from the galleries first.
  if ((await countPhotoGalleries(id)) > 0) redirect('/admin/photos?msg=in-use');

  for (const file of await deletePhoto(id)) await removeUpload(file);
  revalidatePath('/', 'layout');
  redirect('/admin/photos?msg=deleted');
}
