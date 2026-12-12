import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isLang, localHref, t } from '@/i18n';
import { getStaffSession } from '@/lib/auth';
import { listUnits, unitName, unitPath } from '@/lib/calendar';
import { LangSwitcher } from '@/components/LangSwitcher';
import { SiteFooter } from '@/components/SiteFooter';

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
  const d = t(lang);
  const staff = await getStaffSession();
  const staffHref = staff ? '/admin' : '/admin/login';
  const staffLabel = staff ? d.adminLink : d.staffLogin;

  return (
    <>
      <header className="site-header">
        <Link href={localHref(lang)} className="brand">
          <img src="/images/trinca-ferro-logo-v3.svg" alt="Vista do Trinca Ferro" className="brand-logo" />
        </Link>
        <div className="header-right">
          <LangSwitcher lang={lang} />
          <Link href={staffHref} className="staff-link">{staffLabel}</Link>
          <details className="nav-menu">
            <summary aria-label={d.menu}>
              <span className="burger" aria-hidden="true"><i /><i /><i /></span>
            </summary>
            <nav aria-label="Main">
              {units.map((u) => (
                <Link key={u.id} href={localHref(lang, unitPath(u, lang))}>{unitName(u, lang)}</Link>
              ))}
              <Link href={staffHref} className="menu-login">{staffLabel}</Link>
            </nav>
          </details>
        </div>
      </header>
      {children}
      <SiteFooter copyright={`© ${new Date().getFullYear()} Vista do Trinca Ferro. ${d.rightsReserved}`} />
    </>
  );
}
