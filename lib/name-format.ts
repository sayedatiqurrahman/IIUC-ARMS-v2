export function formatPersonName(value: unknown): string {
  return String(value ?? '')
    .normalize('NFC')
    .trim()
    .replace(/[\s\-–—]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((word) => {
      const letters = Array.from(word)
        .filter((ch) => ch.toLocaleLowerCase('en-US') !== ch.toLocaleUpperCase('en-US'))
        .join('');
      if (!letters) return word;
      const upper = letters.toLocaleUpperCase('en-US');
      const lower = letters.toLocaleLowerCase('en-US');
      if (letters !== upper && letters !== lower) return word;
      let out = '';
      let capitalizeNext = true;
      for (const ch of Array.from(word)) {
        const isCased = ch.toLocaleLowerCase('en-US') !== ch.toLocaleUpperCase('en-US');
        if (isCased) {
          out += capitalizeNext ? ch.toLocaleUpperCase('en-US') : ch.toLocaleLowerCase('en-US');
          capitalizeNext = false;
        } else {
          out += ch;
          capitalizeNext = true;
        }
      }
      return out;
    })
    .join(' ');
}
