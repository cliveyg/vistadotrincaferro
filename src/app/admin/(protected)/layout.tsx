import type { Metadata } from 'next';
import Link from 'next/link';
import { requireStaff } from '@/lib/auth';
import { SiteFooter } from '@/components/SiteFooter';
import { logoutAction } from '../actions';

// Everything in this route group needs a signed-in staff session.
// Login and setup pages live outside it so they remain reachable.
export const metadata: Metadata = {
  title: 'Staff admin',
  robots: { index: false, follow: false },
};

export default async function ProtectedAdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await requireStaff();
  return (
    <>
      <header className="admin-bar">
        <Link href="/en" className="admin-back">← Back to site</Link>
        <form action={logoutAction}>
          <button type="submit" className="admin-logout">Logout</button>
        </form>
      </header>
      <main>{children}</main>
      <SiteFooter copyright={`© ${new Date().getFullYear()} Vista do Trinca Ferro`} />
    </>
  );
}
