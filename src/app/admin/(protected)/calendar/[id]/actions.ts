'use server';

import { redirect } from 'next/navigation';
import { requireStaff } from '@/lib/auth';
import { isValidRange, propertyUnavailableDays, setDaysOpen, setDaysPrice, getUnitById } from '@/lib/calendar';

// Server actions are public endpoints, so every action checks the staff session itself.

function back(unitId: number, from: string, result: string, detail?: string) {
  const extra = detail ? `&detail=${encodeURIComponent(detail)}` : '';
  return `/admin/calendar/${unitId}?m=${from.slice(0, 7)}&msg=${result}${extra}`;
}

export async function setAvailabilityAction(formData: FormData) {
  await requireStaff();
  const unitId = Number(formData.get('unitId'));
  const from = String(formData.get('from') ?? '');
  const to = String(formData.get('to') ?? '');
  const open = formData.get('open') === '1';
  if (!Number.isInteger(unitId) || unitId <= 0 || !isValidRange(from, to)) {
    redirect(back(unitId, from || '1970-01-01', 'invalid-dates'));
  }
  const unit = await getUnitById(unitId);
  if (open && unit?.kind === 'room') {
    // A room date cannot open while the whole property shows it as unavailable.
    const blocked = await propertyUnavailableDays(from, to);
    if (blocked.length > 0) {
      redirect(back(unitId, from, 'property-unavailable', blocked.slice(0, 10).join(', ')));
    }
  }
  await setDaysOpen(unitId, from, to, open);
  redirect(back(unitId, from, open ? 'dates-opened' : 'dates-closed'));
}

export async function setPriceAction(formData: FormData) {
  await requireStaff();
  const unitId = Number(formData.get('unitId'));
  const from = String(formData.get('from') ?? '');
  const to = String(formData.get('to') ?? '');
  const reais = Number(String(formData.get('price') ?? '').replace(',', '.'));
  if (!Number.isInteger(unitId) || unitId <= 0 || !isValidRange(from, to) || !Number.isFinite(reais) || reais < 0) {
    redirect(back(unitId, from || '1970-01-01', 'invalid-price'));
  }
  await setDaysPrice(unitId, from, to, Math.round(reais * 100));
  redirect(back(unitId, from, 'price-saved'));
}
