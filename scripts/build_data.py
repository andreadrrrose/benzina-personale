#!/usr/bin/env python3
"""Benzina personale - pipeline dati MIMIT Osservaprezzi carburanti.

Scarica (o legge in locale) i due CSV giornalieri MIMIT, li unisce su
idImpianto, pulisce i prezzi anomali/vecchi e genera i JSON statici per il
sito prototipo e per il widget Scriptable.

Fonte: https://www.mimit.gov.it/it/open-data/elenco-dataset/carburanti-prezzi-praticati-e-anagrafica-degli-impianti
Licenza: IODL 2.0. Prezzi autodichiarati dai gestori, in vigore alle ore 8
del giorno di estrazione indicato nella prima riga dei CSV.

Uso:
  python3 build_data.py            # scarica i CSV freschi e rigenera tutto
  python3 build_data.py --offline  # usa i CSV gia' in ../data/
"""
import argparse
import csv
import json
import math
import statistics
import sys
import urllib.request
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
SITE_DATA = ROOT / "site" / "data"

URLS = {
    "anagrafica_impianti_attivi.csv": "https://www.mimit.gov.it/images/exportCSV/anagrafica_impianti_attivi.csv",
    "prezzo_alle_8.csv": "https://www.mimit.gov.it/images/exportCSV/prezzo_alle_8.csv",
}

# Carburanti standard tenuti nel prototipo (i "speciali" di bandiera esclusi).
FUELS = {"Benzina": "benzina", "Gasolio": "gasolio", "GPL": "gpl", "Metano": "metano"}
# Intervalli di sanita' prezzo (EUR/litro, metano EUR/kg): fuori = anomalo.
PRICE_RANGE = {"benzina": (1.0, 3.0), "gasolio": (1.0, 3.0), "gpl": (0.3, 1.5), "metano": (0.5, 3.5)}
# Prezzi comunicati da oltre N giorni prima dell'estrazione: esclusi dal sito.
MAX_PRICE_AGE_DAYS = 30
# Filtro anomalie: i prezzi MIMIT sono autodichiarati e alcuni gestori
# comunicano valori errati (es. gasolio self 1,198 EUR/l a Castelfranco
# Veneto l'11/12/2026, ~45% sotto la mediana provinciale). Un prezzo piu'
# basso della mediana provinciale (nazionale se la provincia ha <10 prezzi
# per quel carburante/modalita') oltre la soglia e' escluso: nessuno sconto
# reale su benzina/gasolio supera il 20% sotto mediana, GPL e metano hanno
# dispersione maggiore. Soglie calibrate sulla distribuzione 10/12/2026.
ANOMALY_BELOW_MEDIAN = {"benzina": 0.20, "gasolio": 0.20, "gpl": 0.25, "metano": 0.30}

# Sigla provincia -> regione (per le statistiche regionali).
REGION = {}
for _region, _sigs in {
    "Piemonte": "AL AT BI CN NO TO VB VC", "Valle d'Aosta": "AO",
    "Lombardia": "BG BS CO CR LC LO MB MI MN PV SO VA",
    "Trentino-Alto Adige": "BZ TN", "Veneto": "BL PD RO TV VE VI VR",
    "Friuli-Venezia Giulia": "GO PN TS UD", "Liguria": "GE IM SP SV",
    "Emilia-Romagna": "BO FC FE MO PC PR RA RE RN",
    "Toscana": "AR FI GR LI LU MS PI PO PT SI", "Umbria": "PG TR",
    "Marche": "AN AP FM MC PU", "Lazio": "FR LT RI RM VT",
    "Abruzzo": "AQ CH PE TE", "Molise": "CB IS",
    "Campania": "AV BN CE NA SA", "Puglia": "BA BT BR FG LE TA",
    "Basilicata": "MT PZ", "Calabria": "CS CZ KR RC VV",
    "Sicilia": "AG CL CT EN ME PA RG SR TP",
    "Sardegna": "CA NU OR SS SU",
}.items():
    for _s in _sigs.split():
        REGION[_s] = _region


def download():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    for name, url in URLS.items():
        print(f"Scarico {url}")
        req = urllib.request.Request(url, headers={"User-Agent": "benzina-personale/1.0"})
        with urllib.request.urlopen(req, timeout=120) as r:
            (DATA_DIR / name).write_bytes(r.read())


def read_csv(name):
    path = DATA_DIR / name
    lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    extraction = lines[0].replace("Estrazione del", "").strip()
    reader = csv.DictReader(lines[1:], delimiter="|")
    return extraction, list(reader)


def parse_dt(s):
    try:
        return datetime.strptime(s.strip(), "%d/%m/%Y %H:%M:%S")
    except (ValueError, AttributeError):
        return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--offline", action="store_true", help="non scaricare, usa i CSV in data/")
    args = ap.parse_args()
    if not args.offline:
        download()

    ext_a, stations_raw = read_csv("anagrafica_impianti_attivi.csv")
    ext_p, prices_raw = read_csv("prezzo_alle_8.csv")
    extraction = datetime.strptime(ext_p, "%Y-%m-%d")
    print(f"Estrazione anagrafica: {ext_a} | prezzi: {ext_p}")

    stations = {}
    coords_ok = 0
    repaired = 0
    for r in stations_raw:
        # ~100 righe hanno un "|" extra nell'indirizzo: le colonne slittano.
        # Si riparano spostando indietro comune/provincia/coordinate.
        if r.get(None):
            r = {**r, "Indirizzo": r["Indirizzo"] + "|" + r["Comune"],
                 "Comune": r["Provincia"], "Provincia": r["Latitudine"],
                 "Latitudine": r["Longitudine"], "Longitudine": r[None][0]}
            repaired += 1
        try:
            lat, lon = float(r["Latitudine"]), float(r["Longitudine"])
        except (ValueError, TypeError):
            lat = lon = None
        if lat is not None and not (35.0 <= lat <= 47.5 and 6.0 <= lon <= 19.0):
            lat = lon = None
        if lat is not None:
            coords_ok += 1
        stations[r["idImpianto"]] = {
            "id": int(r["idImpianto"]),
            "bandiera": (r["Bandiera"] or "").strip(),
            "nome": (r["Nome Impianto"] or "").strip(),
            "indirizzo": (r["Indirizzo"] or "").strip(),
            "comune": (r["Comune"] or "").strip().title(),
            "provincia": (r["Provincia"] or "").strip(),
            "tipo": (r["Tipo Impianto"] or "").strip(),
            "lat": lat, "lon": lon,
            "prezzi": {},
        }

    stats = Counter()
    fuel_counter = Counter()
    for r in prices_raw:
        fuel_counter[r["descCarburante"]] += 1
        fuel = FUELS.get(r["descCarburante"])
        if not fuel:
            stats["esclusi_carburante_speciale"] += 1
            continue
        st = stations.get(r["idImpianto"])
        if st is None:
            stats["esclusi_senza_anagrafica"] += 1
            continue
        try:
            price = float(r["prezzo"])
        except ValueError:
            stats["esclusi_prezzo_illeggibile"] += 1
            continue
        lo, hi = PRICE_RANGE[fuel]
        if not (lo <= price <= hi):
            stats["esclusi_prezzo_anomalo"] += 1
            continue
        dt = parse_dt(r["dtComu"])
        if dt is None or (extraction - dt).days > MAX_PRICE_AGE_DAYS:
            stats["esclusi_prezzo_vecchio"] += 1
            continue
        mode = "self" if r["isSelf"].strip() == "1" else "servito"
        key = f"{fuel}_{mode}"
        # In caso di duplicati tiene la comunicazione piu' recente.
        prev = st["prezzi"].get(key)
        if prev is None or dt.isoformat() > prev["dt"]:
            st["prezzi"][key] = {"prezzo": round(price, 3), "dt": dt.strftime("%Y-%m-%d")}
        stats["prezzi_tenuti"] += 1

    active = [s for s in stations.values() if s["prezzi"]]

    # --- filtro prezzi anomali vs mediana provinciale/nazionale ---
    prov_vals, nat_vals = defaultdict(list), defaultdict(list)
    for s in active:
        for k, v in s["prezzi"].items():
            prov_vals[(s["provincia"], k)].append(v["prezzo"])
            nat_vals[k].append(v["prezzo"])
    prov_med = {k: statistics.median(v) for k, v in prov_vals.items() if len(v) >= 10}
    nat_med = {k: statistics.median(v) for k, v in nat_vals.items()}
    anomaly_examples = []
    for s in active:
        for k in list(s["prezzi"]):
            fuel = k.rsplit("_", 1)[0]
            med = prov_med.get((s["provincia"], k), nat_med[k])
            price = s["prezzi"][k]["prezzo"]
            if price < med * (1 - ANOMALY_BELOW_MEDIAN[fuel]):
                stats["esclusi_prezzo_anomalo_mediana"] += 1
                stats[f"anomali_{k}"] += 1
                if len(anomaly_examples) < 10:
                    anomaly_examples.append(
                        f"{s['bandiera']} {s['comune']} ({s['provincia']}) {k} {price} vs mediana {med:.3f}")
                del s["prezzi"][k]
    active = [s for s in active if s["prezzi"]]
    print(f"Prezzi anomali esclusi (sotto mediana): {stats['esclusi_prezzo_anomalo_mediana']}")
    for ex in anomaly_examples:
        print("  anomalo:", ex)
    print(f"Impianti anagrafica: {len(stations)} (coordinate valide: {coords_ok})")
    print(f"Prezzi grezzi: {len(prices_raw)} | tenuti: {stats['prezzi_tenuti']} | impianti con prezzi: {len(active)}")
    print("Esclusioni:", dict(stats))
    print("Carburanti nei CSV:", dict(fuel_counter.most_common()))

    # --- aggregazioni per statistiche ---
    def agg(values):
        return {"n": len(values), "media": round(statistics.mean(values), 3),
                "min": min(values), "max": max(values)} if values else None

    def collect(key_fn):
        buckets = defaultdict(list)
        for s in active:
            for k, v in s["prezzi"].items():
                buckets[(key_fn(s), k)].append(v["prezzo"])
        out = defaultdict(dict)
        for (group, k), vals in buckets.items():
            out[group][k] = agg(vals)
        return dict(out)

    stats_out = {
        "nazionale": collect(lambda s: "IT")["IT"],
        "regioni": collect(lambda s: REGION.get(s["provincia"], "Altro")),
        "province": collect(lambda s: s["provincia"]),
    }

    # --- comuni con centroide ---
    comuni = {}
    for s in active:
        c = comuni.setdefault((s["comune"], s["provincia"]),
                              {"comune": s["comune"], "provincia": s["provincia"],
                               "regione": REGION.get(s["provincia"], ""), "n": 0, "_lat": [], "_lon": []})
        c["n"] += 1
        if s["lat"] is not None:
            c["_lat"].append(s["lat"]); c["_lon"].append(s["lon"])
    comuni_out = []
    for c in comuni.values():
        lat = round(statistics.mean(c["_lat"]), 5) if c["_lat"] else None
        lon = round(statistics.mean(c["_lon"]), 5) if c["_lon"] else None
        comuni_out.append({"comune": c["comune"], "provincia": c["provincia"],
                           "regione": c["regione"], "impianti": c["n"], "lat": lat, "lon": lon})
    comuni_out.sort(key=lambda c: (c["comune"], c["provincia"]))

    # --- output ---
    SITE_DATA.mkdir(parents=True, exist_ok=True)
    (SITE_DATA / "province").mkdir(exist_ok=True)
    meta = {
        "nome_progetto": "Benzina personale (uso personale)",
        "uso": "personale, non servizio pubblico/commerciale",
        "data_estrazione": ext_p,
        "prezzi_in_vigore": f"ore 8:00 del {ext_p}",
        "fonte": "MIMIT - Osservaprezzi carburanti (open data)",
        "licenza": "IODL 2.0",
        "url_dataset": "https://www.mimit.gov.it/it/open-data/elenco-dataset/carburanti-prezzi-praticati-e-anagrafica-degli-impianti",
        "impianti_anagrafica": len(stations),
        "impianti_con_coordinate": coords_ok,
        "righe_anagrafica_riparate": repaired,
        "impianti_con_prezzi": len(active),
        "prezzi_grezzi": len(prices_raw),
        "prezzi_tenuti": stats["prezzi_tenuti"],
        "esclusioni": dict(stats),
        "criteri_pulizia": {
            "carburanti": "solo Benzina, Gasolio, GPL, Metano standard; speciali esclusi",
            "intervalli_prezzo": PRICE_RANGE,
            "eta_massima_prezzo_giorni": MAX_PRICE_AGE_DAYS,
            "anomalie_sotto_mediana": {k: f"esclusi se oltre {int(v*100)}% sotto la mediana provinciale"
                                       for k, v in ANOMALY_BELOW_MEDIAN.items()},
            "prezzi_anomali_esclusi": stats["esclusi_prezzo_anomalo_mediana"],
        },
    }
    (SITE_DATA / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    (SITE_DATA / "comuni.json").write_text(json.dumps(comuni_out, ensure_ascii=False), encoding="utf-8")
    (SITE_DATA / "stats.json").write_text(json.dumps(stats_out, ensure_ascii=False), encoding="utf-8")

    by_prov = defaultdict(list)
    for s in active:
        by_prov[s["provincia"]].append(s)
    for prov, lst in by_prov.items():
        lst.sort(key=lambda s: (s["comune"], s["bandiera"]))
        (SITE_DATA / "province" / f"{prov}.json").write_text(
            json.dumps(lst, ensure_ascii=False), encoding="utf-8")

    # JSON compatto per il widget: solo campi essenziali, prezzi self+servito.
    widget = [{"id": s["id"], "b": s["bandiera"], "c": s["comune"], "p": s["provincia"],
               "a": s["indirizzo"], "lat": s["lat"], "lon": s["lon"],
               "pr": {k: v["prezzo"] for k, v in s["prezzi"].items()}} for s in active]
    # Niente JSON nazionale per il widget: ~5 MB, troppo pesante da
    # scaricare a ogni refresh e da committare ogni giorno nel repo.

    # JSON leggero per il widget personale: solo province di casa e vicine
    # (Treviso + Veneto orientale/Friuli), centroidi comuni e medie
    # provinciali per il calcolo del risparmio. Il nazionale da ~5 MB e'
    # troppo pesante da scaricare a ogni refresh del widget.
    widget_provinces = ["TV", "VE", "PD", "VI", "BL", "PN", "UD"]
    light = [w for w in widget if w["p"] in widget_provinces]
    light_comuni = [c for c in comuni_out if c["provincia"] in widget_provinces]
    light_stats = {p: stats_out["province"].get(p, {}) for p in widget_provinces}
    (SITE_DATA / "widget.json").write_text(json.dumps({
        "data_estrazione": ext_p,
        "fonte": "MIMIT - Osservaprezzi carburanti (open data, IODL 2.0)",
        "province": widget_provinces,
        "comuni": light_comuni,
        "medie_provinciali": light_stats,
        "impianti": light,
    }, ensure_ascii=False), encoding="utf-8")
    print(f"Widget leggero: {len(light)} impianti, {len(light_comuni)} comuni, province {widget_provinces}")

    print(f"Comuni: {len(comuni_out)} | Province: {len(by_prov)} | JSON scritti in {SITE_DATA}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
