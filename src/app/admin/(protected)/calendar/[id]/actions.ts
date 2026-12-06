'use server';

import { redirect } from 'next/navigation';
import { requireStaff } from '@/lib/auth';
import { isValidRange, setDaysOpen, setDaysPrice } from '@/lib/calendar';

// Server actions are public endpoints, so every action checks the staff session itself.

function back(unitId: number, from: string, result: string) {
  return `/admin/calendar/${unitId}?m=${from.slice(0, 7)}&msg=${result}`;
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
