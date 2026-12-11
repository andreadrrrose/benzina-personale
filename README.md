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
  li sottopone al controllo di sanità `scripts/check_data.py` (se i numeri
  crollano, niente commit: restano i dati precedenti con la loro data) e
  committa solo se i dati sono cambiati. Nessun segreto da configurare:
  usa il `GITHUB_TOKEN` automatico, con permessi minimi `contents: write`.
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
  media provinciale e data prezzi. Il layout è responsive in base a
  `config.widgetFamily`: piccolo essenziale con prezzi compatti, medio
  centrato (due colonne se bi-fuel, senza testi tagliati), grande con
  dettagli, costo stimato del pieno e stazione alternativa. Legge
  `site/data/widget.json`
  (JSON leggero, province TV, VE, PD, VI, BL, PN, UD) dall'URL raw del repo.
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
  (default generico benzina+GPL) e segnala l'avviso.
  `LOCALIZZAZIONE_AUTOMATICA = true` (default): il widget usa la
  posizione attuale dell'iPhone (al primo uso iOS chiede il permesso per
  Scriptable) e cerca entro il raggio impostato, dichiarando
  "Riferimento: posizione attuale". Quando la posizione riesce, coordinate
  e ora vengono salvate solo sul telefono in
  `benzina-ultima-posizione.json` nei documenti locali di Scriptable: in
  Home iOS a volte non fornisce il GPS ai widget anche con permesso
  corretto, mentre eseguendo lo script dentro Scriptable di solito riesce.
  Se nel widget il GPS fallisce, viene riusata l'ultima posizione nota se
  ha meno di 12 ore, dichiarata come "ultima posizione nota HH:MM"; se è
  più vecchia, assente o fuori dalle province coperte dal JSON leggero
  (TV, VE, PD, VI, BL, PN, UD), ripiega sul comune `HOME` dichiarando il
  motivo. Le coordinate restano sul telefono: servono solo per le distanze
  in locale, nessun invio a server oltre al download prezzi già esistente.
  Con `false` usa sempre il comune `HOME`.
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
- Prezzi comunicati da oltre 30 giorni prima dell'estrazione e prezzi
  fuori intervallo di sanità sono esclusi dalla pipeline.
- **Prezzi anomali esclusi**: alcuni gestori comunicano valori errati
  (es. gasolio self a 1,198 €/l a Castelfranco Veneto, ~45% sotto la
  mediana provinciale). La pipeline esclude i prezzi oltre il 20% sotto
  la mediana provinciale per benzina/gasolio (25% GPL, 30% metano):
  66 prezzi esclusi nell'estrazione del 10/12/2026.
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
   Da lì in poi parte da solo ogni mattina (05:30 UTC, cioè circa 06:30
   con ora solare e 07:30 con ora legale in Italia).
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
   Per condividerlo con ragazza e amici: manda il file, ognuno cambia
   solo comune di riserva e modello (comune nelle province coperte dal
   JSON leggero). Con la localizzazione automatica attiva, il widget si
   adatta a dove si trova il telefono entro le province coperte: la
   posizione è chiesta con accuratezza permissiva (1 km, con un retry a
   3 km) e due tentativi da 10 secondi, perché il GPS preciso in casa o
   in widget spesso non risponde in tempo anche con il permesso concesso
   ("Mentre usi l'app o i widget" + posizione esatta). Puoi scegliere
   widget piccolo, medio o grande: il layout si adatta alla dimensione.
   Esegui lo script una volta dentro Scriptable per salvare l'ultima
   posizione nota sul telefono: il widget in Home la riusa per 12 ore se
   iOS non gli concede il GPS. Quando cambi zona e il widget non aggiorna
   la posizione, rieseguilo in app. Se non c'è una posizione salvata
   recente, il widget ripiega sul comune HOME dichiarando il motivo
   (timeout, permesso negato o errore) senza mostrare coordinate.

## Riusarlo per un altro comune

- Sito: cerca il comune nella barra di ricerca; per cambiare il comune
  di apertura, modifica la riga `comuni.find(c=>c.comune==='Carbonera'…)`
  in `site/index.html`.
- Widget: cambia `HOME` (comune e provincia) e `MODELLO` in testa allo
  script (nome esatto dal database modelli del sito). Se il comune è fuori dalle province del JSON leggero, allarga
  la lista `widget_provinces` in `scripts/build_data.py` e rigenera.

## Sviluppo locale

```bash
python3 scripts/build_data.py            # scarica CSV freschi e rigenera i JSON
python3 scripts/build_data.py --offline  # usa i CSV già in data/
python3 scripts/check_data.py            # controllo di sanità sui JSON
bash scripts/update.sh                   # aggiornamento manuale completo
cd site && python3 -m http.server 8000   # poi http://localhost:8000
```

I CSV grezzi in `data/` sono rigenerabili e ignorati da git (`.gitignore`).

## Licenza

Codice: MIT (vedi `LICENSE`). Dati prezzi: IODL 2.0, fonte MIMIT
Osservaprezzi carburanti, come indicato sopra e nel footer del sito.
