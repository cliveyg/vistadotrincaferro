import { NextResponse, type NextRequest } from 'next/server';

// Portuguese is the default and sits at the root (/chales/beija-flor).
// English, French and Spanish sit under /en, /fr and /es. Admin is English-only.
const PREFIXED = /^\/(en|fr|es)(?=\/|$)/;

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith('/api/')) return NextResponse.next();
  const headers = new Headers(req.headers);
  headers.set('x-pathname', pathname);

  if (pathname === '/pt' || pathname.startsWith('/pt/')) {
    const url = req.nextUrl.clone();
    url.pathname = pathname.replace(/^\/pt/, '') || '/';
    return NextResponse.redirect(url, 308);
  }

  const prefixed = PREFIXED.exec(pathname);
  if (prefixed) {
    headers.set('x-lang', prefixed[1]);
    return NextResponse.next({ request: { headers } });
  }

  if (pathname.startsWith('/admin')) {
    headers.set('x-lang', 'en');
    return NextResponse.next({ request: { headers } });
  }

  headers.set('x-lang', 'pt');
  const url = req.nextUrl.clone();
  url.pathname = pathname === '/' ? '/pt' : `/pt${pathname}`;
  return NextResponse.rewrite(url, { request: { headers } });
}

export const config = {
  matcher: ['/((?!_next/|favicon.ico|robots.txt|sitemap.xml|.*\\..*).*)'],
};
