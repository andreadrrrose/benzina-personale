# Benzina personale

Strumento **a uso personale** per trovare il distributore più economico
vicino a casa e sapere quanto si risparmia sul proprio pieno. Non è un
servizio pubblico né commerciale: niente account, niente analytics, pagina
`noindex`. Si apre su Carbonera (TV) e dintorni, ma la ricerca comune copre
tutta l'Italia.

## Come funziona

- **Dati**: open data MIMIT, Osservaprezzi carburanti (dataset "Carburanti:
  prezzi praticati e anagrafica degli impianti"), licenza **IODL 2.0** con
  attribuzione al Ministero delle Imprese e del Made in Italy:
  https://www.mimit.gov.it/it/open-data/elenco-dataset/carburanti-prezzi-praticati-e-anagrafica-degli-impianti
- **Aggiornamento automatico giornaliero**: il workflow GitHub Actions in
  `.github/workflows/aggiorna-prezzi.yml` scarica ogni mattina i due CSV
  MIMIT, rigenera i JSON in `site/data/` con `scripts/build_data.py`,
  li sottopone al controllo di sanità `scripts/check_data.py` (che valida
  anche mediana/esclusi alti delle statistiche e le date `dt` dei prezzi
  in `widget.json`, in modo retrocompatibile con dati vecchi) e committa
  solo se i dati sono cambiati e il controllo passa. I cron GitHub sono
  in UTC e l'Italia cambia ora due volte l'anno, quindi il workflow ha
  più cron UTC (06:30, 07:30, 08:30, 09:30) e una guardia sull'ora
  locale `Europe/Rome`: lavora solo il primo run dalle 08:30 italiane in
  poi (prezzi MIMIT in vigore dalle 08:00) e solo se i dati di oggi non
  ci sono già; i run successivi sono retry (~09:30 e ~10:30 italiane)
  se MIMIT non ha ancora pubblicato o un run è fallito/in ritardo.
  Un solo commit effettivo al giorno. Se dopo i tentativi l'estrazione
  non è di oggi/ieri o il controllo fallisce, il job finisce **rosso**
  con il motivo nel Summary del run e **nessun commit**: restano i dati
  precedenti con la loro data, mai dati vecchi spacciati per nuovi.
  Nessun segreto da configurare: usa il `GITHUB_TOKEN` automatico, con
  permessi minimi `contents: write`. Il controllo (`check_data.py`)
  verifica anche sigle provincia valide (niente file/comuni fantasma),
  coerenza meta↔file (impianti, prezzi, comuni, widget, contabilità
  prezzi) ed età di ogni singolo prezzo (max 10 giorni).
- **Sito**: statico, mobile-first, PWA installabile in Home. Pulsante
  "Usa la mia posizione": il permesso viene chiesto dal browser solo al
  clic, i risultati sono entro 15 km dalla posizione attuale (anche
  caricando le province vicine) e il riferimento usato è dichiarato in
  pagina. Se il permesso è negato o la posizione non è disponibile, resta
  il comune cercato. Le coordinate sono usate solo per calcolare le
  distanze nella pagina e non vengono inviate a server.
  (`site/index.html`, nessun framework). È deployato una volta su Netlify
  e legge i JSON freschi dall'URL raw di questo repo (`DATA_BASE` in
  `site/index.html`), così i commit giornalieri dei dati non redeployano
  il sito e non consumano crediti Netlify. Se l'URL raw non risponde,
  ripiega sui JSON inclusi nel deploy, mostrando sempre la data prezzi.
- **Widget iPhone**: `widget/benzina-personale-widget.js`, script per
  l'app gratuita Scriptable. Mostra uno o due carburanti (bi-fuel, es.
  benzina+GPL), per ciascuno il distributore più economico vicino al
  comune, prezzo, distanza, risparmio sui propri litri rispetto alla
  media provinciale, data di comunicazione del prezzo migliore (con
  avviso se è di oltre 3 giorni prima dell'estrazione) e data prezzi.
  Il layout è responsive in base a `config.widgetFamily`: piccolo
  essenziale con prezzi compatti, medio centrato (due colonne se
  bi-fuel), grande con dettagli, costo stimato del pieno, media e
  mediana provinciali, distributore più vicino e badge "vale la
  deviazione?" (netto = risparmio sul pieno meno costo dei km extra
  andata/ritorno al consumo stimato dichiarato in `CONSUMI`, l/100 km,
  metano kg/100 km). Legge `site/data/widget.json` (JSON leggero,
  province TV, VE, PD, VI, BL, PN, UD, con data `dt` per ciascun prezzo
  e medie provinciali con mediana) dall'URL raw del repo, con timeout
  di rete di 12 secondi: a ogni download riuscito salva una copia sul
  telefono (`benzina-widget-dati-cache.json` nei documenti Scriptable;
  il Keychain è troppo piccolo per ~600 KB) e se la rete è giù usa
  quella copia dichiarando nel footer offline, ora di salvataggio e
  data dei prezzi; se la rete risponde con un'estrazione più vecchia
  della copia, vince la copia. Il raggio di ricerca è `RAGGIO_KM`
  (default 15): se per un carburante non c'è nessun distributore entro
  quel raggio, il widget allarga da solo a 25 km solo per quel
  carburante e lo dichiara nel blocco, senza falsare le distanze; se un
  carburante manca anche entro 25 km mentre l'altro c'è (es. benzina
  presente, GPL assente), il blocco lo dice onestamente e la posizione
  resta valida. La copertura è verificata sui dati reali (comune
  coperto più vicino e distributori entro il raggio allargato): una
  posizione fuori copertura non sovrascrive mai la cache di casa.
  La configurazione principale è `MODELLO` in testa allo script, con il
  nome esatto del modello scelto sul sito: il widget contiene lo stesso
  database di 57 modelli e ricava da solo carburanti e litri del
  serbatoio. Sito e Scriptable sono app separate e non condividono le
  impostazioni (il sito salva in `localStorage` nel browser), quindi il
  nome del modello va scritto una volta anche nello script; dopo la
  selezione, il sito mostra la riga `MODELLO = "..."` pronta da copiare.
  `LITRI_ABITUALI` permette un override facoltativo se si vuole calcolare
  su un rifornimento abituale invece che sul pieno; se `MODELLO` è vuoto
  o non viene trovato, il widget usa la configurazione manuale `FUELS`
  (default generico benzina+GPL) e segnala l'avviso. Le costanti di
  configurazione in testa allo script (blocco `CONFIGURAZIONE`) hanno
  nomi stabili e una riga ciascuna — `SITE_URL`, `HOME`, `LAVORO`,
  `MODELLO`, `LITRI_ABITUALI`, `MODALITA`, `FUELS`, `RAGGIO_KM`,
  `CONSUMI` — così il sito può generare uno script personalizzato
  sostituendole.
  `LOCALIZZAZIONE_AUTOMATICA = true` (default): il widget usa la
  posizione attuale dell'iPhone (al primo uso iOS chiede il permesso per
  Scriptable) e cerca entro il raggio impostato, dichiarando
  "Riferimento: posizione attuale". Quando la posizione riesce ed è
  coperta dai dati, coordinate e ora vengono salvate solo sul telefono
  in doppia copia (Keychain + `benzina-ultima-posizione.json` nei
  documenti locali di Scriptable): in Home iOS a volte non fornisce il
  GPS ai widget anche con permesso corretto, mentre eseguendo lo script
  dentro Scriptable di solito riesce. Se nel widget il GPS fallisce,
  viene riusata l'ultima posizione nota se ha meno di 12 ore, dichiarata
  come "ultima posizione nota HH:MM"; se è più vecchia, assente o fuori
  dalle province coperte dal JSON leggero (TV, VE, PD, VI, BL, PN, UD),
  ripiega sul comune `HOME` dichiarando il motivo. Il tap sul widget
  riapre lo script in Scriptable per aggiornare la posizione; un
  Comando Rapido può passargli le coordinate (`args.shortcutParameter`)
  e il Parameter del widget accetta preset fissi (`casa`, `lavoro`,
  nome comune). Le coordinate restano sul telefono: servono solo per le
  distanze in locale, nessun invio a server oltre al download prezzi
  già esistente. Con `false` usa sempre il comune `HOME`.
- **La tua auto**: ricerca modello da un database locale di 57 modelli
  diffusi in Italia (incluse versioni bi-fuel GPL/metano): la selezione
  imposta carburanti e capacità serbatoi da schede tecniche pubbliche,
  con valori stimati segnati come "stima" e sempre correggibili a mano.
  Configurazione bi-fuel con carburante principale + secondo opzionale,
  serbatoio e quantità abituale per ciascuno: la vista mostra un blocco
  per carburante con migliore stazione vicina, prezzo, distanza e
  risparmio sui litri di quel serbatoio (GPL in litri, metano in kg,
  unità mai mescolate). Tipologia con preset resta come alternativa.
  La scelta resta solo in `localStorage` sul dispositivo.

## Limiti da sapere

- I prezzi sono **autodichiarati dai gestori** e si riferiscono alle
  **ore 8:00 del giorno di estrazione** indicato nel sito e nel widget:
  alla pompa possono differire. Controlla sempre il prezzo esposto.
- Solo carburanti standard (benzina, gasolio, GPL, metano): i "speciali"
  di bandiera sono esclusi. Metano in €/kg, altri carburanti in €/litro.
- Prezzi comunicati da oltre **10 giorni** prima dell'estrazione e prezzi
  fuori intervallo di sanità sono esclusi dalla pipeline (con 30 giorni
  restavano in vetrina impianti probabilmente chiusi e prezzi fossili
  che potevano vincere come "più economici"). Anche le righe anagrafica
  con sigla provincia non valida (colonne CSV slittate: es. ANZIO, ROMA)
  sono scartate e contate nel meta, e i file provincia stale vengono
  rimossi a ogni rigenerazione.
- **Prezzi anomali esclusi**: alcuni gestori comunicano valori errati
  (es. gasolio self a 1,198 €/l a Castelfranco Veneto, ~45% sotto la
  mediana provinciale). La pipeline esclude i prezzi oltre il 20% sotto
  la mediana provinciale per benzina/gasolio (25% GPL, 30% metano):
  63 prezzi esclusi nell'estrazione del 10/12/2026 (con età massima 10 giorni).
- **Statistiche oneste**: `stats.json` e le medie provinciali in
  `widget.json` riportano per ciascun gruppo (nazionale, regioni,
  province) `n`, `media`, `mediana`, `min`, `max` ed `esclusi_alti`.
  La mediana è calcolata su tutti i prezzi del gruppo; media/min/max/n
  escludono i prezzi oltre il 30% sopra la mediana (gruppi con almeno
  10 prezzi), quasi certamente errori di comunicazione che inquinavano
  media e max: la stazione resta però in lista con il suo prezzo, viene
  esclusa solo dalle statistiche e contata in `esclusi_alti` (e nel meta,
  per livello). Estrazione 10/12/2026: 45 esclusi a livello nazionale,
  41 regionale, 38 provinciale; max benzina self nelle stats nazionali
  da 2,789 a 2,41 €/l, con la stazione da 2,789 ancora in lista.
  `mediana` ed `esclusi_alti` sono campi aggiuntivi retrocompatibili.
- Il repo è pubblico perché sito e widget devono leggere i JSON via URL
  raw senza token. Nel repo ci sono solo codice e dati open MIMIT: nessun
  dato personale. Anche il link del sito Netlify è pubblico per chi lo
  conosce (`noindex` non è una password): condividilo solo con chi vuoi.

## Messa in funzione (una volta sola)

Nome repo consigliato, neutro: **`benzina-personale`**
(alternativa: `prezzi-carburanti-personale`).

1. Crea un repo **pubblico** su GitHub con quel nome, senza README,
   licenza o .gitignore iniziali (sono già in questa cartella).
2. Carica tutto il contenuto di questa cartella nel repo, branch `main`:
   - da web: "uploading an existing file" e trascina file e cartelle
     (attenzione: la cartella `.github` deve arrivare nel repo, altrimenti
     il workflow non parte);
   - oppure con git:
     ```bash
     git init -b main
     git add .
     git commit -m "Benzina personale: sito, pipeline e aggiornamento automatico"
     git remote add origin https://github.com/andreadrrrose/benzina-personale.git
     git push -u origin main
     ```
3. Su GitHub apri la scheda **Actions** e abilita i workflow se richiesto.
   Poi lancia una prima volta a mano **Aggiorna prezzi MIMIT** con
   "Run workflow" e verifica che finisca verde e crei un commit
   "Prezzi MIMIT aggiornati (estrazione …)" in `site/data/`.
   Da lì in poi parte da solo ogni mattina dalle 08:30 italiane (cron
   UTC multipli + guardia Europe/Rome, retry ~09:30 e ~10:30: vedi
   "Come funziona"). Nota: il connettore GitHub di Dino non può
   caricare/aggiornare file workflow, quindi ogni modifica a
   `aggiorna-prezzi.yml` va incollata a mano da web (istruzioni in
   testa al file YAML e qui sotto in "Aggiornare il workflow").
4. Sostituisci i segnaposto `andreadrrrose/benzina-personale` con il tuo utente GitHub e il
   nome del repo in due punti, poi committa la modifica:
   - `DATA_BASE` in `site/index.html`
     (`https://raw.githubusercontent.com/andreadrrrose/benzina-personale/main/site/data/`);
   - `DATA_URL_OVERRIDE` in `widget/benzina-personale-widget.js`.
5. Deploya il sito su Netlify **una volta**: trascina la cartella `site/`
   su https://app.netlify.com/drop (da loggato), dai al sito un nome
   neutro, es. `benzina-carbonera`. Non serve collegare Netlify al repo:
   i dati arrivano dall'URL raw GitHub. Se preferisci collegarlo, il
   `netlify.toml` in root pubblica `site/` e salta il redeploy quando
   cambiano solo i dati, così i commit giornalieri non consumano crediti.
6. Apri l'URL Netlify sul telefono, verifica che si apra su Carbonera con
   la data prezzi di oggi, poi "Aggiungi a Home" da Safari.
7. Widget: installa Scriptable, incolla
   `widget/benzina-personale-widget.js`, imposta `SITE_URL` con l'URL
   Netlify, il comune e `MODELLO` con il nome esatto mostrato dal sito
   in "La tua auto" dopo la selezione del modello: carburanti e litri
   del serbatoio vengono dal database modelli dello script, senza
   regolare i litri a mano (override facoltativo `LITRI_ABITUALI`).
   Per condividerlo con ragazza e amici usa la sezione del sito
   "Condividi con un amico" (sotto): genera link personale e script
   widget già configurato, senza modificare file a mano. Nel widget
   il GPS è un solo tentativo permissivo (3 km, ~6 s; in app tentativi
   più lunghi), perché iOS concede la posizione ai widget in finestre
   limitate anche con permesso corretto ("Mentre usi l'app o i widget"
   + posizione esatta): il tap sul widget riapre lo script per
   aggiornare la posizione, la cache Keychain+file la riusa per 12 ore
   dichiarando l'ora, e un Comando Rapido "Ottieni posizione attuale
   -> Esegui script" con automazioni arrivo/uscita dai luoghi abituali
   la semina da solo (istruzioni in testa allo script).

## Sito: deviazione, profili e autoconfigurazione amici

- **Vale la deviazione?** Ordinamento default "Costo totale": prezzo x
  litri + costo dei km extra andata/ritorno rispetto al distributore
  più vicino, al consumo configurabile per carburante (default
  dichiarati benzina 6,5, gasolio 5,5, GPL 8,5 l/100 km, metano
  4,5 kg/100 km). Badge conviene / non conviene / indifferente; stima
  in linea d'aria, dichiarata, non una promessa.
- **Modalità per carburante**: default benzina/gasolio self, GPL/metano
  servito (il GPL self in Italia è raro); ricerca comune con province
  confinanti entro il raggio; banner se i dati hanno più di 1 giorno;
  tap stazione apre Apple Maps.
- **Profili one-tap**: Andrea (Corsa bi-fuel, Carbonera), 208 diesel
  (Resana) e un profilo personalizzato salvato sul dispositivo.
- **Condividi con un amico**: dal sito, con comune/auto correnti,
  genera un link personale con parametri URL (nessun account, nessun
  dato inviato a server: la configurazione vive nel link e poi nel
  `localStorage` dell'amico) e uno script widget personalizzato
  scaricabile/copiabile: al clic scarica il widget generico da questo
  repo e sostituisce le costanti `HOME, LAVORO, MODELLO,
  LITRI_ABITUALI, MODALITA, FUELS` in locale; se la rete manca offre il
  blocco configurazione da incollare. Il link funziona in tutta
  Italia; il widget leggero copre TV, VE, PD, VI, BL, PN, UD.

## Riusarlo per un altro comune

- Sito: cerca il comune nella barra di ricerca; per cambiare il comune
  di apertura, modifica la riga `comuni.find(c=>c.comune==='Carbonera'…)`
  in `site/index.html`.
- Widget: cambia `HOME` (comune e provincia) e `MODELLO` in testa allo
  script (nome esatto dal database modelli del sito). Se il comune è fuori dalle province del JSON leggero, allarga
  la lista `widget_provinces` in `scripts/build_data.py` e rigenera.

## Aggiornare il workflow (incolla manuale, una volta per modifica)

Il connettore GitHub di Dino non può caricare file in
`.github/workflows/`: il workflow va incollato a mano da Andrea.

1. Apri https://github.com/andreadrrrose/benzina-personale e vai in
   `.github/workflows/aggiorna-prezzi.yml` (se non esiste: "Add file" →
   "Create new file", nome esatto `.github/workflows/aggiorna-prezzi.yml`).
   In alternativa: scheda **Actions** → "Aggiorna prezzi MIMIT" → menu
   "…" in alto a destra → "View workflow file".
2. Icona matita (Edit), seleziona tutto e sostituisci incollando
   l'intero contenuto aggiornato di `.github/workflows/aggiorna-prezzi.yml`.
3. "Commit changes" sul branch `main`.
4. Scheda **Actions** → "Aggiorna prezzi MIMIT" → "Run workflow" per
   provarlo subito: deve finire verde (o segnalare che i dati di oggi
   ci sono già). Se finisce rosso, leggi il Summary del run: i prezzi
   non sono stati aggiornati e restano quelli precedenti con la loro data.

## Sviluppo locale

```bash
python3 scripts/build_data.py            # scarica CSV freschi e rigenera i JSON
python3 scripts/build_data.py --offline  # usa i CSV già in data/
python3 scripts/check_data.py            # controllo: estrazione oggi/ieri (default)
python3 scripts/check_data.py --max-age-days 2  # solo test offline su snapshot vecchi
bash scripts/update.sh                   # aggiornamento manuale completo
cd site && python3 -m http.server 8000   # poi http://localhost:8000
```

I CSV grezzi in `data/` sono rigenerabili e ignorati da git (`.gitignore`).

## Licenza

Codice: MIT (vedi `LICENSE`). Dati prezzi: IODL 2.0, fonte MIMIT
Osservaprezzi carburanti, come indicato sopra e nel footer del sito.
