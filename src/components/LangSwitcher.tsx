import type { Lang } from '@/i18n';
import { galleryHref } from '@/i18n';
import { alternatePath } from '@/lib/routes';
import { headers } from 'next/headers';

// Round flag icons drawn as simple inline SVG (no external images).
function FlagBr() {
  return (
    <svg viewBox="0 0 120 84" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <rect width="120" height="84" fill="#009c3b" />
      <path d="M60 8 L112 42 L60 76 L8 42 Z" fill="#ffdf00" />
      <circle cx="60" cy="42" r="20" fill="#002776" />
    </svg>
  );
}

function FlagUk() {
  return (
    <svg viewBox="0 0 60 30" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <rect width="60" height="30" fill="#012169" />
      <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
      <path d="M0,0 L60,30 M60,0 L0,30" stroke="#C8102E" strokeWidth="2" />
      <rect x="25" width="10" height="30" fill="#fff" />
      <rect y="10" width="60" height="10" fill="#fff" />
      <rect x="27" width="6" height="30" fill="#C8102E" />
      <rect y="12" width="60" height="6" fill="#C8102E" />
    </svg>
  );
}

function FlagFr() {
  return (
    <svg viewBox="0 0 3 2" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <rect width="1" height="2" fill="#0055a4" />
      <rect x="1" width="1" height="2" fill="#fff" />
      <rect x="2" width="1" height="2" fill="#ef4135" />
    </svg>
  );
}

function FlagEs() {
  return (
    <svg viewBox="0 0 3 2" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <rect width="3" height="2" fill="#c60b1e" />
      <rect y="0.5" width="3" height="1" fill="#ffc400" />
    </svg>
  );
}

const OPTIONS: { code: Lang; label: string; Flag: () => React.JSX.Element; hrefLang: string }[] = [
  { code: 'pt', label: 'Português, BR', Flag: FlagBr, hrefLang: 'pt-BR' },
  { code: 'en', label: 'English, UK', Flag: FlagUk, hrefLang: 'en-GB' },
  { code: 'fr', label: 'Français, FR', Flag: FlagFr, hrefLang: 'fr-FR' },
  { code: 'es', label: 'Español, ES', Flag: FlagEs, hrefLang: 'es-ES' },
];

// Server-rendered <details> dropdown: works without client JavaScript.
export async function LangSwitcher({ lang }: { lang: Lang }) {
  // Set by src/middleware.ts to the path the visitor requested, e.g. /en/chalets/beija-flor.
  const requested = (await headers()).get('x-pathname') ?? '/';
  const options = await Promise.all(
    OPTIONS.map(async (o) => ({ ...o, href: await alternatePath(requested, o.code) })),
  );
  const current = options.find((o) => o.code === lang)!;
  const CurrentFlag = current.Flag;

  return (
    <details className="lang-menu">
      <summary>
        <span className="flag"><CurrentFlag /></span>
        <span className="lang-label summary-label">{current.label}</span>
        <span className="chev" aria-hidden="true">▾</span>
      </summary>
      <ul>
        {options.map((o) => (
          <li key={o.code}>
            <a href={o.href} hrefLang={o.hrefLang} aria-current={o.code === lang ? 'true' : undefined}>
              <span className="flag"><o.Flag /></span>
              <span className="lang-label">{o.label}</span>
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
