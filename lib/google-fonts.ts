// Google Fonts catalog + on-demand loader for certificate typography.

export type GoogleFontCategory = 'script' | 'serif' | 'sans-serif' | 'display' | 'monospace' | 'arabic' | 'bengali';

export interface GoogleFontEntry {
  family: string;
  category: GoogleFontCategory;
}

export const GOOGLE_FONTS: GoogleFontEntry[] = [
  // ── Script / calligraphy (ideal for recipient names & signatures) ──
  { family: 'Dynalight', category: 'script' },
  { family: 'Fleur De Leah', category: 'script' },
  { family: 'Great Vibes', category: 'script' },
  { family: 'Allura', category: 'script' },
  { family: 'Alex Brush', category: 'script' },
  { family: 'Parisienne', category: 'script' },
  { family: 'Tangerine', category: 'script' },
  { family: 'Italianno', category: 'script' },
  { family: 'Pinyon Script', category: 'script' },
  { family: 'Sacramento', category: 'script' },
  { family: 'Satisfy', category: 'script' },
  { family: 'Courgette', category: 'script' },
  { family: 'Kaushan Script', category: 'script' },
  { family: 'Lobster', category: 'script' },
  { family: 'Lobster Two', category: 'script' },
  { family: 'Marck Script', category: 'script' },
  { family: 'Cookie', category: 'script' },
  { family: 'Yellowtail', category: 'script' },
  { family: 'Damion', category: 'script' },
  { family: 'Mr Dafoe', category: 'script' },
  { family: 'Mrs Saint Delafield', category: 'script' },
  { family: 'Monsieur La Doulaise', category: 'script' },
  { family: 'Leckerli One', category: 'script' },
  { family: 'Birthstone', category: 'script' },
  { family: 'Birthstone Bounce', category: 'script' },
  { family: 'Carattere', category: 'script' },
  { family: 'Corinthia', category: 'script' },
  { family: 'Ephesis', category: 'script' },
  { family: 'Fuggles', category: 'script' },
  { family: 'Gwendolyn', category: 'script' },
  { family: 'Imperial Script', category: 'script' },
  { family: 'Lavishly Yours', category: 'script' },
  { family: 'Licorice', category: 'script' },
  { family: 'Lovers Quarrel', category: 'script' },
  { family: 'Meow Script', category: 'script' },
  { family: 'Moon Dance', category: 'script' },
  { family: 'My Soul', category: 'script' },
  { family: 'Passions Conflict', category: 'script' },
  { family: 'Qwigley', category: 'script' },
  { family: 'Redressed', category: 'script' },
  { family: 'Rochester', category: 'script' },
  { family: 'Rouge Script', category: 'script' },
  { family: 'Seaweed Script', category: 'script' },
  { family: 'Send Flowers', category: 'script' },
  { family: 'Sofia', category: 'script' },
  { family: 'Stalemate', category: 'script' },
  { family: 'Style Script', category: 'script' },
  { family: 'The Girl Next Door', category: 'script' },
  { family: 'Updock', category: 'script' },
  { family: 'Vujahday Script', category: 'script' },
  { family: 'Whisper', category: 'script' },
  { family: 'Yesteryear', category: 'script' },
  { family: 'Dancing Script', category: 'script' },
  { family: 'Pacifico', category: 'script' },
  { family: 'Shadows Into Light', category: 'script' },
  { family: 'Reenie Beanie', category: 'script' },
  { family: 'Clicker Script', category: 'script' },
  { family: 'Arizonia', category: 'script' },
  { family: 'Grand Hotel', category: 'script' },
  { family: 'Niconne', category: 'script' },
  { family: 'Norican', category: 'script' },
  { family: 'Oleo Script', category: 'script' },
  { family: 'Oleo Script Swash Caps', category: 'script' },
  { family: 'Puppies Play', category: 'script' },
  { family: 'Ruthie', category: 'script' },
  { family: 'Seaweed Script', category: 'script' },
  { family: 'Sriracha', category: 'script' },
  { family: 'WindSong', category: 'script' },
  { family: 'Luxurious Script', category: 'script' },
  { family: 'Inspiration', category: 'script' },
  { family: 'Explora', category: 'script' },
  { family: 'Estonia', category: 'script' },
  { family: 'Comforter', category: 'script' },
  { family: 'Comforter Brush', category: 'script' },
  { family: 'MonteCarlo', category: 'script' },
  { family: 'Neonderthaw', category: 'script' },
  { family: 'Oooh Baby', category: 'script' },
  { family: 'Splash', category: 'script' },
  { family: 'Square Peg', category: 'script' },
  { family: 'Twinkle Star', category: 'script' },
  { family: 'Water Brush', category: 'script' },
  { family: 'Kolker Brush', category: 'script' },
  { family: 'Ingrid Darling', category: 'script' },
  { family: 'Babylonica', category: 'script' },
  { family: 'Caveat', category: 'script' },
  { family: 'Kalam', category: 'script' },

  // ── Serif / classic certificate type ──
  { family: 'Cinzel', category: 'serif' },
  { family: 'Cinzel Decorative', category: 'serif' },
  { family: 'Playfair Display', category: 'serif' },
  { family: 'Playfair Display SC', category: 'serif' },
  { family: 'Cormorant', category: 'serif' },
  { family: 'Cormorant Garamond', category: 'serif' },
  { family: 'Cormorant Infant', category: 'serif' },
  { family: 'Cormorant Upright', category: 'serif' },
  { family: 'Cormorant SC', category: 'serif' },
  { family: 'EB Garamond', category: 'serif' },
  { family: 'Libre Baskerville', category: 'serif' },
  { family: 'Baskervville', category: 'serif' },
  { family: 'Bodoni Moda', category: 'serif' },
  { family: 'Libre Bodoni', category: 'serif' },
  { family: 'Prata', category: 'serif' },
  { family: 'DM Serif Display', category: 'serif' },
  { family: 'DM Serif Text', category: 'serif' },
  { family: 'Lora', category: 'serif' },
  { family: 'Merriweather', category: 'serif' },
  { family: 'Crimson Text', category: 'serif' },
  { family: 'Crimson Pro', category: 'serif' },
  { family: 'Spectral', category: 'serif' },
  { family: 'Spectral SC', category: 'serif' },
  { family: 'Cardo', category: 'serif' },
  { family: 'Marcellus', category: 'serif' },
  { family: 'Marcellus SC', category: 'serif' },
  { family: 'Forum', category: 'serif' },
  { family: 'Julius Sans One', category: 'serif' },
  { family: 'Oranienbaum', category: 'serif' },
  { family: 'Gilda Display', category: 'serif' },
  { family: 'Italiana', category: 'serif' },
  { family: 'Bellefair', category: 'serif' },
  { family: 'Rozha One', category: 'serif' },
  { family: 'Abril Fatface', category: 'serif' },
  { family: 'Yeseva One', category: 'serif' },
  { family: 'Noto Serif Display', category: 'serif' },
  { family: 'Noto Serif', category: 'serif' },
  { family: 'Old Standard TT', category: 'serif' },
  { family: 'PT Serif', category: 'serif' },
  { family: 'Source Serif 4', category: 'serif' },
  { family: 'Frank Ruhl Libre', category: 'serif' },
  { family: 'Zilla Slab', category: 'serif' },
  { family: 'Arvo', category: 'serif' },
  { family: 'Slabo 27px', category: 'serif' },
  { family: 'Fraunces', category: 'serif' },
  { family: 'Amiri', category: 'serif' },
  { family: 'Bitter', category: 'serif' },
  { family: 'Coustard', category: 'serif' },
  { family: 'Domine', category: 'serif' },
  { family: 'Gabriela', category: 'serif' },
  { family: 'Gelasio', category: 'serif' },
  { family: 'Hepta Slab', category: 'serif' },
  { family: 'Inknut Antiqua', category: 'serif' },
  { family: 'Junge', category: 'serif' },
  { family: 'Kreon', category: 'serif' },
  { family: 'Lustria', category: 'serif' },
  { family: 'Manuale', category: 'serif' },
  { family: 'Mate', category: 'serif' },
  { family: 'Noticia Text', category: 'serif' },
  { family: 'Neuton', category: 'serif' },
  { family: 'Petrona', category: 'serif' },
  { family: 'Quattrocento', category: 'serif' },
  { family: 'Rufina', category: 'serif' },
  { family: 'Tinos', category: 'serif' },
  { family: 'Trirong', category: 'serif' },
  { family: 'Vidaloka', category: 'serif' },
  { family: 'Volkhov', category: 'serif' },

  // ── Sans-serif ──
  { family: 'Inter', category: 'sans-serif' },
  { family: 'Roboto', category: 'sans-serif' },
  { family: 'Open Sans', category: 'sans-serif' },
  { family: 'Lato', category: 'sans-serif' },
  { family: 'Montserrat', category: 'sans-serif' },
  { family: 'Poppins', category: 'sans-serif' },
  { family: 'Raleway', category: 'sans-serif' },
  { family: 'Ubuntu', category: 'sans-serif' },
  { family: 'Nunito', category: 'sans-serif' },
  { family: 'Nunito Sans', category: 'sans-serif' },
  { family: 'Work Sans', category: 'sans-serif' },
  { family: 'DM Sans', category: 'sans-serif' },
  { family: 'Manrope', category: 'sans-serif' },
  { family: 'Rubik', category: 'sans-serif' },
  { family: 'Karla', category: 'sans-serif' },
  { family: 'Mulish', category: 'sans-serif' },
  { family: 'Outfit', category: 'sans-serif' },
  { family: 'Plus Jakarta Sans', category: 'sans-serif' },
  { family: 'Sora', category: 'sans-serif' },
  { family: 'Space Grotesk', category: 'sans-serif' },
  { family: 'Lexend', category: 'sans-serif' },
  { family: 'Barlow', category: 'sans-serif' },
  { family: 'Barlow Condensed', category: 'sans-serif' },
  { family: 'Fira Sans', category: 'sans-serif' },
  { family: 'Source Sans 3', category: 'sans-serif' },
  { family: 'IBM Plex Sans', category: 'sans-serif' },
  { family: 'Noto Sans', category: 'sans-serif' },
  { family: 'Oxygen', category: 'sans-serif' },
  { family: 'Cabin', category: 'sans-serif' },
  { family: 'Questrial', category: 'sans-serif' },
  { family: 'Josefin Sans', category: 'sans-serif' },
  { family: 'Quicksand', category: 'sans-serif' },
  { family: 'Asap', category: 'sans-serif' },
  { family: 'Assistant', category: 'sans-serif' },
  { family: 'Heebo', category: 'sans-serif' },
  { family: 'Hind', category: 'sans-serif' },
  { family: 'Titillium Web', category: 'sans-serif' },
  { family: 'Arimo', category: 'sans-serif' },
  { family: 'Dosis', category: 'sans-serif' },
  { family: 'PT Sans', category: 'sans-serif' },
  { family: 'Signika', category: 'sans-serif' },
  { family: 'Varela Round', category: 'sans-serif' },
  { family: 'Exo 2', category: 'sans-serif' },
  { family: 'Chakra Petch', category: 'sans-serif' },
  { family: 'Rajdhani', category: 'sans-serif' },
  { family: 'Kanit', category: 'sans-serif' },
  { family: 'Prompt', category: 'sans-serif' },
  { family: 'Maven Pro', category: 'sans-serif' },
  { family: 'Muli', category: 'sans-serif' },
  { family: 'Noto Sans Display', category: 'sans-serif' },
  { family: 'Red Hat Display', category: 'sans-serif' },
  { family: 'Red Hat Text', category: 'sans-serif' },
  { family: 'Urbanist', category: 'sans-serif' },
  { family: 'Figtree', category: 'sans-serif' },
  { family: 'Be Vietnam Pro', category: 'sans-serif' },
  { family: 'Epilogue', category: 'sans-serif' },
  { family: 'Public Sans', category: 'sans-serif' },
  { family: 'Archivo', category: 'sans-serif' },
  { family: 'Archivo Black', category: 'sans-serif' },
  { family: 'Anton', category: 'sans-serif' },
  { family: 'Oswald', category: 'sans-serif' },
  { family: 'Teko', category: 'sans-serif' },
  { family: 'Bebas Neue', category: 'sans-serif' },

  // ── Display / decorative ──
  { family: 'Alfa Slab One', category: 'display' },
  { family: 'Audiowide', category: 'display' },
  { family: 'Bungee', category: 'display' },
  { family: 'Chonburi', category: 'display' },
  { family: 'Faster One', category: 'display' },
  { family: 'Fredoka', category: 'display' },
  { family: 'Fugaz One', category: 'display' },
  { family: 'Monoton', category: 'display' },
  { family: 'Orbitron', category: 'display' },
  { family: 'Righteous', category: 'display' },
  { family: 'Russo One', category: 'display' },
  { family: 'Squada One', category: 'display' },
  { family: 'Staatliches', category: 'display' },
  { family: 'Titan One', category: 'display' },
  { family: 'Bowlby One SC', category: 'display' },
  { family: 'Passion One', category: 'display' },
  { family: 'Patua One', category: 'display' },
  { family: 'Racing Sans One', category: 'display' },
  { family: 'Shrikhand', category: 'display' },
  { family: 'Special Elite', category: 'display' },
  { family: 'Rye', category: 'display' },
  { family: 'Bree Serif', category: 'display' },
  { family: 'Chewy', category: 'display' },
  { family: 'Lilita One', category: 'display' },
  { family: 'Luckiest Guy', category: 'display' },
  { family: 'Peralta', category: 'display' },
  { family: 'Rammetto One', category: 'display' },
  { family: 'Ultra', category: 'display' },

  // ── Monospace ──
  { family: 'Roboto Mono', category: 'monospace' },
  { family: 'JetBrains Mono', category: 'monospace' },
  { family: 'Space Mono', category: 'monospace' },
  { family: 'Fira Code', category: 'monospace' },
  { family: 'IBM Plex Mono', category: 'monospace' },
  { family: 'Courier Prime', category: 'monospace' },
  { family: 'Inconsolata', category: 'monospace' },
  { family: 'Source Code Pro', category: 'monospace' },
  { family: 'Ubuntu Mono', category: 'monospace' },
  { family: 'PT Mono', category: 'monospace' },

  // ── Arabic / Islamic ──
  { family: 'Amiri Quran', category: 'arabic' },
  { family: 'Scheherazade New', category: 'arabic' },
  { family: 'Reem Kufi', category: 'arabic' },
  { family: 'Tajawal', category: 'arabic' },
  { family: 'Cairo', category: 'arabic' },
  { family: 'Almarai', category: 'arabic' },
  { family: 'Changa', category: 'arabic' },
  { family: 'El Messiri', category: 'arabic' },
  { family: 'Lateef', category: 'arabic' },
  { family: 'Markazi Text', category: 'arabic' },
  { family: 'Noto Naskh Arabic', category: 'arabic' },
  { family: 'Noto Kufi Arabic', category: 'arabic' },
  { family: 'Rakkas', category: 'arabic' },
  { family: 'Jomhuria', category: 'arabic' },
  { family: 'Lalezar', category: 'arabic' },
  { family: 'Katibeh', category: 'arabic' },
  { family: 'Aref Ruqaa', category: 'arabic' },
  { family: 'Mirza', category: 'arabic' },

  // ── Bengali ──
  { family: 'Hind Siliguri', category: 'bengali' },
  { family: 'Noto Sans Bengali', category: 'bengali' },
  { family: 'Baloo Da 2', category: 'bengali' },
  { family: 'Atma', category: 'bengali' },
  { family: 'Mina', category: 'bengali' },
];

// Deduplicate (some families may be added twice while curating).
const seenFamilies = new Set<string>();
export const GOOGLE_FONT_FAMILIES: string[] = GOOGLE_FONTS
  .filter(f => {
    const key = f.family.toLowerCase();
    if (seenFamilies.has(key)) return false;
    seenFamilies.add(key);
    return true;
  })
  .map(f => f.family);

export function normalizeFontFamily(value?: string | null): string {
  return String(value || '')
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .replace(/[^A-Za-z0-9 '&.\-]/g, '')
    .trim()
    .slice(0, 80);
}

export function googleFontHref(families: string[]): string {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const raw of families) {
    const family = normalizeFontFamily(raw);
    const key = family.toLowerCase();
    if (!family || seen.has(key)) continue;
    seen.add(key);
    unique.push(family);
  }
  if (unique.length === 0) return '';
  const familiesParam = unique
    .map(f => `family=${encodeURIComponent(f).replace(/%20/g, '+')}`)
    .join('&');
  return `https://fonts.googleapis.com/css2?${familiesParam}&display=swap`;
}

const loadedLinks = new Map<string, Promise<void>>();

/** Load a single Google Font into the current document (client only). */
export function loadGoogleFont(family: string): Promise<void> {
  if (typeof document === 'undefined') return Promise.resolve();
  const normalized = normalizeFontFamily(family);
  if (!normalized) return Promise.resolve();
  const key = normalized.toLowerCase();
  const existing = loadedLinks.get(key);
  if (existing) return existing;

  const promise = new Promise<void>((resolve) => {
    const href = googleFontHref([normalized]);
    const already = Array.from(document.head.querySelectorAll('link[data-gfont]'))
      .some(el => (el as HTMLLinkElement).getAttribute('data-gfont') === key);
    const finish = async () => {
      try {
        if (document.fonts && typeof document.fonts.load === 'function') {
          await document.fonts.load(`40px "${normalized}"`);
        }
      } catch {}
      resolve();
    };
    if (already) {
      finish();
      return;
    }
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.setAttribute('data-gfont', key);
    link.onload = () => finish();
    link.onerror = () => resolve();
    document.head.appendChild(link);
    setTimeout(finish, 2500);
  });
  loadedLinks.set(key, promise);
  return promise;
}

/** Load several Google Fonts at once. */
export function loadGoogleFonts(families: (string | undefined | null)[]): Promise<void> {
  return Promise.all(
    families.filter(Boolean).map(f => loadGoogleFont(String(f))),
  ).then(() => undefined);
}

let allFontsPromise: Promise<string[]> | null = null;

/** Fetch the complete Google Fonts catalog metadata when available (client only). */
export function fetchAllGoogleFonts(): Promise<string[]> {
  if (typeof fetch === 'undefined') return Promise.resolve([]);
  if (allFontsPromise) return allFontsPromise;
  allFontsPromise = fetch('https://fonts.google.com/metadata/fonts', { cache: 'force-cache' })
    .then(async res => {
      if (!res.ok) return [];
      const text = await res.text();
      const cleaned = text.replace(/^\)\]\}'/, '');
      const json = JSON.parse(cleaned);
      const list: any[] = Array.isArray(json?.familyMetadataList) ? json.familyMetadataList : [];
      return list
        .map(item => normalizeFontFamily(item?.family))
        .filter(Boolean);
    })
    .catch(() => []);
  return allFontsPromise;
}
