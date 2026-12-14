// Font Awesome 4.7 classes, loaded in src/app/layout.tsx. The TripAdvisor link is a placeholder until a URL exists.
const SOCIAL = [
  { label: 'Instagram', href: 'https://www.instagram.com/vistadotrincaferro/', icon: 'fa-instagram' },
  { label: 'Facebook', href: 'https://www.facebook.com/vistadotrincaferro/', icon: 'fa-facebook-square' },
  { label: 'TripAdvisor', href: '#', icon: 'fa-tripadvisor' },
  { label: 'WhatsApp', href: 'https://api.whatsapp.com/send?phone=5521999034001', icon: 'fa-whatsapp' },
  { label: 'Twitter', href: 'https://twitter.com/vistadotrincaferro', icon: 'fa-twitter' },
];

export function SiteFooter({ copyright }: { copyright: string }) {
  return (
    <footer className="site-footer">
      <ul className="social-links">
        {SOCIAL.map((s) => (
          <li key={s.label}>
            <a href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label}>
              <i className={`fa ${s.icon}`} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
      <p className="copyright">{copyright}</p>
    </footer>
  );
}
