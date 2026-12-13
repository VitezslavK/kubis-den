import { useKlic } from '../jadro/uloziste.js';
import { nactiDen, klicDne } from '../jadro/model.js';

const SLOVA = [
  [/web|stránk|wordpress|klient|kubis/i, 'weby'],
  [/akadem|claude|lekc|kurz/i, 'akademie'],
  [/gym|trénink|posil|běh|cvič|klik|dřep|shyb|plank|protah/i, 'gym'],
  [/škol|úkol do|test|písemk|učit/i, 'skola'],
  [/jídl|oběd|večeř|snídan|svač/i, 'jidlo'],
  [/vlak|cesta|autobus/i, 'cesta'],
  [/práce|prac|směn/i, 'prace'],
  [/youtube|instagram|reels|tiktok/i, 'flakani'],
];

export function odhadKategorie(text) {
  for (const [re, kat] of SLOVA) if (re.test(text)) return kat;
  return 'jine';
}

export function useDen(datum) {
  useKlic(klicDne(datum), {});
  return nactiDen(datum);
}
