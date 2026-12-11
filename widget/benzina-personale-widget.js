// Benzina personale — widget Scriptable (uso personale, non commerciale)
// Mostra il distributore piu' economico vicino a casa, con il risparmio
// calcolato sui tuoi litri. Dati: open data MIMIT Osservaprezzi carburanti,
// licenza IODL 2.0. Prezzi autodichiarati dai gestori, in vigore alle 8:00
// della data indicata nel JSON: possono differire dal prezzo alla pompa.
//
// INSTALLAZIONE:
// 1) Installa l'app gratuita "Scriptable" da App Store.
// 2) Apri Scriptable, tocca +, incolla tutto questo script, dagli un nome
//    (es. "Benzina vicino a casa").
// 3) Cambia la CONFIGURAZIONE qui sotto: URL del sito Netlify, il tuo
//    comune, carburante, self/servito e i litri che fai di solito.
//    Per condividerlo: manda questo file, ognuno cambia solo queste righe.
// 4) Home iPhone: tieni premuto, +, cerca Scriptable, scegli la dimensione
//    grande (consigliata con due carburanti; media va bene con uno), poi tieni premuto il widget > Modifica widget > Script: scegli
//    questo script. iOS aggiorna i widget a intervalli suoi, non in tempo
//    reale: la data prezzi nel widget dice sempre quanto sono freschi.
//
// ============================ CONFIGURAZIONE ==============================
// URL base del sito personale su Netlify, SENZA slash finale.
// >>> DA SOSTITUIRE dopo il deploy con l'URL vero, es:
//     const SITE_URL = "https://nome-scelto.netlify.app";
const SITE_URL = "https://benzina-carbonera.netlify.app";
// Il tuo comune e provincia (devono essere nelle province coperte dal
// JSON leggero: TV, VE, PD, VI, BL, PN, UD). In alternativa coordinate:
// se imposti lat/lon, il comune viene ignorato.
const HOME = { comune: "Carbonera", provincia: "TV", lat: null, lon: null };
// Carburanti da mostrare: uno o due (bi-fuel). Ogni voce: carburante
// (benzina | gasolio | gpl | metano), modalita' (self | servito) e litri
// che fai di solito (metano: kg) per il calcolo del risparmio.
// Esempio bi-fuel benzina+GPL qui sotto; per un solo carburante lascia
// una sola voce nell'elenco.
const FUELS = [
  { fuel: "benzina", mode: "self", litri: 37 },
  { fuel: "gpl", mode: "self", litri: 32 },
];
// Raggio di ricerca dal centro del comune, in km.
const RADIUS_KM = 15;
// ==========================================================================

// Dati giornalieri aggiornati da GitHub Actions: URL raw del widget.json.
// Dati giornalieri dal repo GitHub.
// Finche' il segnaposto non e' sostituito, usa i dati del sito Netlify.
const DATA_URL_OVERRIDE = "https://raw.githubusercontent.com/andreadrrrose/benzina-personale/main/site/data/widget.json";
const DATA_URL = DATA_URL_OVERRIDE;

function distKm(a, b, c, d) {
  if ([a, b, c, d].some(v => v == null)) return null;
  const R = 6371, t = x => x * Math.PI / 180;
  const h = Math.sin(t(c - a) / 2) ** 2 + Math.cos(t(a)) * Math.cos(t(c)) * Math.sin(t(d - b) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const fmt = (n, dec) => n.toFixed(dec).replace(".", ",");

function baseWidget() {
  const w = new ListWidget();
  w.backgroundColor = new Color("#070b12");
  w.setPadding(14, 16, 14, 16);
  const title = w.addText("Benzina vicino a casa");
  title.textColor = new Color("#a7b4c6");
  title.font = Font.semiboldSystemFont(12);
  w.addSpacer(4);
  return w;
}

function errorWidget(w, msg) {
  const err = w.addText(msg);
  err.textColor = new Color("#ff8a7a");
  err.font = Font.systemFont(13);
  w.addSpacer(4);
  const hint = w.addText("Controlla SITE_URL e comune in testa allo script.");
  hint.textColor = new Color("#7e8da1");
  hint.font = Font.systemFont(11);
  return w;
}

async function buildWidget() {
  const w = baseWidget();
  let data;
  try {
    const req = new Request(DATA_URL);
    req.timeoutInterval = 20;
    data = await req.loadJSON();
  } catch (e) {
    return errorWidget(w, "Dati non raggiungibili (rete o URL da sostituire). Nessun prezzo mostrato, per non darti numeri vecchi.");
  }
  if (!data || !Array.isArray(data.impianti)) {
    return errorWidget(w, "Dati in formato inatteso. Nessun prezzo mostrato.");
  }

  // Centro di riferimento: coordinate impostate o centroide del comune.
  let lat = HOME.lat, lon = HOME.lon, place = HOME.comune;
  if (lat == null || lon == null) {
    const c = (data.comuni || []).find(x =>
      x.comune.toLowerCase() === HOME.comune.toLowerCase() && x.provincia === HOME.provincia);
    if (!c) {
      return errorWidget(w, `Comune ${HOME.comune} (${HOME.provincia}) non coperto dal JSON leggero (province: ${(data.province || []).join(", ")}).`);
    }
    lat = c.lat; lon = c.lon;
  }

  const LABEL = { benzina: "Benzina", gasolio: "Gasolio", gpl: "GPL", metano: "Metano" };
  let shown = 0;
  for (const cfg of FUELS.slice(0, 2)) {
    const key = cfg.fuel + "_" + cfg.mode;
    const pool = data.impianti
      .filter(s => s.pr[key] != null && s.lat != null)
      .map(s => ({ ...s, d: distKm(lat, lon, s.lat, s.lon) }))
      .filter(s => s.d != null && s.d <= RADIUS_KM)
      .sort((a, b) => a.pr[key] - b.pr[key]);
    const best = pool[0];
    if (shown > 0) w.addSpacer(8);
    const head = w.addText(LABEL[cfg.fuel] + " " + cfg.mode);
    head.textColor = new Color("#a7b4c6");
    head.font = Font.semiboldSystemFont(11);
    if (!best) {
      const none = w.addText(`Nessun distributore entro ${RADIUS_KM} km da ${place}.`);
      none.textColor = new Color("#ffb224");
      none.font = Font.systemFont(12);
      none.lineLimit = 2;
      shown++;
      continue;
    }
    const unit = cfg.fuel === "metano" ? "€/kg" : "€/l";
    const price = w.addText(fmt(best.pr[key], 3) + " " + unit);
    price.textColor = new Color("#b8f135");
    price.font = Font.boldSystemFont(FUELS.length > 1 ? 24 : 30);
    const who = w.addText(`${best.b || "Distributore"} · ${best.c} · ${fmt(best.d, 1)} km`);
    who.textColor = Color.white();
    who.font = Font.semiboldSystemFont(13);
    who.lineLimit = 1;
    if (best.a && FUELS.length === 1) {
      const addr = w.addText(best.a);
      addr.textColor = new Color("#a7b4c6");
      addr.font = Font.systemFont(11);
      addr.lineLimit = 1;
    }
    const media = data.medie_provinciali?.[HOME.provincia]?.[key]?.media;
    if (media != null) {
      const saving = (media - best.pr[key]) * cfg.litri;
      const unitQty = cfg.fuel === "metano" ? "kg" : "litri";
      const txt = saving > 0.005
        ? `Risparmi ${fmt(saving, 2)} € su ${cfg.litri} ${unitQty} vs media ${HOME.provincia}`
        : `In linea con la media ${HOME.provincia} (${fmt(media, 3)} ${unit})`;
      const sv = w.addText(txt);
      sv.textColor = new Color("#b8f135");
      sv.font = Font.systemFont(12);
      sv.lineLimit = 2;
    }
    shown++;
  }
  if (shown === 0) return errorWidget(w, "Nessun carburante configurato in testa allo script.");
  w.addSpacer(6);
  // Data prezzi sempre visibile; avviso esplicito se i dati sono vecchi.
  const ageDays = Math.floor((Date.now() - new Date(data.data_estrazione + "T08:00:00")) / 86400000);
  const stale = ageDays > 2;
  const foot = w.addText(
    `prezzi MIMIT 8:00 del ${data.data_estrazione}` +
    (stale ? ` · ATTENZIONE: dati di ${ageDays} giorni fa, potrebbero non essere attuali` : ""));
  foot.textColor = stale ? new Color("#ffb224") : new Color("#7e8da1");
  foot.font = Font.systemFont(10);
  foot.lineLimit = 2;
  return w;
}

const widget = await buildWidget();
// Tocca il widget per aprire il sito personale (se l'URL e' stato sostituito).
if (!SITE_URL.includes("DA-SOSTITUIRE")) widget.url = SITE_URL;
if (config.runsInWidget) {
  Script.setWidget(widget);
} else {
  await widget.presentLarge();
}
Script.complete();
