import { requireStaff } from '@/lib/auth';

export default async function AdminHome() {
  const staff = await requireStaff();
  return (
    <>
      <h1>Staff admin</h1>
      <p>Signed in as {staff.name} ({staff.email}).</p>
      <div className="card">
        <p><a href="/admin/calendar">Manage calendars and prices</a></p>
        <p><a href="/admin/content">Edit page text</a></p>
        <p><a href="/admin/galleries">Galleries</a></p>
        <p><a href="/admin/photos">Photos</a></p>
        <p className="muted">Galleries and photo uploads will appear here.</p>
      </div>
    </>
  );
}
