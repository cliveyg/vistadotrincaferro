import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isLang, localHref } from '@/i18n';
import { listUnits, unitName, unitPath } from '@/lib/calendar';
import { LangSwitcher } from '@/components/LangSwitcher';

export default async function LangLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const units = await listUnits();

  return (
    <>
      <header className="site-header">
        <Link href={localHref(lang)} className="brand logo-placeholder" aria-label="Logo here">Logo here</Link>
        <nav aria-label="Main">
          {units.map((u) => (
            <Link key={u.id} href={localHref(lang, unitPath(u, lang))}>{unitName(u, lang)}</Link>
          ))}
        </nav>
        <LangSwitcher lang={lang} />
      </header>
      {children}
      <footer className="site-footer">Vista do Trinca Ferro</footer>
    </>
  );
}
