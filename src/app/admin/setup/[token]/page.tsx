import { notFound } from 'next/navigation';
import { SetupForm } from './SetupForm';
import { SiteFooter } from '@/components/SiteFooter';

export const metadata = { title: 'Set up staff account', robots: { index: false, follow: false } };

export default async function SetupPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(token)) notFound();
  return (
    <>
      <main>
        <h1>Set up your staff account</h1>
        <SetupForm token={token} />
      </main>
      <SiteFooter copyright={`© ${new Date().getFullYear()} Vista do Trinca Ferro`} />
    </>
  );
}
