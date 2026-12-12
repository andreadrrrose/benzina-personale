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
// 4) Esegui lo script una volta dentro Scriptable: se la posizione riesce,
//    viene salvata sul telefono come ultima posizione nota (Keychain +
//    file). In Home iOS a volte non concede il GPS ai widget anche con
//    permesso corretto: in quel caso il widget riusa quella posizione,
//    dichiarandone ora ed eta' (fresca sotto 1 ora senza chiedere GPS,
//    fino a 12 ore solo se il GPS fallisce, oltre ripiega su HOME).
// 5) Home iPhone: tieni premuto, +, cerca Scriptable e scegli la
//    dimensione che preferisci: il layout si adatta a piccolo, medio e
//    grande (nel piccolo vedi l'essenziale, nel grande anche la seconda
//    stazione). Poi tieni premuto il widget > Modifica widget > Script:
//    scegli questo script. iOS aggiorna i widget a intervalli suoi, non in tempo
//    reale: la data prezzi nel widget dice sempre quanto sono freschi.
//
// TAP SUL WIDGET = AGGIORNA POSIZIONE: toccare il widget apre questo
// script in Scriptable, che prende il GPS con calma (in app puo'
// riprovare), salva la cache e mostra un avviso con l'esito e il
// pulsante "Apri sito". Nel widget grande la riga "Apri il sito" in
// basso apre invece direttamente il sito (comune e carburante gia'
// impostati). Quando cambi zona, un tap sul widget basta a riallinearlo.
//
// COMANDO RAPIDO (consigliato: la posizione la prende Comandi Rapidi,
// non il widget, quindi e' molto piu' affidabile):
// 1) App Comandi Rapidi > + > aggiungi "Ottieni posizione attuale", poi
//    "Esegui script" (Scriptable): scegli questo script e come parametro
//    passa la variabile "Posizione attuale" (in alternativa un testo
//    "lat,lon" o JSON {"lat":...,"lon":...}).
// 2) Chiamalo es. "Aggiorna posizione benzina" e, se vuoi, mettilo in
//    Home, sul pulsante Azione o sulla Schermata di blocco.
// 3) Automazioni personali: "Quando lascio" e "Quando arrivo" a casa
//    (e negli altri luoghi abituali) > esegui quel comando, con
//    "Esegui subito" e notifiche disattivate. Limite: funziona solo
//    per i luoghi predefiniti nelle automazioni.
// Lo script, chiamato dal Comando Rapido, salva le coordinate in cache
// senza aprire anteprime ne' avvisi.
//
// PRESET FISSO (facoltativo): Modifica widget > Parameter, scrivi
// "casa" (usa HOME), "lavoro" (usa LAVORO qui sotto, da impostare) o il
// nome di un comune coperto, es. "Resana": quel widget resta ancorato
// a quel riferimento e non chiede il GPS. Utile come secondo widget
// sempre prevedibile accanto a quello che segue la posizione.
//
// DATI OFFLINE: a ogni download riuscito il widget salva una copia dei
// prezzi sul telefono (file benzina-widget-dati-cache.json nei documenti
// Scriptable; il Keychain e' troppo piccolo per ~600 KB di JSON). Se la
// rete e' giu' o va in timeout (12 secondi), usa quella copia dichiarando
// nel footer che e' offline, quando e' stata salvata e di che data sono
// i prezzi: mai numeri vecchi spacciati per nuovi. Se la rete risponde
// con un'estrazione piu' vecchia della copia salvata, vince la copia.
//
// RAGGIO E DEVIAZIONE: RAGGIO_KM (default 15) e' il raggio di ricerca;
// se per un carburante non c'e' nessun distributore entro quel raggio,
// il widget allarga da solo a 25 km SOLO per quel carburante e lo
// dichiara nel blocco (le distanze restano quelle vere). Nel widget
// grande vedi per ciascun carburante sia il piu' economico sia il piu'
// vicino, con il netto della deviazione: risparmio sul pieno meno il
// costo dei km extra andata/ritorno, stimato con il consumo in CONSUMI
// (l/100 km, metano kg/100 km) e dichiarato nel badge.
//
// ============================ CONFIGURAZIONE ==============================
// LOCALIZZAZIONE AUTOMATICA: true = il widget prova a usare la posizione
// attuale dell'iPhone, cosi' si adatta a dove ti trovi. Al primo uso iOS
// chiede il permesso di posizione per Scriptable: se lo neghi, o se la
// posizione non e' disponibile o e' fuori dalle province coperte dai dati
// leggeri (TV, VE, PD, VI, BL, PN, UD), il widget ripiega automaticamente
// sul comune HOME qui sotto, senza bloccarsi, e dichiara nel widget quale
// riferimento sta usando. Nel widget viene fatto UN solo tentativo GPS
// (accuratezza 3 km, timeout circa 6 secondi: basta per i distributori
// entro il raggio e non tiene il widget bloccato); in app (esecuzione
// manuale o tap sul widget) i tentativi sono piu' lunghi e ripetuti.
// Le coordinate restano sul telefono: servono solo
// a calcolare le distanze in locale e non vengono inviate a nessun server;
// l'unica rete usata e' il download dei prezzi gia' esistente. Quando la
// posizione riesce ed e' dentro l'area coperta, coordinate e ora sono
// salvate localmente sia in Keychain sia nel file
// benzina-ultima-posizione.json (doppia copia: non e' garantito che app
// e widget condividano lo stesso contenitore file). Cache fresca sotto
// 1 ora: il widget la usa senza chiedere il GPS. Tra 1 e 12 ore: la usa
// solo se il GPS fallisce, dichiarando ora ed eta'. Oltre 12 ore:
// ripiega sul comune HOME. Una posizione fuori dall'area coperta non
// viene salvata, cosi' un viaggio lontano non sovrascrive la cache di
// casa (controllo preventivo approssimato sull'area delle province
// coperte; la verifica definitiva e' sui distributori entro il raggio).
// Metti false per usare sempre e solo il comune HOME.
const LOCALIZZAZIONE_AUTOMATICA = true;
// Sotto questa eta' (ore) la cache e' fresca: niente GPS nel widget.
const POSIZIONE_CACHE_FRESCA_ORE = 1;
// Eta' massima dell'ultima posizione salvata sul telefono, in ore.
const POSIZIONE_CACHE_MAX_ORE = 12;
// Diagnostica temporanea nel widget grande: riga "cache: Keychain
// si'/no - file si'/no - eta' X" (mai coordinate), per verificare sul
// telefono quale copia della cache app e widget si scambiano davvero.
// Metti false per rimuoverla una volta chiarito il dubbio.
const DIAGNOSTICA = true;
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
// Comune "lavoro" per il preset widget Parameter = "lavoro" (facoltativo:
// lascia comune vuoto se non ti serve).
const LAVORO = { comune: "", provincia: "TV" };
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
// Default: benzina e gasolio self (diffusi ovunque), GPL e metano
// servito (il self per questi carburanti in Italia e' raro: pool quasi
// vuoto e prezzi poco rappresentativi).
const MODALITA = { benzina: "self", gasolio: "self", gpl: "servito", metano: "servito" };
// Configurazione manuale di riserva, usata se MODELLO e' vuoto o non
// viene trovato nel database: uno o due carburanti (bi-fuel), con
// modalita' (self | servito) e litri abituali (metano: kg).
// Default generico benzina+GPL; per un solo carburante lascia una voce.
const FUELS = [
  { fuel: "benzina", mode: "self", litri: 37 },
  { fuel: "gpl", mode: "servito", litri: 32 },
];
// Raggio di ricerca dalla posizione attuale o dal centro del comune, in
// km. Se per un carburante il pool entro questo raggio e' vuoto, il
// widget allarga automaticamente a 25 km solo per quel carburante e lo
// dichiara nel blocco (distanze sempre vere, mai riscalate).
const RAGGIO_KM = 15;
// Consumo stimato per il costo di deviazione nel widget grande
// (litri/100 km, metano kg/100 km): valori tipici, correggili con i
// tuoi reali se li conosci. Il badge dichiara sempre il consumo usato.
const CONSUMI = { benzina: 6.5, gasolio: 5.5, gpl: 8.5, metano: 4.5 };
// ==========================================================================
// Fine CONFIGURAZIONE. Le costanti qui sopra (MODELLO, HOME, LAVORO,
// MODALITA, LITRI_ABITUALI, FUELS, RAGGIO_KM, CONSUMI, SITE_URL) sono
// quelle che il sito puo' sostituire per generare uno script
// personalizzato: nomi stabili, una costante per riga.

// Raggio effettivo (protetto da valori assurdi) e raggio allargato.
const RAGGIO = Math.min(50, Math.max(1, Number(RAGGIO_KM) || 15));
const RAGGIO_ALLARGATO = Math.max(RAGGIO, 25);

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

// Layout responsive: Scriptable dichiara la dimensione in
// config.widgetFamily. In app (anteprima) o con valori non previsti si
// usa il medio, cosi' l'esecuzione manuale resta sempre leggibile.
const FAMILY = ["small", "medium", "large"].includes(config.widgetFamily)
  ? config.widgetFamily : "medium";
const IS_SMALL = FAMILY === "small";
const IS_MEDIUM = FAMILY === "medium";
const IS_LARGE = FAMILY === "large";

// Prossimo refresh chiesto a iOS: tra 45 minuti, ma comunque appena
// dopo le 08:05 locali, quando i prezzi MIMIT del giorno sono in
// vigore (se le 08:05 sono piu' vicine dei 45 minuti, vince quella).
// iOS resta libero di aggiornare prima o dopo: e' un'indicazione.
function nextRefreshDate(now) {
  const base = now instanceof Date ? now : new Date();
  const in45 = new Date(base.getTime() + 45 * 60 * 1000);
  const next0805 = new Date(base.getFullYear(), base.getMonth(), base.getDate(), 8, 5, 0, 0);
  if (next0805.getTime() <= base.getTime()) next0805.setDate(next0805.getDate() + 1);
  return in45.getTime() < next0805.getTime() ? in45 : next0805;
}

// Tap sul widget = aggiorna posizione: riapre questo script in
// Scriptable con ?aggiorna=1. Se URLScheme non e' disponibile, ripiega
// sul sito (comportamento precedente).
function tapUpdateUrl() {
  try {
    if (typeof URLScheme !== "undefined" &&
        typeof URLScheme.forRunningScript === "function") {
      const base = URLScheme.forRunningScript();
      if (base) return base + (base.includes("?") ? "&" : "?") + "aggiorna=1";
    }
  } catch (e) { /* URLScheme non disponibile: fallback sito */ }
  return null;
}

// URL del sito con comune e carburante gia' impostati (link secondario
// nel widget grande e pulsante nell'avviso dopo l'aggiornamento).
function siteUrl(comune, fuel) {
  const params = [];
  if (comune) params.push("comune=" + encodeURIComponent(comune));
  if (fuel) params.push("carburante=" + encodeURIComponent(fuel));
  return SITE_URL + (params.length ? "?" + params.join("&") : "");
}

// Stato cache per la riga diagnostica del widget grande, riempito da
// buildWidget appena la cache viene letta (anche in caso di errore dati).
let CACHE_DIAG = null;

function addStyledText(parent, text, options = {}) {
  const t = parent.addText(text);
  t.textColor = new Color(options.color || "#ffffff");
  t.font = options.weight === "bold"
    ? Font.boldSystemFont(options.size || 12)
    : options.weight === "semibold"
      ? Font.semiboldSystemFont(options.size || 12)
      : Font.systemFont(options.size || 12);
  t.lineLimit = options.lineLimit == null ? 1 : options.lineLimit;
  if (options.minScale != null) t.minimumScaleFactor = options.minScale;
  return t;
}

// Nota di fallback in forma breve per piccolo/medio: il motivo completo
// resta nel grande, dove c'e' spazio per leggerlo senza tagliare il resto.
function shortRefNote(ref) {
  if (!ref || !ref.note || ref.noteKind === "info") return null;
  const fallback = ref.source === "cache"
    ? "uso l'ultima posizione nota." : "uso il comune impostato.";
  if (/fuori dall'area coperta/i.test(ref.note)) return `Posizione fuori copertura: ${fallback}`;
  if (/in area coperta/i.test(ref.note)) return `Nessun distributore vicino alla posizione: ${fallback}`;
  if (/troppo vecchia/i.test(ref.note)) return `Posizione salvata troppo vecchia: ${fallback}`;
  if (/non arrivata in tempo/i.test(ref.note)) return `Posizione non arrivata in tempo: ${fallback}`;
  if (/Permesso posizione negato/i.test(ref.note)) return `Permesso posizione negato: ${fallback}`;
  if (/Preset/i.test(ref.note)) return ref.note;
  return `Posizione non disponibile: ${fallback}`;
}

function referenceLabel(ref, full) {
  if (!ref) return "";
  if (ref.source === "gps") return full ? "Riferimento: posizione attuale" : "Posizione attuale";
  if (ref.source === "cache") {
    const label = `ultima posizione nota ${formatSavedTime(ref.savedAt)} (${formatAge(ref.savedAt)} fa)`;
    return full ? `Riferimento: ${label}` : label;
  }
  if (ref.source === "preset") {
    return full ? `Riferimento: ${ref.place} (preset widget)` : ref.place;
  }
  return full ? `Riferimento: ${ref.place} (comune impostato)` : ref.place;
}

function baseWidget(ref) {
  const w = new ListWidget();
  w.backgroundColor = new Color("#070b12");
  if (IS_SMALL) w.setPadding(9, 11, 8, 11);
  else if (IS_MEDIUM) w.setPadding(9, 14, 8, 14);
  else w.setPadding(14, 18, 12, 18);
  // Tap = aggiorna posizione (fallback: sito). Refresh chiesto a iOS
  // tra 45 minuti e comunque dopo le 08:05 per i dati MIMIT.
  w.url = tapUpdateUrl() || SITE_URL;
  w.refreshAfterDate = nextRefreshDate();

  const gps = ref && (ref.source === "gps" || ref.source === "cache");
  const titlePlace = gps ? "te"
    : ref && ref.source === "preset" ? ref.place : "casa";
  if (IS_SMALL) {
    // Piccolo: solo titolo breve e riferimento essenziale, niente modello
    // ne' nota completa, che ruberebbero spazio ai prezzi.
    addStyledText(w, `Vicino a ${titlePlace}`,
      { size: 11, weight: "semibold", color: "#a7b4c6", minScale: 0.8 });
    if (ref) {
      addStyledText(w, referenceLabel(ref, false),
        { size: 10, color: "#7e8da1", minScale: 0.75 });
    }
    if (RESOLVED.warning) {
      addStyledText(w, "Modello non trovato: uso FUELS",
        { size: 9, color: "#ffb224", minScale: 0.7 });
    }
    w.addSpacer(5);
    return w;
  }

  if (IS_MEDIUM) {
    // Medio: titolo e riferimento sulla stessa riga, nota breve su una
    // riga sola. Cosi' anche con fallback e indirizzo non si tagliano
    // titolo e data prezzi come nel layout unico precedente.
    const row = w.addStack();
    row.layoutHorizontally();
    row.centerAlignContent();
    addStyledText(row, `Benzina vicino a ${titlePlace}`,
      { size: 12, weight: "semibold", color: "#a7b4c6", minScale: 0.8 });
    row.addSpacer();
    if (ref) {
      addStyledText(row, referenceLabel(ref, false),
        { size: 10, color: "#7e8da1", minScale: 0.75 });
    }
    if (RESOLVED.warning) {
      addStyledText(w, "Modello non trovato: uso la configurazione manuale FUELS.",
        { size: 10, color: "#ffb224", minScale: 0.7 });
    } else if (ref && ref.note && shortRefNote(ref)) {
      addStyledText(w, shortRefNote(ref),
        { size: 10, color: "#ffb224", minScale: 0.7 });
    }
    return w;
  }

  // Grande: intestazione completa, con modello, riferimento e diagnosi.
  addStyledText(w, `Benzina vicino a ${titlePlace}`,
    { size: 13, weight: "semibold", color: "#a7b4c6", minScale: 0.85 });
  if (RESOLVED.model) {
    addStyledText(w, RESOLVED.model,
      { size: 11, color: "#7e8da1", minScale: 0.8 });
  }
  if (RESOLVED.warning) {
    addStyledText(w, RESOLVED.warning,
      { size: 11, color: "#ffb224", lineLimit: 2, minScale: 0.8 });
  }
  if (ref) {
    addStyledText(w, referenceLabel(ref, true),
      { size: 11, color: "#7e8da1", minScale: 0.8 });
    if (ref.note) {
      addStyledText(w, ref.note, {
        size: 11,
        color: ref.noteKind === "info" ? "#7e8da1" : "#ffb224",
        lineLimit: 2, minScale: 0.8,
      });
    }
  }
  if (DIAGNOSTICA && CACHE_DIAG) {
    // Diagnostica temporanea (flag DIAGNOSTICA in testa): solo presenza
    // ed eta' delle due copie cache, mai coordinate.
    addStyledText(w,
      `cache: Keychain ${CACHE_DIAG.keychain ? "sì" : "no"} · file ${CACHE_DIAG.file ? "sì" : "no"} · età ${CACHE_DIAG.position ? formatAge(CACHE_DIAG.position.savedAt) : "—"} · dati: ${DATA_SOURCE.fromCache ? `copia salvata ${formatSavedDateTime(DATA_SOURCE.savedAt)}` : "rete"}`,
      { size: 10, color: "#5b6b80", minScale: 0.75 });
  }
  return w;
}

function errorWidget(w, msg) {
  const err = w.addText(IS_SMALL ? "Prezzi non disponibili." : msg);
  err.textColor = new Color("#ff8a7a");
  err.font = Font.systemFont(IS_SMALL ? 12 : 13);
  err.lineLimit = IS_SMALL ? 2 : 4;
  err.minimumScaleFactor = 0.75;
  if (!IS_SMALL) {
    w.addSpacer(4);
    const hint = w.addText("Controlla SITE_URL e comune in testa allo script.");
    hint.textColor = new Color("#7e8da1");
    hint.font = Font.systemFont(11);
    hint.lineLimit = 2;
    hint.minimumScaleFactor = 0.75;
  }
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

function positionFailureNote(failure, usingCache) {
  const fallback = usingCache ? "uso l'ultima posizione nota" : "uso il comune impostato";
  if (!failure) return `Posizione non disponibile: ${fallback}.`;
  if (failure.kind === "timeout") {
    const tentativi = failure.attempts > 1 ? `${failure.attempts} tentativi` : "1 tentativo";
    return `Posizione non arrivata in tempo (${tentativi}): ${fallback}. Tocca il widget per aggiornarla.`;
  }
  if (failure.kind === "permission") {
    return `Permesso posizione negato a Scriptable: ${fallback}. Controlla Impostazioni iOS > Scriptable > Posizione.`;
  }
  return `Posizione non disponibile (${failure.detail}): ${fallback}.`;
}

// Cache ultima posizione: solo sul telefono, in DOPPIA copia (Keychain
// + file nei documenti locali di Scriptable). Serve perche' in Home iOS
// a volte non fornisce il GPS ai widget anche con permesso corretto,
// mentre in app di solito riesce; e perche' non e' garantito che app e
// widget condividano lo stesso contenitore file: la lettura prova
// entrambe le copie e usa la piu' recente valida.
const POSITION_CACHE_FILE = "benzina-ultima-posizione.json";
const POSITION_KEYCHAIN_KEY = "benzina-ultima-posizione";
// Rettangolo approssimato dell'area coperta (province TV, VE, PD, VI,
// BL, PN, UD, con margine): serve a NON salvare in cache una posizione
// chiaramente fuori copertura (es. in viaggio) prima ancora di avere i
// dati. La verifica definitiva resta sui distributori entro il raggio.
const COVERAGE_BOX = { latMin: 44.9, latMax: 46.8, lonMin: 10.9, lonMax: 13.85 };

function inCoverageArea(lat, lon) {
  return Number.isFinite(lat) && Number.isFinite(lon) &&
    lat >= COVERAGE_BOX.latMin && lat <= COVERAGE_BOX.latMax &&
    lon >= COVERAGE_BOX.lonMin && lon <= COVERAGE_BOX.lonMax;
}

function validCoords(lat, lon) {
  return Number.isFinite(lat) && Number.isFinite(lon) &&
    Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && !(lat === 0 && lon === 0);
}

function formatSavedTime(timestamp) {
  const d = new Date(timestamp);
  if (!Number.isFinite(d.getTime())) return "--:--";
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

// Eta' leggibile della cache: "12 min" oppure "2,5 h".
function formatAge(savedAt) {
  const ageMs = Date.now() - savedAt;
  if (!Number.isFinite(ageMs) || ageMs < 0) return "0 min";
  const minutes = Math.floor(ageMs / 60000);
  if (minutes < 60) return `${minutes} min`;
  return `${fmt(ageMs / 3600000, 1)} h`;
}

function cacheAgeHours(position) {
  if (!position) return Infinity;
  return (Date.now() - position.savedAt) / 3600000;
}

function localFilePath(fileName) {
  if (typeof FileManager === "undefined") return null;
  try {
    const fm = FileManager.local();
    if (!fm || typeof fm.documentsDirectory !== "function" ||
        typeof fm.joinPath !== "function") return null;
    return { fm, path: fm.joinPath(fm.documentsDirectory(), fileName) };
  } catch (e) {
    return null;
  }
}

function positionCachePath() {
  return localFilePath(POSITION_CACHE_FILE);
}

// Valida un record {lat, lon, savedAt} letto da Keychain o file.
// Nessun tetto di eta' qui: decide chi chiama (fresca / usabile /
// troppo vecchia), e la diagnostica deve poter mostrare l'eta' vera.
function parseSavedPosition(raw) {
  try {
    const saved = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!saved) return null;
    const lat = Number(saved.lat);
    const lon = Number(saved.lon);
    const savedAt = Number(saved.savedAt);
    if (!validCoords(lat, lon) || !Number.isFinite(savedAt) ||
        Date.now() - savedAt < -5 * 60 * 1000) return null;
    return { lat, lon, savedAt };
  } catch (e) {
    return null;
  }
}

function readKeychainPosition() {
  try {
    if (typeof Keychain === "undefined" ||
        typeof Keychain.contains !== "function" ||
        typeof Keychain.get !== "function") return null;
    if (!Keychain.contains(POSITION_KEYCHAIN_KEY)) return null;
    return parseSavedPosition(Keychain.get(POSITION_KEYCHAIN_KEY));
  } catch (e) {
    console.warn("Cache Keychain non leggibile:", sanitizePositionError(e));
    return null;
  }
}

function readFilePosition() {
  const cache = positionCachePath();
  if (!cache || typeof cache.fm.fileExists !== "function" ||
      typeof cache.fm.readString !== "function") return null;
  try {
    if (!cache.fm.fileExists(cache.path)) return null;
    return parseSavedPosition(cache.fm.readString(cache.path));
  } catch (e) {
    console.warn("Cache file non leggibile:", sanitizePositionError(e));
    return null;
  }
}

// Legge entrambe le copie: ritorna la posizione valida piu' recente e
// la presenza delle due copie (per la diagnostica, senza coordinate).
function loadPositionCache() {
  const fromKeychain = readKeychainPosition();
  const fromFile = readFilePosition();
  let position = null;
  if (fromKeychain && fromFile) {
    position = fromKeychain.savedAt >= fromFile.savedAt ? fromKeychain : fromFile;
  } else {
    position = fromKeychain || fromFile;
  }
  return { position, keychain: !!fromKeychain, file: !!fromFile };
}

// Salva in entrambe le copie. Una posizione fuori dall'area coperta
// NON viene salvata (la cache precedente resta intatta).
// Ritorna { saved, reason, keychain, file, savedAt }.
function saveLastPosition(position) {
  const result = { saved: false, reason: null, keychain: false, file: false, savedAt: null };
  if (!position || !validCoords(position.lat, position.lon)) {
    result.reason = "coordinate non valide";
    return result;
  }
  if (!inCoverageArea(position.lat, position.lon)) {
    result.reason = "fuori copertura";
    return result;
  }
  const record = { lat: position.lat, lon: position.lon, savedAt: Date.now() };
  const raw = JSON.stringify(record);
  try {
    if (typeof Keychain !== "undefined" && typeof Keychain.set === "function") {
      Keychain.set(POSITION_KEYCHAIN_KEY, raw);
      result.keychain = true;
    }
  } catch (e) {
    console.warn("Cache Keychain non salvata:", sanitizePositionError(e));
  }
  const cache = positionCachePath();
  if (cache && typeof cache.fm.writeString === "function") {
    try {
      cache.fm.writeString(cache.path, raw);
      result.file = true;
    } catch (e) {
      console.warn("Cache file non salvata:", sanitizePositionError(e));
    }
  }
  result.saved = result.keychain || result.file;
  result.savedAt = record.savedAt;
  if (!result.saved) result.reason = "salvataggio non riuscito";
  return result;
}

// Cache ultimo widget.json scaricato: file nei documenti Scriptable
// (il Keychain e' pensato per valori piccoli, non per ~600 KB di JSON).
// Rete giu'/timeout/formato inatteso: si usa la copia salvata dichiarando
// nel footer offline, ora di salvataggio e data estrazione. Rete ok:
// la copia viene aggiornata. Se la rete risponde con un'estrazione piu'
// vecchia della copia (raw GitHub indietro), vince la copia piu' recente.
const DATA_CACHE_FILE = "benzina-widget-dati-cache.json";
const DATA_TIMEOUT_SECONDS = 12;
// Origine dei dati mostrati, per footer e diagnostica.
let DATA_SOURCE = { fromCache: false, savedAt: null, networkOlder: false };

function validWidgetData(data) {
  return !!data && Array.isArray(data.impianti) && data.impianti.length > 0 &&
    Array.isArray(data.comuni) &&
    typeof data.data_estrazione === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(data.data_estrazione);
}

function loadCachedData() {
  const cache = localFilePath(DATA_CACHE_FILE);
  if (!cache || typeof cache.fm.fileExists !== "function" ||
      typeof cache.fm.readString !== "function") return null;
  try {
    if (!cache.fm.fileExists(cache.path)) return null;
    const record = JSON.parse(cache.fm.readString(cache.path));
    if (!record || !validWidgetData(record.data) ||
        !Number.isFinite(Number(record.savedAt))) return null;
    return { data: record.data, savedAt: Number(record.savedAt) };
  } catch (e) {
    console.warn("Cache dati non leggibile:", sanitizePositionError(e));
    return null;
  }
}

function saveCachedData(data) {
  const cache = localFilePath(DATA_CACHE_FILE);
  if (!cache || typeof cache.fm.writeString !== "function") return false;
  try {
    cache.fm.writeString(cache.path,
      JSON.stringify({ savedAt: Date.now(), data }));
    return true;
  } catch (e) {
    console.warn("Cache dati non salvata:", sanitizePositionError(e));
    return false;
  }
}

// Scarica widget.json con timeout sensato (12 s: in widget il tempo e'
// limitato e un'attesa infinita uccide il refresh). Ritorna i dati da
// rete (e aggiorna la cache) oppure la copia salvata; null se non c'e'
// ne' rete ne' copia valida.
async function loadWidgetData() {
  let network = null;
  try {
    const req = new Request(DATA_URL);
    req.timeoutInterval = DATA_TIMEOUT_SECONDS;
    network = await req.loadJSON();
  } catch (e) {
    console.warn("Download dati fallito:", sanitizePositionError(e));
  }
  const cached = loadCachedData();
  if (validWidgetData(network)) {
    if (cached && cached.data.data_estrazione > network.data_estrazione) {
      DATA_SOURCE = { fromCache: true, savedAt: cached.savedAt, networkOlder: true };
      return cached.data;
    }
    saveCachedData(network);
    DATA_SOURCE = { fromCache: false, savedAt: Date.now(), networkOlder: false };
    return network;
  }
  if (cached) {
    DATA_SOURCE = { fromCache: true, savedAt: cached.savedAt, networkOlder: false };
    return cached.data;
  }
  DATA_SOURCE = { fromCache: false, savedAt: null, networkOlder: false };
  return null;
}

// "12/12 13:05" per dichiarare quando la copia offline e' stata salvata.
function formatSavedDateTime(timestamp) {
  const d = new Date(timestamp);
  if (!Number.isFinite(d.getTime())) return "--/-- --:--";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm} ${formatSavedTime(timestamp)}`;
}

// Coordinate passate da un Comando Rapido (args.shortcutParameter) o
// dal preset widget: oggetto {lat/latitude, lon/longitude}, array
// [lat, lon], stringa JSON, oppure testo "lat,lon" / "lat;lon"
// (con punto o virgola decimale). Ritorna {lat, lon} o null.
function parseCoordinateInput(value) {
  if (value == null || value === "") return null;
  if (Array.isArray(value)) {
    if (value.length < 2) return null;
    const lat = Number(value[0]);
    const lon = Number(value[1]);
    return validCoords(lat, lon) ? { lat, lon } : null;
  }
  if (typeof value === "object") {
    const lat = Number(value.lat != null ? value.lat : value.latitude);
    const lon = Number(value.lon != null ? value.lon
      : value.longitude != null ? value.longitude : value.lng);
    return validCoords(lat, lon) ? { lat, lon } : null;
  }
  if (typeof value === "string") {
    const text = value.trim();
    if (!text) return null;
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === "object") return parseCoordinateInput(parsed);
    } catch (e) { /* non e' JSON: prova come testo lat,lon */ }
    if (text.includes(";")) {
      const parts = text.split(";").map(p => Number(p.trim().replace(",", ".")));
      return parts.length >= 2 && validCoords(parts[0], parts[1])
        ? { lat: parts[0], lon: parts[1] } : null;
    }
    const match = text.match(/(-?\d+\.\d+)\D+(-?\d+\.\d+)/);
    if (match) {
      const lat = Number(match[1]);
      const lon = Number(match[2]);
      return validCoords(lat, lon) ? { lat, lon } : null;
    }
    const parts = text.split(",").map(p => Number(p.trim()));
    return parts.length === 2 && validCoords(parts[0], parts[1])
      ? { lat: parts[0], lon: parts[1] } : null;
  }
  return null;
}

// Scriptable non espone i timer del browser/Node: si usa l'API Timer
// nativa (Timer.schedule + invalidate). Usare i nomi browser qui
// causava ReferenceError a runtime e il fallback silenzioso sulla
// posizione (caso reale 12/12/2026, in strada con GPS ottimo).
function sleepMs(ms) {
  return new Promise(resolve => { Timer.schedule(ms, false, resolve); });
}

// Un tentativo di posizione con accuratezza dichiarata e timeout proprio.
// Accuratezza volutamente permissiva: per scegliere il distributore
// entro il raggio non serve il GPS preciso, e chiedere 100 metri in casa o
// in widget fa spesso fallire o tardare la risposta anche con permesso
// concesso. Nota: il timeout abbandona l'attesa ma non cancella la
// richiesta iOS pendente; per questo nel widget si fa UN solo tentativo
// (niente retry che cambia accuratezza mentre il primo e' in corso).
async function positionAttempt(setAccuracy, timeoutMs, onLateFix) {
  if (typeof setAccuracy === "function") {
    try { setAccuracy(); } catch (e) { /* accuratezza non impostabile: si prova lo stesso */ }
  }
  let timer = null;
  let timedOut = false;
  try {
    const request = Location.current();
    // Fix tardivo: il timeout abbandona l'attesa ma la richiesta iOS
    // resta pendente; se arriva mentre lo script e' ancora vivo
    // (es. alert aperto), la salviamo in cache comunque.
    if (typeof onLateFix === "function") {
      request.then(pos => {
        if (!timedOut) return;
        const la = pos && (pos.latitude != null ? pos.latitude : pos.lat);
        const lo = pos && (pos.longitude != null ? pos.longitude : pos.lon);
        if (validCoords(la, lo)) onLateFix({ lat: la, lon: lo });
      }, () => {});
    }
    const pos = await Promise.race([
      request,
      new Promise((_, reject) => {
        timer = Timer.schedule(timeoutMs, false, () => {
          timedOut = true;
          const err = new Error("timeout posizione");
          err.isPositionTimeout = true;
          reject(err);
        });
      }),
    ]);
    const lat = pos && (pos.latitude != null ? pos.latitude : pos.lat);
    const lon = pos && (pos.longitude != null ? pos.longitude : pos.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      return { ok: false, kind: "error", detail: "coordinate non valide" };
    }
    return { ok: true, lat, lon };
  } catch (e) {
    if (e && e.isPositionTimeout) return { ok: false, kind: "timeout", detail: `timeout dopo ${Math.round(timeoutMs/1000)} s` };
    const detail = sanitizePositionError(e);
    const kind = /denied|not authorized|permission|permesso|negat/i.test(detail)
      ? "permission" : "error";
    return { ok: false, kind, detail };
  } finally {
    if (timer) timer.invalidate();
  }
}

// Ritorna { ok: true, lat, lon, attempts } oppure
// { ok: false, kind, detail, attempts }. NON salva in cache: salva chi
// chiama, dopo aver verificato che la posizione sia coperta dai dati.
// Nel widget: UN solo tentativo, accuratezza 3 km, timeout circa
// 6 secondi (tempo limitato, retry controproducente). In app
// (esecuzione manuale o tap sul widget): tentativi piu' lunghi, con
// accuratezza crescente di permissivita'.
// options.explicit = true per la richiesta esplicita dal tap sul
// widget: aggiorna anche se LOCALIZZAZIONE_AUTOMATICA e' false.
async function currentPosition(options) {
  const explicit = !!(options && options.explicit);
  if (!LOCALIZZAZIONE_AUTOMATICA && !explicit) {
    return { ok: false, kind: "off", detail: null, attempts: 0 };
  }
  if (typeof Location === "undefined" || typeof Location.current !== "function") {
    return { ok: false, kind: "error", detail: "API posizione non disponibile", attempts: 0 };
  }
  const inApp = explicit || !!(typeof config !== "undefined" && config.runsInApp);
  const accuracy = name => typeof Location[name] === "function"
    ? () => Location[name]() : null;
  // In app: UNA richiesta lunga ad accuratezza massima permissiva
  // (3 km): iOS risponde con la posizione Wi-Fi/cella gia' nota senza
  // aspettare un fix GPS preciso. Le vecchie chiamate sequenziali
  // 100 m -> 1 km -> 3 km si accavallavano con richieste pendenti e
  // andavano in timeout anche in app (caso reale 12/12/2026).
  const attempts = inApp
    ? [
        { setAccuracy: accuracy("setAccuracyToThreeKilometers"), timeoutMs: 40000 },
        { setAccuracy: accuracy("setAccuracyToKilometer"), timeoutMs: 15000 },
      ]
    : [
        { setAccuracy: accuracy("setAccuracyToThreeKilometers"), timeoutMs: 6000 },
      ];
  let failure = null;
  let tried = 0;
  for (const attempt of attempts) {
    tried += 1;
    const result = await positionAttempt(attempt.setAccuracy, attempt.timeoutMs, options && options.onLateFix);
    if (result.ok) return { ...result, attempts: tried };
    failure = { ...result, attempts: tried };
    // Permesso negato: i tentativi successivi darebbero lo stesso esito.
    if (failure.kind === "permission") break;
    // Timeout: la richiesta e' ancora pendente, una seconda chiamata
    // si accavallerebbe. Si riprova solo dopo un errore immediato
    // (es. kCLErrorDomain error 0, posizione momentaneamente ignota).
    if (failure.kind === "timeout") break;
    await sleepMs(2000);
  }
  console.warn("Posizione non disponibile:", failure && failure.kind,
    (failure && failure.detail) || "");
  return failure || { ok: false, kind: "error", detail: "errore sconosciuto", attempts: tried };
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

// Riferimento per un comune coperto dai dati (preset o HOME-like).
// A parita' di nome in piu' province preferisce quella indicata, poi
// la provincia HOME.
function comuneReference(data, comune, provincia, source) {
  const matches = (data.comuni || []).filter(x =>
    x.comune.toLowerCase() === String(comune).trim().toLowerCase());
  if (!matches.length) return null;
  const c = matches.find(x => provincia && x.provincia === provincia) ||
    matches.find(x => x.provincia === HOME.provincia) || matches[0];
  return { lat: c.lat, lon: c.lon, place: c.comune, provincia: c.provincia, source, note: null };
}

// Preset da Modifica widget > Parameter (args.widgetParameter):
// "casa" = HOME, "lavoro" = LAVORO, nome comune coperto (es. "Resana")
// o coordinate "lat,lon". Ritorna null se assente: widget normale.
function widgetParameterPreset() {
  try {
    const raw = typeof args !== "undefined" ? args.widgetParameter : null;
    if (raw == null) return null;
    const text = String(raw).trim();
    if (!text) return null;
    if (/^(casa|home)$/i.test(text)) return { type: "home" };
    if (/^lavoro$/i.test(text)) {
      return LAVORO.comune
        ? { type: "comune", comune: LAVORO.comune, provincia: LAVORO.provincia }
        : { type: "lavoro-non-impostato" };
    }
    const coords = parseCoordinateInput(text);
    if (coords) return { type: "coords", lat: coords.lat, lon: coords.lon };
    return { type: "comune", comune: text, provincia: null };
  } catch (e) {
    return null;
  }
}

// Comune coperto piu' vicino a una posizione: serve per aprire il sito
// gia' impostato sulla zona giusta dal link nel widget grande.
function nearestComune(data, lat, lon) {
  let best = null;
  let bestDist = Infinity;
  for (const c of data.comuni || []) {
    const d = distKm(lat, lon, c.lat, c.lon);
    if (d != null && d < bestDist) {
      bestDist = d;
      best = c.comune;
    }
  }
  return best;
}

function nearestStation(pool) {
  return pool.reduce((best, s) => (!best || s.d < best.d ? s : best), null);
}

// Pool per carburante: stazioni entro RAGGIO, ordinate per prezzo (a
// parita', la piu' vicina). Se per un carburante il pool e' vuoto, si
// allarga a RAGGIO_ALLARGATO (25 km) SOLO per quel carburante: il blocco
// lo dichiara, le distanze restano quelle vere. Ritorna per carburante
// { pool, raggio, allargato, nearest } (nearest = piu' vicino nel pool,
// per il confronto deviazione nel widget grande).
function poolsFor(data, ref) {
  return ACTIVE_FUELS.slice(0, 2).map(cfg => {
    const key = cfg.fuel + "_" + cfg.mode;
    const all = data.impianti
      .filter(s => s.pr[key] != null && s.lat != null)
      .map(s => ({ ...s, d: distKm(ref.lat, ref.lon, s.lat, s.lon) }))
      .filter(s => s.d != null && s.d <= RAGGIO_ALLARGATO)
      .sort((a, b) => (a.pr[key] - b.pr[key]) || (a.d - b.d));
    const within = all.filter(s => s.d <= RAGGIO);
    if (within.length > 0) {
      return { pool: within, raggio: RAGGIO, allargato: false, nearest: nearestStation(within) };
    }
    return {
      pool: all, raggio: RAGGIO_ALLARGATO,
      allargato: RAGGIO_ALLARGATO > RAGGIO, nearest: nearestStation(all),
    };
  });
}

// Copertura reale dai dati (non dal rettangolo approssimato): comune
// coperto piu' vicino alla posizione. Distingue "fuori area coperta"
// (comune coperto lontano: viaggio) da "in area coperta ma nessun
// distributore dei tuoi carburanti entro il raggio allargato" (es. GPL
// assente in zona): le note nel widget dicono la cosa giusta e una
// posizione fuori copertura non sovrascrive mai la cache.
function coverageInfo(data, lat, lon) {
  let nearestKm = Infinity;
  let nearestName = null;
  for (const c of data.comuni || []) {
    const d = distKm(lat, lon, c.lat, c.lon);
    if (d != null && d < nearestKm) {
      nearestKm = d;
      nearestName = c.comune;
    }
  }
  return { nearestComuneKm: nearestKm, nearestComune: nearestName, inArea: nearestKm <= 40 };
}

async function buildWidget() {
  const preset = widgetParameterPreset();
  const cacheInfo = loadPositionCache();
  CACHE_DIAG = cacheInfo;
  const cached = cacheInfo.position;
  const cacheFresh = !!cached &&
    cacheAgeHours(cached) < POSIZIONE_CACHE_FRESCA_ORE;
  const inWidget = typeof config !== "undefined" && !!config.runsInWidget;
  // GPS e download dati in parallelo: il fix lento non si somma
  // all'attesa della rete. Niente GPS se c'e' un preset fisso, se la
  // localizzazione e' spenta, o se nel widget la cache e' fresca
  // (< 1 ora). In app l'esecuzione manuale chiede sempre il GPS, cosi'
  // resta il modo per seminare/aggiornare la cache a mano.
  let positionPromise = null;
  if (!preset && LOCALIZZAZIONE_AUTOMATICA && !(inWidget && cacheFresh)) {
    positionPromise = currentPosition();
  }
  // Rete con timeout 12 s; se fallisce, copia salvata sul telefono
  // (dichiarata offline nel footer). Errore solo senza rete E senza copia.
  const data = await loadWidgetData();
  if (!data) {
    return errorWidget(baseWidget(null), "Dati non raggiungibili e nessuna copia salvata sul telefono. Nessun prezzo mostrato, per non darti numeri vecchi.");
  }

  // Riferimento: preset se impostato; altrimenti posizione attuale se
  // disponibile e coperta dai dati, cache se il GPS fallisce, comune
  // HOME come ultima riserva. Le coordinate non lasciano il telefono.
  const home = homeReference(data);
  let ref = home;
  let pools = home ? poolsFor(data, home) : null;
  // Coperta = almeno un carburante con distributori entro il raggio
  // allargato. Un carburante assente non rende la posizione "fuori
  // copertura": il suo blocco lo dichiara onestamente.
  const hasStations = p => !!p && p.some(info => info.pool.length > 0);
  const provinceList = (data.province || []).join(", ");

  // Nota onesta quando una posizione non ha distributori: fuori area
  // coperta (comune coperto lontano) vs in area ma pool vuoti.
  function noStationsNote(lat, lon, subject) {
    const cov = coverageInfo(data, lat, lon);
    if (cov.inArea) {
      return `${subject} in area coperta (comune coperto più vicino ${cov.nearestComune}, ${fmt(cov.nearestComuneKm, 0)} km) ma nessun distributore dei tuoi carburanti entro ${RAGGIO_ALLARGATO} km: mostro ${HOME.comune}. Posizione non salvata in cache.`;
    }
    return `${subject} fuori dall'area coperta dai dati widget (${provinceList}): mostro ${HOME.comune}. Posizione non salvata in cache.`;
  }

  // Salva una posizione GPS solo dopo averla verificata coperta dai
  // dati, e aggiorna la diagnostica con l'esito delle due copie.
  function acceptGps(gps, gpsRef, gpsPools) {
    const saved = saveLastPosition(gps);
    CACHE_DIAG = {
      position: saved.saved
        ? { lat: gps.lat, lon: gps.lon, savedAt: saved.savedAt }
        : cached,
      keychain: saved.keychain || cacheInfo.keychain,
      file: saved.file || cacheInfo.file,
    };
    ref = gpsRef;
    pools = gpsPools;
  }

  if (preset) {
    if (preset.type === "home") {
      if (home) ref = { ...home, note: "Preset widget: casa.", noteKind: "info" };
    } else if (preset.type === "lavoro-non-impostato") {
      if (home) {
        ref = { ...home, note: `Preset "lavoro" non impostato (comune LAVORO vuoto in testa allo script): mostro ${HOME.comune}.` };
      }
    } else if (preset.type === "comune") {
      const found = comuneReference(data, preset.comune, preset.provincia, "preset");
      if (found) {
        ref = found;
        pools = poolsFor(data, found);
      } else if (home) {
        ref = { ...home, note: `Preset "${preset.comune}" non trovato tra i comuni coperti (${provinceList}): mostro ${HOME.comune}.` };
      }
    } else if (preset.type === "coords") {
      const presetRef = {
        lat: preset.lat, lon: preset.lon, place: "posizione preset",
        provincia: null, source: "preset", note: null,
      };
      const presetPools = poolsFor(data, presetRef);
      if (hasStations(presetPools)) {
        ref = presetRef;
        pools = presetPools;
      } else if (home) {
        ref = { ...home, note: noStationsNote(preset.lat, preset.lon, "Preset") };
      }
    }
  } else if (LOCALIZZAZIONE_AUTOMATICA) {
    let gps = positionPromise ? await positionPromise : null;
    if (gps && gps.ok) {
      const gpsRef = { lat: gps.lat, lon: gps.lon, place: "te", provincia: null, source: "gps", note: null };
      const gpsPools = poolsFor(data, gpsRef);
      if (hasStations(gpsPools)) {
        acceptGps(gps, gpsRef, gpsPools);
      } else if (home) {
        // Fuori copertura: NON salvare, la cache di casa resta valida.
        ref = { ...home, note: noStationsNote(gps.lat, gps.lon, "Posizione") };
      } else {
        return errorWidget(baseWidget(null), `Posizione fuori dall'area coperta dai dati widget (province: ${provinceList}) e comune HOME non coperto.`);
      }
    } else if (cached && cacheAgeHours(cached) <= POSIZIONE_CACHE_MAX_ORE) {
      const cacheRef = {
        lat: cached.lat, lon: cached.lon, place: "te", provincia: null,
        source: "cache", savedAt: cached.savedAt,
        note: gps
          ? positionFailureNote(gps, true)
          : `Cache fresca (${formatAge(cached.savedAt)} fa): GPS non richiesto in questo refresh.`,
        noteKind: gps ? null : "info",
      };
      const cachePools = poolsFor(data, cacheRef);
      if (hasStations(cachePools)) {
        ref = cacheRef;
        pools = cachePools;
      } else if (!gps) {
        // Cache fresca ma fuori copertura (raro: il salvataggio la
        // blocca): prova il GPS adesso invece di restare su HOME.
        gps = await currentPosition();
        const gpsRef = gps && gps.ok
          ? { lat: gps.lat, lon: gps.lon, place: "te", provincia: null, source: "gps", note: null }
          : null;
        const gpsPools = gpsRef ? poolsFor(data, gpsRef) : null;
        if (gpsRef && hasStations(gpsPools)) {
          acceptGps(gps, gpsRef, gpsPools);
        } else if (home) {
          ref = { ...home, note: noStationsNote(cached.lat, cached.lon, "Ultima posizione nota") };
        }
      } else if (home) {
        ref = { ...home, note: noStationsNote(cached.lat, cached.lon, "Ultima posizione nota") };
      }
    } else if (cached && home) {
      ref = { ...home, note: `Ultima posizione nota troppo vecchia (${formatAge(cached.savedAt)} fa, oltre ${POSIZIONE_CACHE_MAX_ORE} h): uso ${HOME.comune}. Tocca il widget per aggiornarla.` };
    } else if (home) {
      ref = { ...home, note: positionFailureNote(gps, false) };
    }
  }
  if (!ref) {
    return errorWidget(baseWidget(null), `Comune ${HOME.comune} (${HOME.provincia}) non coperto dal JSON leggero (province: ${provinceList}).`);
  }
  // Comune per il link al sito: quello del riferimento, o il comune
  // coperto piu' vicino alla posizione GPS/cache/preset.
  ref.siteComune = (ref.source === "home" || (ref.source === "preset" && ref.provincia))
    ? ref.place
    : (nearestComune(data, ref.lat, ref.lon) || HOME.comune);
  const w = baseWidget(ref);
  // Tap = aggiorna posizione; se URLScheme manca, il tap apre il sito
  // gia' impostato su comune e primo carburante.
  if (!tapUpdateUrl()) {
    w.url = siteUrl(ref.siteComune, ACTIVE_FUELS[0] && ACTIVE_FUELS[0].fuel);
  }
  const place = (ref.source === "gps" || ref.source === "cache") ? "te" : ref.place;
  const LABEL = { benzina: "Benzina", gasolio: "Gasolio", gpl: "GPL", metano: "Metano" };
  const fuels = ACTIVE_FUELS.slice(0, 2);
  if (fuels.length === 0) return errorWidget(w, "Nessun carburante configurato in testa allo script.");
  const biFuel = fuels.length > 1;

  function savingInfo(cfg, best, key) {
    const mediaProvincia = (ref.source === "gps" || ref.source === "cache") ? (best.p || HOME.provincia) : HOME.provincia;
    const stats = data.medie_provinciali?.[mediaProvincia]?.[key];
    const media = stats?.media;
    if (media == null) return null;
    const saving = (media - best.pr[key]) * cfg.litri;
    const unit = cfg.fuel === "metano" ? "€/kg" : "€/l";
    const unitQty = cfg.fuel === "metano" ? "kg" : "litri";
    return {
      media, mediana: stats.mediana != null ? stats.mediana : null,
      mediaProvincia, saving,
      text: saving > 0.005
        ? `Risparmi ${fmt(saving, 2)} € su ${fmt(cfg.litri, cfg.litri % 1 ? 1 : 0)} ${unitQty} vs media ${mediaProvincia}`
        : `In linea con la media ${mediaProvincia} (${fmt(media, 3)} ${unit})`,
      shortText: saving > 0.005 ? `risparmi ${fmt(saving, 2)} €` : `media ${mediaProvincia}`,
    };
  }

  // Data di comunicazione del prezzo migliore (campo dt di widget.json,
  // assente nei dati vecchi: in quel caso nessuna riga). Oltre 3 giorni
  // prima dell'estrazione e' un avviso: quel prezzo potrebbe non essere
  // piu' attuale anche se vince il confronto.
  function priceDateInfo(best, key) {
    const dt = best.dt && best.dt[key];
    if (!dt || !/^\d{4}-\d{2}-\d{2}$/.test(dt)) return null;
    const ageDays = Math.round(
      (Date.parse(data.data_estrazione) - Date.parse(dt)) / 86400000);
    const short = `${dt.slice(8, 10)}/${dt.slice(5, 7)}`;
    return {
      dt, short, ageDays, stale: ageDays > 3,
      text: ageDays > 3
        ? `prezzo comunicato il ${short} (${ageDays} gg prima dell'estrazione)`
        : `prezzo comunicato il ${short}`,
    };
  }

  // Vale la deviazione? Confronta il piu' economico col piu' vicino:
  // netto = risparmio sul pieno (litri del modello) - costo dei km extra
  // andata/ritorno al consumo dichiarato in CONSUMI, valutato al prezzo
  // del distributore economico. Stima dichiarata, non un verdetto assoluto:
  // se passi comunque di li', la deviazione vera e' minore.
  function deviationInfo(cfg, best, nearest, key) {
    if (!nearest) return null;
    if (nearest.id === best.id) return { same: true };
    const consumo = Number(CONSUMI[cfg.fuel]);
    if (!Number.isFinite(consumo) || consumo <= 0) return null;
    const extraKm = 2 * Math.max(0, best.d - nearest.d);
    const costoDeviazione = extraKm / 100 * consumo * best.pr[key];
    const risparmioLordo = (nearest.pr[key] - best.pr[key]) * cfg.litri;
    const netto = risparmioLordo - costoDeviazione;
    const unitQty = cfg.fuel === "metano" ? "kg" : "l";
    const sign = netto >= 0 ? "+" : "−";
    return {
      same: false, extraKm, costoDeviazione, risparmioLordo, netto, consumo,
      conviene: netto > 0.005,
      text: `${netto > 0.005 ? "✓ Conviene" : "✗ Non conviene"} vs più vicino: netto ${sign}${fmt(Math.abs(netto), 2)} € ` +
        `(deviazione +${fmt(extraKm, 1)} km A/R ≈ ${fmt(costoDeviazione, 2)} €, consumo stimato ${fmt(consumo, 1)} ${unitQty}/100 km)`,
    };
  }

  // Un blocco carburante, con densita' diversa per dimensione. Nel piccolo
  // bi-fuel prezzo e carburante stanno sulla stessa riga; nel grande si
  // aggiungono pieno stimato, media/mediana, data prezzo, piu' vicino e
  // badge deviazione. poolInfo = { pool, raggio, allargato, nearest }.
  function addFuelBlock(parent, cfg, poolInfo, idx) {
    const key = cfg.fuel + "_" + cfg.mode;
    const pool = poolInfo.pool;
    const best = pool[0];
    const label = LABEL[cfg.fuel] + " " + cfg.mode;
    const unit = cfg.fuel === "metano" ? "€/kg" : "€/l";
    const fromPosition = ref.source === "gps" || ref.source === "cache";

    if (!best) {
      addStyledText(parent, label, {
        size: IS_SMALL ? 11 : 12, weight: "semibold", color: "#a7b4c6", minScale: 0.8,
      });
      // Onesta' per carburante: se l'altro carburante c'e' ma questo no
      // (es. benzina presente, GPL assente entro 25 km), dirlo: la
      // posizione resta valida, manca solo questo carburante in zona.
      const otherPresent = pools.some((p, i) => i !== idx && p.pool.length > 0);
      const widened = poolInfo.allargato
        ? ` (raggio allargato da ${RAGGIO} km)` : "";
      addStyledText(parent, otherPresent
        ? `Nessun ${label} entro ${poolInfo.raggio} km ${fromPosition ? "da te" : `da ${place}`}${widened}: l'altro carburante c'è, questo no.`
        : `Nessun distributore entro ${poolInfo.raggio} km ${fromPosition ? "da te" : `da ${place}`}${widened}.`, {
        size: IS_SMALL ? 11 : 12, color: "#ffb224", lineLimit: 2, minScale: 0.75,
      });
      return;
    }

    const info = savingInfo(cfg, best, key);
    const priceDate = priceDateInfo(best, key);
    if (IS_SMALL && biFuel) {
      const row = parent.addStack();
      row.layoutHorizontally();
      row.centerAlignContent();
      addStyledText(row, label, { size: 11, weight: "semibold", color: "#a7b4c6", minScale: 0.75 });
      row.addSpacer();
      addStyledText(row, `${fmt(best.pr[key], 3)} ${unit}`,
        { size: 21, weight: "bold", color: "#b8f135", minScale: 0.7 });
      addStyledText(parent,
        `${best.c} · ${fmt(best.d, 1)} km${info ? " · " + info.shortText : ""}` +
        `${poolInfo.allargato ? ` · raggio ${poolInfo.raggio} km` : ""}` +
        `${priceDate && priceDate.stale ? ` · prezzo ${priceDate.short}` : ""}`,
        { size: 10, color: priceDate && priceDate.stale ? "#ffb224" : "#ffffff", minScale: 0.7 });
      return;
    }

    addStyledText(parent, label, {
      size: IS_LARGE && !biFuel ? 13 : 11,
      weight: "semibold", color: "#a7b4c6", minScale: 0.8,
    });
    addStyledText(parent, `${fmt(best.pr[key], 3)} ${unit}`, {
      size: IS_SMALL ? 32 : IS_LARGE ? (biFuel ? 28 : 42) : (biFuel ? 24 : 34),
      weight: "bold", color: "#b8f135", minScale: 0.65,
    });
    addStyledText(parent, `${best.b || "Distributore"} · ${best.c} · ${fmt(best.d, 1)} km`, {
      size: IS_SMALL ? 11 : IS_LARGE ? (biFuel ? 13 : 16) : (biFuel ? 11 : 14),
      weight: "semibold", color: "#ffffff",
      lineLimit: 1, minScale: IS_MEDIUM && biFuel ? 0.6 : 0.7,
    });
    if (poolInfo.allargato) {
      addStyledText(parent,
        `Nessuno entro ${RAGGIO} km: raggio allargato a ${poolInfo.raggio} km per ${label}.`,
        { size: IS_SMALL ? 9 : 10, color: "#ffb224", lineLimit: 1, minScale: 0.65 });
    }

    if (IS_SMALL) {
      if (info) {
        addStyledText(parent, info.shortText, { size: 10, color: "#b8f135", minScale: 0.75 });
      }
      if (priceDate && priceDate.stale) {
        addStyledText(parent, priceDate.text,
          { size: 9, color: "#ffb224", lineLimit: 1, minScale: 0.7 });
      }
      return;
    }

    if (best.a && IS_LARGE && !biFuel) {
      addStyledText(parent, best.a, {
        size: 12, color: "#a7b4c6", minScale: 0.7,
      });
    }
    if (info) {
      addStyledText(parent, IS_MEDIUM && biFuel
        ? `${info.shortText} · ${fmt(cfg.litri, cfg.litri % 1 ? 1 : 0)} ${cfg.fuel === "metano" ? "kg" : "l"}` +
          `${priceDate ? ` · prezzo ${priceDate.short}` : ""}`
        : info.text + (priceDate && !IS_LARGE ? ` · ${priceDate.text}` : ""), {
        size: IS_LARGE && !biFuel ? 13 : (biFuel ? 11 : 12),
        color: priceDate && priceDate.stale && IS_MEDIUM ? "#ffb224" : "#b8f135",
        lineLimit: IS_MEDIUM && biFuel ? 1 : 2, minScale: 0.6,
      });
    } else if (priceDate && !IS_LARGE) {
      addStyledText(parent, priceDate.text, {
        size: 11, color: priceDate.stale ? "#ffb224" : "#7e8da1",
        lineLimit: 1, minScale: 0.65,
      });
    }

    if (IS_LARGE) {
      const unitQty = cfg.fuel === "metano" ? "kg" : "litri";
      const details = [`Pieno stimato ${fmt(best.pr[key] * cfg.litri, 2)} €`];
      if (info) {
        details.push(`media ${info.mediaProvincia} ${fmt(info.media, 3)} ${unit}`);
        if (info.mediana != null) {
          details.push(`mediana ${fmt(info.mediana, 3)} ${unit}`);
        }
      }
      details.push(`${fmt(cfg.litri, cfg.litri % 1 ? 1 : 0)} ${unitQty}`);
      if (priceDate) details.push(priceDate.text);
      addStyledText(parent, details.join(" · "), {
        size: biFuel ? 10 : 12,
        color: priceDate && priceDate.stale ? "#ffb224" : "#7e8da1",
        lineLimit: 1, minScale: 0.6,
      });
      // Piu' vicino + badge deviazione (spunto Fuelio): il piu' economico
      // da solo puo' far perdere soldi se e' lontano.
      const nearest = poolInfo.nearest;
      const deviation = deviationInfo(cfg, best, nearest, key);
      if (deviation && deviation.same) {
        addStyledText(parent,
          `È anche il più vicino (${fmt(best.d, 1)} km): nessuna deviazione.`,
          { size: biFuel ? 10 : 12, color: "#b8f135", lineLimit: 1, minScale: 0.65 });
      } else if (nearest && deviation) {
        addStyledText(parent,
          `Più vicino: ${nearest.b || "Distributore"} · ${nearest.c} · ${fmt(nearest.pr[key], 3)} ${unit} · ${fmt(nearest.d, 1)} km`,
          { size: biFuel ? 10 : 12, color: "#a7b4c6", lineLimit: 1, minScale: 0.65 });
        addStyledText(parent, deviation.text, {
          size: biFuel ? 10 : 12, weight: "semibold",
          color: deviation.conviene ? "#b8f135" : "#ffb224",
          lineLimit: 1, minScale: 0.6,
        });
      }
      if (!biFuel) {
        // Con un solo carburante c'e' spazio anche per le alternative
        // per prezzo (seconda e terza scelta).
        pool.slice(1, 3).forEach((alt, i) => {
          addStyledText(parent,
            `${i === 0 ? "Alternativa" : "Terza scelta"}: ${alt.b || "Distributore"} · ${alt.c} · ${fmt(alt.pr[key], 3)} ${unit} · ${fmt(alt.d, 1)} km`,
            { size: 12, color: "#a7b4c6", lineLimit: 1, minScale: 0.65 });
        });
      }
    }
  }

  if (IS_MEDIUM && biFuel) {
    // Medio bi-fuel: due colonne affiancate, niente impilamento che
    // spinge fuori titolo e data.
    w.addSpacer();
    const row = w.addStack();
    row.layoutHorizontally();
    fuels.forEach((cfg, idx) => {
      if (idx > 0) row.addSpacer(12);
      const col = row.addStack();
      col.layoutVertically();
      addFuelBlock(col, cfg, pools[idx], idx);
    });
    w.addSpacer();
  } else {
    // Piccolo, medio singolo e grande: blocchi impilati con spacer
    // flessibili che centrano/distribuiscono il contenuto in verticale.
    if (!IS_SMALL) w.addSpacer();
    fuels.forEach((cfg, idx) => {
      if (idx > 0) {
        if (IS_LARGE) w.addSpacer();
        else w.addSpacer(IS_SMALL ? 7 : 8);
      }
      addFuelBlock(w, cfg, pools[idx], idx);
    });
    if (!IS_SMALL) w.addSpacer();
    else w.addSpacer(5);
  }

  // Data prezzi sempre visibile; avviso esplicito se i dati sono vecchi
  // o se arrivano dalla copia offline salvata sul telefono.
  const ageDays = Math.floor((Date.now() - new Date(data.data_estrazione + "T08:00:00")) / 86400000);
  const stale = ageDays > 2;
  let footText;
  if (DATA_SOURCE.fromCache) {
    footText = IS_SMALL
      ? `MIMIT ${data.data_estrazione} · OFFLINE (copia salvata)`
      : `${DATA_SOURCE.networkOlder
          ? "Rete con dati più vecchi: uso la copia salvata"
          : "OFFLINE: uso la copia salvata"} il ${formatSavedDateTime(DATA_SOURCE.savedAt)}` +
        ` · prezzi MIMIT 8:00 del ${data.data_estrazione} (${ageDays} giorni fa)`;
  } else {
    footText = IS_SMALL
      ? `MIMIT ${data.data_estrazione}${stale ? " · dati vecchi" : ""}`
      : `prezzi MIMIT 8:00 del ${data.data_estrazione}` +
        (stale ? ` · ATTENZIONE: dati di ${ageDays} giorni fa, potrebbero non essere attuali` : "");
  }
  addStyledText(w, footText, {
    size: IS_SMALL ? 9 : IS_LARGE ? 11 : 10,
    color: stale || DATA_SOURCE.fromCache ? "#ffb224" : "#7e8da1",
    lineLimit: IS_SMALL ? 1 : 2, minScale: 0.7,
  });
  if (IS_LARGE) {
    // Link secondario al sito (il tap sul resto del widget aggiorna la
    // posizione): la riga e' uno stack con proprio URL, che in
    // Scriptable prevale su quello del widget per quell'area.
    w.addSpacer(3);
    const linkRow = w.addStack();
    linkRow.layoutHorizontally();
    linkRow.url = siteUrl(ref.siteComune, fuels[0] && fuels[0].fuel);
    const linkText = addStyledText(linkRow,
      `Apri il sito (${ref.siteComune}) ›`,
      { size: 11, weight: "semibold", color: "#b8f135", minScale: 0.75 });
    try { linkText.url = linkRow.url; } catch (e) { /* basta lo stack */ }
  }
  return w;
}

// Chiamata da Comando Rapido: le coordinate arrivano in
// args.shortcutParameter (oggetto, JSON o testo "lat,lon": vedi
// istruzioni in testa). Le salva in cache senza anteprima ne' avvisi,
// cosi' le automazioni arrivo/uscita restano silenziose.
function handleShortcutParameter(value) {
  const coords = parseCoordinateInput(value);
  let outcome;
  if (!coords) {
    outcome = "Posizione benzina: parametro Comando Rapido non riconosciuto, cache non aggiornata.";
    console.warn(outcome);
  } else {
    const saved = saveLastPosition(coords);
    if (saved.saved) {
      outcome = `Posizione benzina aggiornata alle ${formatSavedTime(saved.savedAt)} (Keychain ${saved.keychain ? "sì" : "no"}, file ${saved.file ? "sì" : "no"}).`;
      console.log(outcome);
    } else if (saved.reason === "fuori copertura") {
      outcome = "Posizione benzina fuori dall'area coperta: cache precedente conservata.";
      console.warn(outcome);
    } else {
      outcome = "Posizione benzina non salvata: cache precedente conservata.";
      console.warn(outcome);
    }
  }
  try {
    if (typeof Script !== "undefined" &&
        typeof Script.setShortcutOutput === "function") {
      Script.setShortcutOutput(outcome);
    }
  } catch (e) { /* output facoltativo */ }
}

// Tap sul widget (?aggiorna=1): GPS con calma in app, salvataggio
// cache, avviso con esito e pulsante per aprire il sito.
async function handleUpdateRequest() {
  const gps = await currentPosition({ explicit: true,
    onLateFix: pos => { const sv = saveLastPosition(pos);
      console.log("Fix tardivo salvato in cache:", sv.saved); } });
  let title;
  let message;
  if (gps && gps.ok) {
    const saved = saveLastPosition(gps);
    if (saved.saved) {
      title = "Posizione aggiornata";
      message = `Salvata alle ${formatSavedTime(saved.savedAt)} ` +
        `(Keychain ${saved.keychain ? "sì" : "no"}, file ${saved.file ? "sì" : "no"}). ` +
        "Il widget la userà dal prossimo aggiornamento di iOS.";
    } else if (saved.reason === "fuori copertura") {
      title = "Posizione fuori copertura";
      message = "Sei fuori dall'area coperta dai dati widget " +
        "(TV, VE, PD, VI, BL, PN, UD): posizione non salvata, " +
        "la cache precedente resta valida.";
    } else {
      title = "Posizione non salvata";
      message = "GPS riuscito ma salvataggio cache non riuscito: " +
        "la cache precedente resta valida.";
    }
  } else {
    title = "Posizione non aggiornata";
    const cacheInfo = loadPositionCache();
    const cacheNote = cacheInfo.position
      ? `Ultima posizione nota di ${formatAge(cacheInfo.position.savedAt)} fa resta valida.`
      : "Nessuna posizione in cache: il widget usa il comune impostato.";
    message = (gps && gps.kind === "permission"
      ? "Permesso posizione negato a Scriptable: controlla Impostazioni iOS > Scriptable > Posizione. "
      : gps && gps.kind === "timeout"
        ? `Nessuna risposta da iOS (${gps.detail}, accuratezza 3 km). ` +
          "Se il fix arriva nei prossimi minuti viene salvato comunque. " +
          "Prova all'aperto o vicino a una finestra e riprova. "
        : `Errore iOS: ${(gps && gps.detail) || "sconosciuto"}. `) +
      cacheNote;
  }
  try {
    const alert = new Alert();
    alert.title = title;
    alert.message = message;
    alert.addAction("Apri sito");
    alert.addCancelAction("Chiudi");
    const choice = await alert.presentAlert();
    if (choice === 0 && typeof Safari !== "undefined" &&
        typeof Safari.open === "function") {
      Safari.open(siteUrl(HOME.comune, ACTIVE_FUELS[0] && ACTIVE_FUELS[0].fuel));
    }
  } catch (e) {
    // Alert non disponibile: ripiega sull'anteprima del widget.
    console.warn("Avviso aggiornamento non mostrato:", sanitizePositionError(e));
    const widget = await buildWidget();
    await widget.presentMedium();
  }
}

async function main() {
  const shortcutValue = typeof args !== "undefined" ? args.shortcutParameter : null;
  if (shortcutValue != null && shortcutValue !== "") {
    handleShortcutParameter(shortcutValue);
    return;
  }
  const query = typeof args !== "undefined" ? args.queryParameters : null;
  if (query && (query.aggiorna === "1" || query.aggiorna === 1 ||
      query.aggiorna === true)) {
    await handleUpdateRequest();
    return;
  }
  const widget = await buildWidget();
  if (config.runsInWidget) {
    Script.setWidget(widget);
  } else if (IS_SMALL) {
    await widget.presentSmall();
  } else if (IS_LARGE) {
    await widget.presentLarge();
  } else {
    await widget.presentMedium();
  }
}

await main();
Script.complete();
