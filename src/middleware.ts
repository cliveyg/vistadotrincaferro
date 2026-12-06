import { NextResponse, type NextRequest } from 'next/server';

// Portuguese is the default and lives at the root, so /chales/beija-flor is served from /pt/chales/beija-flor internally.
// English lives under /en. Admin is English-only and is not rewritten.
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const headers = new Headers(req.headers);

  if (pathname === '/pt' || pathname.startsWith('/pt/')) {
    const url = req.nextUrl.clone();
    url.pathname = pathname.replace(/^\/pt/, '') || '/';
    return NextResponse.redirect(url, 308);
  }

  if (pathname === '/en' || pathname.startsWith('/en/') || pathname.startsWith('/admin')) {
    headers.set('x-lang', 'en');
    return NextResponse.next({ request: { headers } });
  }

  headers.set('x-lang', 'pt');
  headers.set('x-pathname', pathname);
  const url = req.nextUrl.clone();
  url.pathname = pathname === '/' ? '/pt' : `/pt${pathname}`;
  return NextResponse.rewrite(url, { request: { headers } });
}

export const config = {
  matcher: ['/((?!_next/|favicon.ico|robots.txt|sitemap.xml|.*\\..*).*)'],
};
