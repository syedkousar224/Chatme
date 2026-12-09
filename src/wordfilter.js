// Masks common abusive words with asterisks. It is a light safety net, not a full moderation system:
// reports and moderators remain the real protection. Matches whole words (plus simple endings),
// so ordinary words that merely contain a bad word are left alone.
const WORDS = [
  'fuck', 'fucker', 'fucking', 'motherfucker', 'shit', 'bullshit', 'bitch', 'asshole', 'bastard', 'dick', 'cunt',
  'slut', 'whore', 'faggot', 'retard', 'nigger', 'nigga', 'porn', 'pussy', 'cock', 'wanker',
  // common abuse in Hindi and Urdu, written in English letters
  'madarchod', 'behenchod', 'bhenchod', 'bhosdike', 'bhosdi', 'chutiya', 'chutiye', 'gandu', 'randi', 'harami', 'lauda', 'lund',
];
const LEET = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's' };
const RE = new RegExp('(?<![a-z])(?:' + WORDS.join('|') + ')(?:s|es|ed|ing|er|ers|y)?(?![a-z])', 'gi');

function mask(text) {
  const s = String(text || '');
  // look at a de-obfuscated copy (f*ck-style tricks stay as typed, but "sh1t" and "b!tch" are caught)
  const plain = s.replace(/[01345 7@$]/g, (c) => (c === ' ' ? ' ' : LEET[c] || c)).replace(/!/g, 'i');
  let out = '';
  let last = 0;
  RE.lastIndex = 0;
  let m;
  while ((m = RE.exec(plain))) {
    out += s.slice(last, m.index) + '*'.repeat(m[0].length);
    last = m.index + m[0].length;
  }
  return out + s.slice(last);
}

module.exports = { mask };
