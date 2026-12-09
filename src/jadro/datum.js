export function den(d = new Date()) {
  return d.toLocaleDateString('sv-SE');
}

export function posun(datum, dny) {
  const d = new Date(datum + 'T12:00:00');
  d.setDate(d.getDate() + dny);
  return den(d);
}

export function dnes() {
  return den();
}

export function zitra() {
  return posun(dnes(), 1);
}

const DNY = ['neděle', 'pondělí', 'úterý', 'středa', 'čtvrtek', 'pátek', 'sobota'];

export function nazevDne(datum) {
  return DNY[new Date(datum + 'T12:00:00').getDay()];
}

export function hezkyDen(datum) {
  if (datum === dnes()) return 'Dnes';
  if (datum === zitra()) return 'Zítra';
  if (datum === posun(dnes(), -1)) return 'Včera';
  const d = new Date(datum + 'T12:00:00');
  return `${nazevDne(datum)} ${d.getDate()}. ${d.getMonth() + 1}.`;
}

export function dlouhyDen(datum) {
  const d = new Date(datum + 'T12:00:00');
  const n = nazevDne(datum);
  return `${n[0].toUpperCase()}${n.slice(1)} ${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()}`;
}

export function cas(ms) {
  return new Date(ms).toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' });
}

export function minuty(min) {
  min = Math.round(min);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export function stopky(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const dd = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${dd(m)}:${dd(sec)}` : `${dd(m)}:${dd(sec)}`;
}

// „HH:MM“ v daném dni → ms
export function zHodin(datum, hhmm) {
  return new Date(`${datum}T${hhmm}:00`).getTime();
}

export function naHodiny(ms) {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function poslednichDni(n, od = dnes()) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) out.push(posun(od, -i));
  return out;
}
