export const LANGS = ['pt', 'en'] as const;
export type Lang = (typeof LANGS)[number];

export function isLang(s: string): s is Lang {
  return (LANGS as readonly string[]).includes(s);
}

export const INTL_LOCALE: Record<Lang, string> = { pt: 'pt-BR', en: 'en-GB' };

/** Portuguese is served at the root; English under /en. `path` has no leading slash. */
export function localHref(lang: Lang, path = ''): string {
  const base = lang === 'en' ? '/en' : '';
  return `${base}/${path}`.replace(/\/$/, '') || '/';
}

export function fmtMoney(cents: number, lang: Lang): string {
  return new Intl.NumberFormat(INTL_LOCALE[lang], {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

const dictionaries = {
  pt: {
    tagline: 'Pousada pequena com três acomodações e a propriedade inteira para reservas exclusivas.',
    accommodation: 'Acomodações',
    availability: 'Disponibilidade',
    viewCalendar: 'Ver disponibilidade e preços',
    available: 'Disponível',
    unavailable: 'Indisponível',
    pricePerNight: 'Preço por noite',
    previous: 'Anterior',
    next: 'Próximo',
    wholePropertyNote: 'Reservar a propriedade inteira bloqueia todas as acomodações nas mesmas datas.',
    roomNote: 'Se a propriedade inteira for reservada em uma data, esta acomodação fica indisponível nesse dia.',
    switchLang: 'English',
    notFound: 'Página não encontrada.',
    home: 'Início',
    aboutTitle: 'Conheça o espaço',
    stayCta: 'Ver mais',
    from: 'A partir de',
    perNight: 'por noite',
  },
  en: {
    tagline: 'A small guesthouse with three stays and the whole property for exclusive bookings.',
    accommodation: 'Accommodation',
    availability: 'Availability',
    viewCalendar: 'View availability and prices',
    available: 'Available',
    unavailable: 'Unavailable',
    pricePerNight: 'Price per night',
    previous: 'Previous',
    next: 'Next',
    wholePropertyNote: 'Booking the whole property blocks every accommodation for the same dates.',
    roomNote: 'If the whole property is booked on a date, this stay is unavailable that day.',
    switchLang: 'Português',
    notFound: 'Page not found.',
    home: 'Home',
    aboutTitle: 'Discover the property',
    stayCta: 'Learn more',
    from: 'From',
    perNight: 'per night',
  },
};

export type Dict = Record<keyof (typeof dictionaries)['pt'], string>;

export function t(lang: Lang): Dict {
  return dictionaries[lang];
}
