export const LANGS = ['pt', 'en', 'fr', 'es'] as const;
export type Lang = (typeof LANGS)[number];

export function isLang(s: string): s is Lang {
  return (LANGS as readonly string[]).includes(s);
}

export const INTL_LOCALE: Record<Lang, string> = { pt: 'pt-BR', en: 'en-GB', fr: 'fr-FR', es: 'es-ES' };

// Portuguese is the default and sits at the root. The other languages have a prefix.
const prefix = (lang: Lang) => (lang === 'pt' ? '' : `/${lang}`);

/** `path` has no leading slash. */
export function localHref(lang: Lang, path = ''): string {
  return `${prefix(lang)}/${path}`.replace(/\/$/, '') || '/';
}

// Gallery URL segment per language, e.g. /galeria/<slug>, /en/gallery/<slug>, /fr/galerie/<slug>.
const GALLERY_SEGMENT: Record<Lang, string> = { pt: 'galeria', en: 'gallery', fr: 'galerie', es: 'galeria' };

export function galleryHref(lang: Lang, slug: string): string {
  return `${prefix(lang)}/${GALLERY_SEGMENT[lang]}/${slug}`;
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
    menu: 'Menu',
    switchLang: 'Português',
    notFound: 'Página não encontrada.',
    home: 'Início',
    aboutTitle: 'Conheça o espaço',
    stayCta: 'Ver mais',
    from: 'A partir de',
    perNight: 'por noite',
    photosTitle: 'Fotos',
    noPhotos: 'Ainda não há fotos.',
    source: 'fonte',
    groundsTitle: 'Área externa',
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
    menu: 'Menu',
    switchLang: 'English',
    notFound: 'Page not found.',
    home: 'Home',
    aboutTitle: 'Discover the property',
    stayCta: 'Learn more',
    from: 'From',
    perNight: 'per night',
    photosTitle: 'Photos',
    noPhotos: 'No photos yet.',
    source: 'source',
    groundsTitle: 'Grounds',
  },
  fr: {
    tagline: 'Petite pension avec trois hébergements et la propriété entière pour des séjours exclusifs.',
    accommodation: 'Hébergements',
    availability: 'Disponibilité',
    viewCalendar: 'Voir disponibilités et tarifs',
    available: 'Disponible',
    unavailable: 'Indisponible',
    pricePerNight: 'Prix par nuit',
    previous: 'Précédent',
    next: 'Suivant',
    wholePropertyNote: 'Réserver la propriété entière bloque tous les hébergements aux mêmes dates.',
    roomNote: 'Si la propriété entière est réservée à une date, cet hébergement est indisponible ce jour-là.',
    menu: 'Menu',
    switchLang: 'Français',
    notFound: 'Page introuvable.',
    home: 'Accueil',
    aboutTitle: 'Découvrez la propriété',
    stayCta: 'En savoir plus',
    from: 'À partir de',
    perNight: 'par nuit',
    photosTitle: 'Photos',
    noPhotos: 'Il n’y a pas encore de photos.',
    source: 'source',
    groundsTitle: 'Espaces extérieurs',
  },
  es: {
    tagline: 'Pequeña posada con tres alojamientos y la propiedad completa para reservas exclusivas.',
    accommodation: 'Alojamientos',
    availability: 'Disponibilidad',
    viewCalendar: 'Ver disponibilidad y precios',
    available: 'Disponible',
    unavailable: 'No disponible',
    pricePerNight: 'Precio por noche',
    previous: 'Anterior',
    next: 'Siguiente',
    wholePropertyNote: 'Reservar la propiedad completa bloquea todos los alojamientos en las mismas fechas.',
    roomNote: 'Si la propiedad completa se reserva en una fecha, este alojamiento no está disponible ese día.',
    menu: 'Menú',
    switchLang: 'Español',
    notFound: 'Página no encontrada.',
    home: 'Inicio',
    aboutTitle: 'Conozca la propiedad',
    stayCta: 'Ver más',
    from: 'Desde',
    perNight: 'por noche',
    photosTitle: 'Fotos',
    noPhotos: 'Todavía no hay fotos.',
    source: 'fuente',
    groundsTitle: 'Exteriores',
  },
} as const;

export type Dict = Record<keyof (typeof dictionaries)['pt'], string>;

export function t(lang: Lang): Dict {
  return dictionaries[lang];
}
