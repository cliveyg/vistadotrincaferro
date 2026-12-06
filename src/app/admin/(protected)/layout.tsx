import type { Metadata } from 'next';
import { requireStaff } from '@/lib/auth';

// Everything in this route group needs a signed-in staff session.
// Login and setup pages live outside it so they remain reachable.
export const metadata: Metadata = {
  title: 'Staff admin',
  robots: { index: false, follow: false },
};

export default async function ProtectedAdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await requireStaff();
  return <main>{children}</main>;
}
