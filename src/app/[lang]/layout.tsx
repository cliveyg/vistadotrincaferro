import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isLang, localHref, t } from '@/i18n';
import { listUnits, unitName } from '@/lib/calendar';

export default async function LangLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const d = t(lang);
  const units = await listUnits();

  return (
    <>
      <header className="site-header">
        <Link href={localHref(lang)} className="brand logo-placeholder" aria-label="Logo here">Logo here</Link>
        <nav aria-label="Main">
          {units.map((u) => (
            <Link key={u.id} href={localHref(lang, u.url_path)}>{unitName(u, lang)}</Link>
          ))}
        </nav>
        <Link href={localHref(lang === 'pt' ? 'en' : 'pt')} hrefLang={lang === 'pt' ? 'en-GB' : 'pt-BR'} className="lang-switch">
          {d.switchLang}
        </Link>
      </header>
      {children}
      <footer className="site-footer">Vista do Trinca Ferro</footer>
    </>
  );
}
