import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import '@fontsource/manrope/latin-300.css';
import '@fontsource/manrope/latin-400.css';
// import '@fontsource/varela-round/latin-400.css'; // previous font, kept for reference
import 'font-awesome/css/font-awesome.min.css';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL('https://vistadotrincaferro.com'),
  title: {
    default: 'Vista do Trinca Ferro | Guesthouse',
    template: '%s | Vista do Trinca Ferro',
  },
  description: 'Vista do Trinca Ferro, a small guesthouse. Rooms, grounds, availability and booking.',
  robots: { index: true, follow: true },
  icons: { icon: '/images/trinca-ferro-favicon-v3.svg' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#f6d774',
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Set by src/middleware.ts from the URL prefix.
  const lang = { pt: 'pt-BR', en: 'en-GB', fr: 'fr-FR', es: 'es-ES' }[(await headers()).get('x-lang') ?? 'pt'] ?? 'pt-BR';
  return (
    <html lang={lang}>
      <body>{children}</body>
    </html>
  );
}
