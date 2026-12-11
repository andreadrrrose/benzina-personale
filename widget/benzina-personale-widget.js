// Benzina personale — widget Scriptable (uso personale, non commerciale)
// Mostra il distributore piu' economico vicino a te (o al comune impostato),
// con il risparmio
// calcolato sui tuoi litri. Dati: open data MIMIT Osservaprezzi carburanti,
// licenza IODL 2.0. Prezzi autodichiarati dai gestori, in vigore alle 8:00
// della data indicata nel JSON: possono differire dal prezzo alla pompa.
//
// INSTALLAZIONE:
// 1) Installa l'app gratuita "Scriptable" da App Store.
// 2) Apri Scriptable, tocca +, incolla tutto questo script, dagli un nome
//    (es. "Benzina vicino a casa").
// 3) Cambia la CONFIGURAZIONE qui sotto: URL del sito Netlify, il tuo
//    comune e MODELLO con il nome esatto scelto sul sito in "La tua auto"
//    (il sito te lo mostra pronto da copiare). Il widget ricava da solo
//    carburanti e litri del serbatoio dallo stesso database modelli.
//    Nota: sito e Scriptable sono app separate e NON condividono le
//    impostazioni (il sito salva nel browser), per questo il nome del
//    modello va scritto una volta anche qui. Per condividerlo: manda
//    questo file, ognuno cambia solo queste righe.
// 4) Home iPhone: tieni premuto, +, cerca Scriptable, scegli la dimensione
//    grande (consigliata con due carburanti; media va bene con uno), poi tieni premuto il widget > Modifica widget > Script: scegli
//    questo script. iOS aggiorna i widget a intervalli suoi, non in tempo
//    reale: la data prezzi nel widget dice sempre quanto sono freschi.
//
// ============================ CONFIGURAZIONE ==============================
// LOCALIZZAZIONE AUTOMATICA: true = il widget prova a usare la posizione
// attuale dell'iPhone, cosi' si adatta a dove ti trovi. Al primo uso iOS
// chiede il permesso di posizione per Scriptable: se lo neghi, o se la
// posizione non e' disponibile o e' fuori dalle province coperte dai dati
// leggeri (TV, VE, PD, VI, BL, PN, UD), il widget ripiega automaticamente
// sul comune HOME qui sotto, senza bloccarsi, e dichiara nel widget quale
// riferimento sta usando. La posizione e' chiesta con accuratezza
// permissiva (1 km, retry a 3 km): basta per i distributori entro 15 km
// ed evita i fallimenti tipici del GPS preciso in casa o in widget.
// Le coordinate restano sul telefono: servono solo
// a calcolare le distanze in locale e non vengono inviate a nessun server;
// l'unica rete usata e' il download dei prezzi gia' esistente.
// Metti false per usare sempre e solo il comune HOME.
const LOCALIZZAZIONE_AUTOMATICA = true;
// URL base del sito personale su Netlify, SENZA slash finale.
// >>> DA SOSTITUIRE dopo il deploy con l'URL vero, es:
//     const SITE_URL = "https://nome-scelto.netlify.app";
const SITE_URL = "https://benzina-carbonera.netlify.app";
// Comune di riserva (fallback) e provincia: usato se la localizzazione
// automatica e' spenta, negata, non disponibile o fuori copertura.
// Deve essere nelle province coperte dal JSON leggero:
// TV, VE, PD, VI, BL, PN, UD. In alternativa coordinate fisse:
// se imposti lat/lon, il comune viene ignorato come riferimento HOME.
const HOME = { comune: "Carbonera", provincia: "TV", lat: null, lon: null };
// MODELLO auto: nome ESATTO come nel database del sito (sezione
// "La tua auto", che dopo la selezione ti mostra la riga pronta da
// copiare). Esempio:
//   const MODELLO = "Fiat Panda 1.2 EasyPower GPL";
// Con il modello impostato, carburanti e litri del serbatoio vengono
// dal database qui sotto: niente litri da regolare a mano.
// Lascialo vuoto ("") per usare la configurazione manuale FUELS.
const MODELLO = "";
// Override facoltativi, solo se vuoi un calcolo diverso dal pieno:
// litri (metano: kg) che fai di solito per ciascun carburante.
// null = usa la capacita' del serbatoio del modello.
// Esempio: const LITRI_ABITUALI = { benzina: 25, gpl: null };
const LITRI_ABITUALI = { benzina: null, gasolio: null, gpl: null, metano: null };
// Modalita' per carburante quando si usa MODELLO: "self" o "servito".
const MODALITA = { benzina: "self", gasolio: "self", gpl: "self", metano: "self" };
// Configurazione manuale di riserva, usata se MODELLO e' vuoto o non
// viene trovato nel database: uno o due carburanti (bi-fuel), con
// modalita' (self | servito) e litri abituali (metano: kg).
// Default generico benzina+GPL; per un solo carburante lascia una voce.
const FUELS = [
  { fuel: "benzina", mode: "self", litri: 37 },
  { fuel: "gpl", mode: "self", litri: 32 },
];
// Raggio di ricerca dalla posizione attuale o dal centro del comune, in km.
const RADIUS_KM = 15;
// ==========================================================================

// Database modelli: stesso elenco del sito (57 modelli diffusi in Italia).
// [nome, [[carburante, capacita serbatoio],...], stima?]
// Capacita GPL = litri utilizzabili, metano in kg. Fonti e note nel sito.
const CAR_MODELS=[
 ['Fiat Panda 1.2 EasyPower GPL',[['benzina',37],['gpl',30.5]]],
 ['Fiat Panda benzina',[['benzina',37]]],
 ['Fiat Panda Natural Power metano',[['benzina',35],['metano',12]],1],
 ['Fiat 500 1.2 EasyPower GPL',[['benzina',35],['gpl',30.5]]],
 ['Fiat 500 benzina',[['benzina',35]]],
 ['Lancia Ypsilon 1.2 GPL Ecochic',[['benzina',40],['gpl',32]],1],
 ['Lancia Ypsilon benzina',[['benzina',40]]],
 ['Dacia Sandero Eco-G GPL',[['benzina',50],['gpl',40]]],
 ['Dacia Sandero Stepway Eco-G GPL',[['benzina',50],['gpl',40]]],
 ['Dacia Duster Eco-G GPL',[['benzina',50],['gpl',40]],1],
 ['Dacia Jogger Eco-G GPL',[['benzina',50],['gpl',40]],1],
 ['Renault Clio Eco-G GPL',[['benzina',39],['gpl',50]]],
 ['Renault Clio benzina',[['benzina',42]]],
 ['Renault Captur GPL',[['benzina',48],['gpl',32]],1],
 ['Renault Captur benzina',[['benzina',48]]],
 ['Fiat Tipo 1.4 T-Jet GPL',[['benzina',50],['gpl',39]],1],
 ['Fiat Tipo benzina/diesel',[['benzina',50]]],
 ['Fiat 500X GPL',[['benzina',48],['gpl',39]],1],
 ['Fiat 500L GPL',[['benzina',50],['gpl',38.4]]],
 ['Fiat 500L metano',[['benzina',50],['metano',14]]],
 ['Jeep Renegade GPL',[['benzina',48],['gpl',39]],1],
 ['Jeep Renegade benzina/diesel',[['benzina',48]]],
 ['Volkswagen Golf benzina/diesel',[['benzina',50]]],
 ['Volkswagen Polo benzina',[['benzina',40]]],
 ['Volkswagen T-Roc benzina/diesel',[['benzina',50]]],
 ['Toyota Yaris benzina/ibrida',[['benzina',36]]],
 ['Toyota Aygo X benzina',[['benzina',35]]],
 ['Citroën C3 benzina',[['benzina',45]],1],
 ['Peugeot 208 benzina',[['benzina',44]],1],
 ['Peugeot 208 1.5 BlueHDi diesel (2019+)',[['gasolio',41]]],
 ['Peugeot 208 1.6 BlueHDi diesel (fino al 2019)',[['gasolio',50]]],
 ['Opel Corsa benzina',[['benzina',44]],1],
 ['Opel Corsa 1.4 GPL-Tech (2015-2019)',[['benzina',45],['gpl',31]],1],
 ['Opel Corsa 1.2 GPL-Tech (fino al 2014)',[['benzina',45],['gpl',33.6]],1],
 ['Opel Corsa F 1.2 GPL conversione (2019+)',[['benzina',44],['gpl',33.6]],1],
 ['Opel Mokka benzina/diesel',[['benzina',44]],1],
 ['Opel Astra benzina/diesel',[['benzina',52]],1],
 ['Hyundai i10 benzina',[['benzina',36]],1],
 ['Hyundai i20 benzina',[['benzina',40]],1],
 ['Hyundai Tucson benzina/diesel',[['benzina',54]],1],
 ['Hyundai Kona benzina',[['benzina',47]],1],
 ['Kia Picanto benzina',[['benzina',35]]],
 ['Kia Rio benzina',[['benzina',45]],1],
 ['Seat Ibiza benzina',[['benzina',40]]],
 ['Seat Arona benzina',[['benzina',40]]],
 ['Skoda Fabia benzina',[['benzina',45]],1],
 ['Skoda Octavia benzina/diesel',[['benzina',45]],1],
 ['Skoda Kamiq benzina',[['benzina',50]],1],
 ['Nissan Qashqai benzina',[['benzina',55]],1],
 ['Ford Fiesta benzina',[['benzina',42]],1],
 ['Ford Focus benzina/diesel',[['benzina',52]],1],
 ['Ford Puma benzina',[['benzina',42]],1],
 ['MG ZS benzina',[['benzina',48]],1],
 ['DR 5.0 / DR 6.0 GPL',[['benzina',55],['gpl',42]],1],
 ['Volkswagen Golf TGI metano',[['benzina',11],['metano',17]],1],
 ['Skoda Octavia G-Tec metano',[['benzina',11],['metano',17]],1],
 ['Seat Leon TGI metano',[['benzina',11],['metano',17]],1],
];

function resolveFuels() {
  const name = (MODELLO || "").trim();
  if (!name) return { fuels: FUELS, model: null, warning: null };
  const found = CAR_MODELS.find(m => m[0].toLowerCase() === name.toLowerCase());
  if (!found) {
    const warning = `Modello "${name}" non trovato nel database: uso la configurazione manuale FUELS. Controlla il nome esatto sul sito, in "La tua auto".`;
    console.warn(warning);
    return { fuels: FUELS, model: null, warning };
  }
  const fuels = found[1].map(([fuel, tank]) => ({
    fuel,
    mode: MODALITA[fuel] || "self",
    litri: LITRI_ABITUALI[fuel] != null ? LITRI_ABITUALI[fuel] : tank,
  }));
  return { fuels, model: found[0], warning: null };
}
const RESOLVED = resolveFuels();
const ACTIVE_FUELS = RESOLVED.fuels;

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

function baseWidget(ref) {
  const w = new ListWidget();
  w.backgroundColor = new Color("#070b12");
  w.setPadding(14, 16, 14, 16);
  const title = w.addText(ref && ref.source === "gps" ? "Benzina vicino a te" : "Benzina vicino a casa");
  title.textColor = new Color("#a7b4c6");
  title.font = Font.semiboldSystemFont(12);
  if (RESOLVED.model) {
    const sub = w.addText(RESOLVED.model);
    sub.textColor = new Color("#7e8da1");
    sub.font = Font.systemFont(11);
    sub.lineLimit = 1;
  }
  if (RESOLVED.warning) {
    const warn = w.addText(RESOLVED.warning);
    warn.textColor = new Color("#ffb224");
    warn.font = Font.systemFont(11);
    warn.lineLimit = 3;
  }
  if (ref) {
    const refLine = w.addText(ref.source === "gps"
      ? "Riferimento: posizione attuale"
      : `Riferimento: ${ref.place} (comune impostato)`);
    refLine.textColor = new Color("#7e8da1");
    refLine.font = Font.systemFont(11);
    refLine.lineLimit = 1;
    if (ref.note) {
      const note = w.addText(ref.note);
      note.textColor = new Color("#ffb224");
      note.font = Font.systemFont(11);
      note.lineLimit = 3;
    }
  }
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


// Diagnostica posizione: mai coordinate nella nota, solo tipo di problema
// e, per gli errori, un messaggio breve ripulito da numeri e URL.
function sanitizePositionError(e) {
  let msg = String((e && e.message) || e || "errore sconosciuto");
  msg = msg.replace(/https?:\/\/\S+/gi, "")
    .replace(/-?\d+[.,]\d+/g, "…")
    .replace(/\s+/g, " ").trim().slice(0, 80);
  return msg || "errore sconosciuto";
}

function positionFailureNote(failure) {
  if (!failure) return "Posizione non disponibile: uso il comune impostato.";
  if (failure.kind === "timeout") {
    return "Posizione non arrivata in tempo (2 tentativi): uso il comune impostato. Riprova eseguendo lo script in Scriptable.";
  }
  if (failure.kind === "permission") {
    return "Permesso posizione negato a Scriptable: uso il comune impostato. Controlla Impostazioni iOS > Scriptable > Posizione.";
  }
  return `Posizione non disponibile (${failure.detail}): uso il comune impostato.`;
}

// Un tentativo di posizione con accuratezza dichiarata e timeout proprio.
// Accuratezza volutamente permissiva (1 km, poi 3 km al retry): per
// scegliere il distributore entro 15 km non serve il GPS preciso, e
// chiedere 100 metri in casa o in widget fa spesso fallire o tardare
// la risposta anche con permesso concesso.
async function positionAttempt(setAccuracy, timeoutMs) {
  if (typeof setAccuracy === "function") {
    try { setAccuracy(); } catch (e) { /* accuratezza non impostabile: si prova lo stesso */ }
  }
  let timer = null;
  try {
    const pos = await Promise.race([
      Location.current(),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          const err = new Error("timeout posizione");
          err.isPositionTimeout = true;
          reject(err);
        }, timeoutMs);
      }),
    ]);
    const lat = pos && (pos.latitude != null ? pos.latitude : pos.lat);
    const lon = pos && (pos.longitude != null ? pos.longitude : pos.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      return { ok: false, kind: "error", detail: "coordinate non valide" };
    }
    return { ok: true, lat, lon };
  } catch (e) {
    if (e && e.isPositionTimeout) return { ok: false, kind: "timeout", detail: null };
    const detail = sanitizePositionError(e);
    const kind = /denied|not authorized|permission|permesso|negat/i.test(detail)
      ? "permission" : "error";
    return { ok: false, kind, detail };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// Ritorna { ok: true, lat, lon } oppure { ok: false, kind, detail }.
// Due tentativi al massimo, 10 secondi ciascuno: abbastanza per un fix
// lento, senza tenere il widget bloccato oltre il ragionevole.
async function currentPosition() {
  if (!LOCALIZZAZIONE_AUTOMATICA) return { ok: false, kind: "off", detail: null };
  if (typeof Location === "undefined" || typeof Location.current !== "function") {
    return { ok: false, kind: "error", detail: "API posizione non disponibile" };
  }
  const attempts = [
    typeof Location.setAccuracyToKilometer === "function"
      ? () => Location.setAccuracyToKilometer() : null,
    typeof Location.setAccuracyToThreeKilometers === "function"
      ? () => Location.setAccuracyToThreeKilometers() : null,
  ];
  let failure = null;
  for (const setAccuracy of attempts) {
    const result = await positionAttempt(setAccuracy, 10000);
    if (result.ok) return result;
    failure = result;
    // Permesso negato: il secondo tentativo darebbe lo stesso esito.
    if (failure.kind === "permission") break;
  }
  console.warn("Posizione non disponibile:", failure && failure.kind,
    (failure && failure.detail) || "");
  return failure || { ok: false, kind: "error", detail: "errore sconosciuto" };
}

function homeReference(data) {
  if (HOME.lat != null && HOME.lon != null) {
    return { lat: HOME.lat, lon: HOME.lon, place: HOME.comune, provincia: HOME.provincia, source: "home", note: null };
  }
  const c = (data.comuni || []).find(x =>
    x.comune.toLowerCase() === HOME.comune.toLowerCase() && x.provincia === HOME.provincia);
  if (!c) return null;
  return { lat: c.lat, lon: c.lon, place: HOME.comune, provincia: HOME.provincia, source: "home", note: null };
}

function poolsFor(data, ref) {
  return ACTIVE_FUELS.slice(0, 2).map(cfg => {
    const key = cfg.fuel + "_" + cfg.mode;
    return data.impianti
      .filter(s => s.pr[key] != null && s.lat != null)
      .map(s => ({ ...s, d: distKm(ref.lat, ref.lon, s.lat, s.lon) }))
      .filter(s => s.d != null && s.d <= RADIUS_KM)
      .sort((a, b) => a.pr[key] - b.pr[key]);
  });
}

async function buildWidget() {
  // Posizione e download dati in parallelo: il fix GPS lento non si
  // somma all'attesa della rete.
  const positionPromise = currentPosition();
  let data;
  try {
    const req = new Request(DATA_URL);
    req.timeoutInterval = 20;
    data = await req.loadJSON();
  } catch (e) {
    return errorWidget(baseWidget(null), "Dati non raggiungibili (rete o URL da sostituire). Nessun prezzo mostrato, per non darti numeri vecchi.");
  }
  if (!data || !Array.isArray(data.impianti)) {
    return errorWidget(baseWidget(null), "Dati in formato inatteso. Nessun prezzo mostrato.");
  }

  // Riferimento: posizione attuale se disponibile e coperta dai dati,
  // altrimenti comune HOME. Le coordinate non lasciano il telefono.
  const home = homeReference(data);
  let ref = home;
  let pools = home ? poolsFor(data, home) : null;
  const gps = await positionPromise;
  if (gps && gps.ok) {
    const gpsRef = { lat: gps.lat, lon: gps.lon, place: "te", provincia: null, source: "gps", note: null };
    const gpsPools = poolsFor(data, gpsRef);
    if (gpsPools.some(pool => pool.length > 0)) {
      ref = gpsRef;
      pools = gpsPools;
    } else if (home) {
      ref = { ...home, note: `Posizione fuori dall'area coperta dai dati widget (${(data.province || []).join(", ")}): mostro ${HOME.comune}.` };
    } else {
      return errorWidget(baseWidget(null), `Posizione fuori dall'area coperta dai dati widget (province: ${(data.province || []).join(", ")}) e comune HOME non coperto.`);
    }
  } else if (LOCALIZZAZIONE_AUTOMATICA && home) {
    ref = { ...home, note: positionFailureNote(gps) };
  }
  if (!ref) {
    return errorWidget(baseWidget(null), `Comune ${HOME.comune} (${HOME.provincia}) non coperto dal JSON leggero (province: ${(data.province || []).join(", ")}).`);
  }
  const w = baseWidget(ref);
  const place = ref.source === "gps" ? "te" : ref.place;

  const LABEL = { benzina: "Benzina", gasolio: "Gasolio", gpl: "GPL", metano: "Metano" };
  let shown = 0;
  for (const [idx, cfg] of ACTIVE_FUELS.slice(0, 2).entries()) {
    const key = cfg.fuel + "_" + cfg.mode;
    const best = pools[idx][0];
    if (shown > 0) w.addSpacer(8);
    const head = w.addText(LABEL[cfg.fuel] + " " + cfg.mode);
    head.textColor = new Color("#a7b4c6");
    head.font = Font.semiboldSystemFont(11);
    if (!best) {
      const none = w.addText(ref.source === "gps"
        ? `Nessun distributore ${LABEL[cfg.fuel]} entro ${RADIUS_KM} km da te.`
        : `Nessun distributore entro ${RADIUS_KM} km da ${place}.`);
      none.textColor = new Color("#ffb224");
      none.font = Font.systemFont(12);
      none.lineLimit = 2;
      shown++;
      continue;
    }
    const unit = cfg.fuel === "metano" ? "€/kg" : "€/l";
    const price = w.addText(fmt(best.pr[key], 3) + " " + unit);
    price.textColor = new Color("#b8f135");
    price.font = Font.boldSystemFont(ACTIVE_FUELS.length > 1 ? 24 : 30);
    const who = w.addText(`${best.b || "Distributore"} · ${best.c} · ${fmt(best.d, 1)} km`);
    who.textColor = Color.white();
    who.font = Font.semiboldSystemFont(13);
    who.lineLimit = 1;
    if (best.a && ACTIVE_FUELS.length === 1) {
      const addr = w.addText(best.a);
      addr.textColor = new Color("#a7b4c6");
      addr.font = Font.systemFont(11);
      addr.lineLimit = 1;
    }
    const mediaProvincia = ref.source === "gps" ? (best.p || HOME.provincia) : HOME.provincia;
    const media = data.medie_provinciali?.[mediaProvincia]?.[key]?.media;
    if (media != null) {
      const saving = (media - best.pr[key]) * cfg.litri;
      const unitQty = cfg.fuel === "metano" ? "kg" : "litri";
      const txt = saving > 0.005
        ? `Risparmi ${fmt(saving, 2)} € su ${fmt(cfg.litri, cfg.litri % 1 ? 1 : 0)} ${unitQty} vs media ${mediaProvincia}`
        : `In linea con la media ${mediaProvincia} (${fmt(media, 3)} ${unit})`;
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
