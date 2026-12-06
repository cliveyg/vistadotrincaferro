import { describe, expect, it } from 'vitest';
import { getUnitByPath } from '@/lib/calendar';
import { alternatePath } from '@/lib/routes';

describe('language-specific unit URLs', () => {
  it('resolves each unit only by its own language path', async () => {
    expect((await getUnitByPath('chales/beija-flor', 'pt'))?.name_en).toBe('Beija-Flor Chalet');
    expect(await getUnitByPath('chales/beija-flor', 'en')).toBeNull();
    expect((await getUnitByPath('chalets/beija-flor', 'en'))?.name_pt).toBe('Chalé Beija-Flor');
  });

  it('maps a page to its equivalent in the other language', async () => {
    expect(await alternatePath('/chales/beija-flor', 'en')).toBe('/en/chalets/beija-flor');
    expect(await alternatePath('/en/chalets/beija-flor', 'pt')).toBe('/chales/beija-flor');
    expect(await alternatePath('/en/toucan-house', 'pt')).toBe('/casa-tucano');
    expect(await alternatePath('/galeria/beija-flor', 'en')).toBe('/en/gallery/beija-flor');
    expect(await alternatePath('/en', 'pt')).toBe('/');
    expect(await alternatePath('/chales/beija-flor', 'fr')).toBe('/fr/chalets/beija-flor');
    expect(await alternatePath('/fr/maison-toucan', 'es')).toBe('/es/casa-tucan');
    expect(await alternatePath('/es/galeria/beija-flor', 'fr')).toBe('/fr/galerie/beija-flor');
  });
});
