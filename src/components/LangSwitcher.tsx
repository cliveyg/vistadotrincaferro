import { headers } from 'next/headers';
import type { Lang } from '@/i18n';
import { alternatePath } from '@/lib/routes';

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

// Server-rendered <details> dropdown: works without client JavaScript.
export async function LangSwitcher({ lang }: { lang: Lang }) {
  // Set by src/middleware.ts to the path the visitor requested, e.g. /en/chalets/beija-flor.
  const requested = (await headers()).get('x-pathname') ?? '/';

  const options = [
    { code: 'pt' as const, label: 'Português, BR', href: await alternatePath(requested, 'pt'), Flag: FlagBr },
    { code: 'en' as const, label: 'English, UK', href: await alternatePath(requested, 'en'), Flag: FlagUk },
  ];
  const current = options.find((o) => o.code === lang)!;
  const CurrentFlag = current.Flag;

  return (
    <details className="lang-menu">
      <summary>
        <span className="flag"><CurrentFlag /></span>
        <span className="lang-label">{current.label}</span>
        <span className="chev" aria-hidden="true">▾</span>
      </summary>
      <ul>
        {options.map((o) => (
          <li key={o.code}>
            <a
              href={o.href}
              hrefLang={o.code === 'pt' ? 'pt-BR' : 'en-GB'}
              aria-current={o.code === lang ? 'true' : undefined}
            >
              <span className="flag"><o.Flag /></span>
              <span className="lang-label">{o.label}</span>
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
