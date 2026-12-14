// Parses the price/availability CSV: unit,date,price,open. The first line is always a header and is skipped.
//   unit  - room name or number (see UNIT_ALIASES), or the unit's url path
//   date  - DD/MM/YYYY
//   price - whole reais, 300-10000, e.g. 450 (blank keeps the existing price but closes the date)
//   open  - 1 open, 0 closed
export type ParsedRow = { line: number; unitKey: string; day: string; price: string; open: boolean };
export type ParseResult = { rows: ParsedRow[]; errors: { line: number; message: string }[] };

export function parseCalendarCsv(text: string): ParseResult {
  const rows: ParsedRow[] = [];
  const errors: { line: number; message: string }[] = [];
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);

  lines.forEach((raw, i) => {
    const line = i + 1;
    if (line === 1) return; // header row
    if (!raw.trim()) return;
    const cols = raw.split(',').map((c) => c.trim());

    if (cols.length !== 4) {
      errors.push({ line, message: 'Expected 4 columns: unit,date,price,open' });
      return;
    }
    const [unitKey, dateText, price, openText] = cols;
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(dateText);
    const day = m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
    const d = day ? new Date(`${day}T00:00:00Z`) : null;
    if (!day || !d || d.toISOString().slice(0, 10) !== day) {
      errors.push({ line, message: `Bad date "${dateText}" (use DD/MM/YYYY)` });
      return;
    }
    if (openText !== '1' && openText !== '0') {
      errors.push({ line, message: `Open must be 1 or 0, got "${openText}"` });
      return;
    }
    if (price !== '' && (!/^\d+$/.test(price) || Number(price) < 300 || Number(price) > 10000)) {
      errors.push({ line, message: `Bad price "${price}" (whole number from 300 to 10000)` });
      return;
    }
    // A blank price means the date has no price, so it is unavailable whatever the open flag says.
    rows.push({ line, unitKey, day, price, open: openText === '1' && price !== '' });
  });
  return { rows, errors };
}

export const priceToCents = (price: string) => Math.round(Number(price) * 100);
