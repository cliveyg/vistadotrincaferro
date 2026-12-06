import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import '@fontsource/varela-round/latin-400.css';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://vistadotrincaferro.com'),
  title: {
    default: 'Vista do Trinca Ferro | Guesthouse',
    template: '%s | Vista do Trinca Ferro',
  },
  description: 'Vista do Trinca Ferro, a small guesthouse. Rooms, grounds, availability and booking.',
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#8a4a2b',
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Set by src/middleware.ts from the URL prefix.
  const lang = (await headers()).get('x-lang') === 'en' ? 'en-GB' : 'pt-BR';
  return (
    <html lang={lang}>
      <body>{children}</body>
    </html>
  );
}
