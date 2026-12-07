import { t, type Lang } from '@/i18n';

// Availability search. Submits as a plain GET form, so it works without JavaScript.
// Guests is recorded in the search but does not yet filter by room capacity.
export function BookingSearch({
  lang,
  units,
  values,
}: {
  lang: Lang;
  units: { id: number; label: string }[];
  values: { unit?: string; from?: string; to?: string; guests?: string };
}) {
  const d = t(lang);
  const today = new Date().toISOString().slice(0, 10);
  return (
    <form className="search-box" method="get" role="search" aria-label={d.searchTitle}>
      <div className="search-field search-dest">
        <label htmlFor="s-unit">{d.searchDestination}</label>
        <select id="s-unit" name="unit" defaultValue={values.unit ?? ''}>
          <option value="">{d.searchAll}</option>
          {units.map((u) => (
            <option key={u.id} value={u.id}>{u.label}</option>
          ))}
        </select>
      </div>
      <div className="search-field">
        <label htmlFor="s-from">{d.searchCheckIn}</label>
        <input id="s-from" name="from" type="date" min={today} defaultValue={values.from ?? ''} required />
      </div>
      <div className="search-field">
        <label htmlFor="s-to">{d.searchCheckOut}</label>
        <input id="s-to" name="to" type="date" min={today} defaultValue={values.to ?? ''} required />
      </div>
      <div className="search-field">
        <label htmlFor="s-guests">{d.searchGuests}</label>
        <input id="s-guests" name="guests" type="number" min={1} max={12} defaultValue={values.guests ?? '2'} />
      </div>
      <button type="submit" className="search-btn">{d.searchButton}</button>
    </form>
  );
}
