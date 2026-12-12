#!/usr/bin/env python3
"""Controllo di sanità sui JSON generati da build_data.py.

Usato dal workflow GitHub Actions prima del commit: se qualcosa non torna,
esce con errore (job rosso, allarme visibile) e i dati precedenti restano
pubblicati con la loro data, invece di pubblicare numeri crollati, vecchi
o rotti spacciandoli per nuovi.

Controlli:
- età estrazione: default max 1 giorno (oggi o ieri). Per test offline su
  snapshot vecchi passare --max-age-days N esplicito.
- sigle provincia valide ovunque (file provincia, impianti, comuni,
  statistiche, widget): niente file/comuni fantasma (ANZIO, ROMA, ...).
- coerenza meta <-> file: impianti, prezzi, province, comuni, widget e
  contabilità prezzi (grezzi = tenuti + esclusioni/duplicati).
- età di ogni singolo prezzo rispetto all'estrazione: max
  MAX_PRICE_AGE_DAYS (10) giorni, niente date future.
- statistiche oneste: se presenti, mediana dentro [min, max], media dentro
  [min, max], n >= 1, esclusi_alti >= 0 e coerente col meta; campi assenti
  (dati vecchi) accettati, e' un controllo retrocompatibile.
- widget.json: se presente, `dt` completo per ogni prezzo in `pr`, date
  valide con età 0..MAX_PRICE_AGE_DAYS; medie provinciali con mediana
  validate come le stats. `dt`/mediana assenti (dati vecchi) accettati.

Uso:
  python3 scripts/check_data.py                  # estrazione di oggi/ieri
  python3 scripts/check_data.py --max-age-days 2 # test offline snapshot vecchio
"""
import argparse
import json
import sys
from datetime import date
from pathlib import Path

# Whitelist province ed età massima prezzi: stessa fonte di build_data.py,
# così pipeline e controllo non possono divergere.
sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_data import MAX_PRICE_AGE_DAYS, REGION, VALID_PROVINCES  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
SITE_DATA = ROOT / "site" / "data"

MIN_IMPIANTI_CON_PREZZI = 15000
MIN_COMUNI = 4000
MIN_PROVINCE = 100
MIN_WIDGET_IMPIANTI = 1000
VALID_REGIONS = frozenset(REGION.values())


def load(name):
    with (SITE_DATA / name).open(encoding="utf-8") as f:
        return json.load(f)


def check_stat_entry(where, entry, errors):
    """Valida una voce stats {n, media, mediana?, min, max, esclusi_alti?}.

    Retrocompatibile: mediana/esclusi_alti assenti (dati generati prima
    del 12/12/2026) non sono un errore; se presenti devono essere coerenti.
    Ritorna gli esclusi_alti dichiarati (0 se assenti).
    """
    if not isinstance(entry, dict):
        errors.append(f"{where}: voce statistica non valida {entry!r}")
        return 0
    n, media = entry.get("n"), entry.get("media")
    lo, hi = entry.get("min"), entry.get("max")
    if not isinstance(n, int) or n < 1:
        errors.append(f"{where}: n non valido {n!r}")
    if not all(isinstance(v, (int, float)) and v > 0 for v in (media, lo, hi)):
        errors.append(f"{where}: media/min/max non validi media={media!r} min={lo!r} max={hi!r}")
        return 0
    if lo > hi:
        errors.append(f"{where}: min {lo} > max {hi}")
    # media arrotondata a 3 decimali: tolleranza di arrotondamento.
    if not (lo - 0.001 <= media <= hi + 0.001):
        errors.append(f"{where}: media {media} fuori da [min {lo}, max {hi}]")
    mediana = entry.get("mediana")
    if mediana is not None:
        if not isinstance(mediana, (int, float)) or mediana <= 0:
            errors.append(f"{where}: mediana non valida {mediana!r}")
        elif not (lo - 0.001 <= mediana <= hi + 0.001):
            errors.append(f"{where}: mediana {mediana} fuori da [min {lo}, max {hi}]")
    esclusi = entry.get("esclusi_alti", 0)
    if not isinstance(esclusi, int) or esclusi < 0:
        errors.append(f"{where}: esclusi_alti non valido {esclusi!r}")
        return 0
    return esclusi


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--max-age-days", type=int, default=1,
                    help="età massima accettata della data di estrazione "
                         "(default 1: oggi o ieri; alzare solo per test offline)")
    args = ap.parse_args()
    errors = []

    try:
        meta = load("meta.json")
        comuni = load("comuni.json")
        stats = load("stats.json")
        widget = load("widget.json")
    except (OSError, json.JSONDecodeError) as e:
        print(f"ERRORE: JSON principali illeggibili: {e}")
        return 1

    # --- età estrazione ---
    extraction = None
    try:
        extraction = date.fromisoformat(meta["data_estrazione"])
        age = (date.today() - extraction).days
        print(f"Estrazione: {extraction} (età {age} giorni, max accettata {args.max_age_days})")
        if age < 0 or age > args.max_age_days:
            errors.append(
                f"data estrazione {extraction} non è di oggi/ieri "
                f"(età {age} giorni, max {args.max_age_days}): dati vecchi, nessun commit")
    except (KeyError, ValueError, TypeError) as e:
        errors.append(f"data_estrazione non valida: {e}")

    n_meta = meta.get("impianti_con_prezzi", 0)
    print(f"Impianti con prezzi (meta): {n_meta}")
    if not isinstance(n_meta, int) or n_meta < MIN_IMPIANTI_CON_PREZZI:
        errors.append(f"impianti_con_prezzi={n_meta} sotto soglia {MIN_IMPIANTI_CON_PREZZI}")

    # --- contabilità prezzi nel meta ---
    grezzi, tenuti = meta.get("prezzi_grezzi"), meta.get("prezzi_tenuti")
    esclusioni = meta.get("esclusioni") or {}
    if not all(isinstance(v, int) for v in [grezzi, tenuti, *esclusioni.values()]):
        errors.append("meta: prezzi_grezzi/prezzi_tenuti/esclusioni mancanti o non interi")
    elif tenuti + sum(esclusioni.values()) != grezzi:
        errors.append(
            f"meta: contabilità prezzi incoerente: tenuti {tenuti} + "
            f"esclusioni/duplicati {sum(esclusioni.values())} != grezzi {grezzi}")

    # --- file provincia: sigle valide, nessun fantasma, coerenza meta ---
    province_dir = SITE_DATA / "province"
    province_files = sorted(province_dir.glob("*.json")) if province_dir.is_dir() else []
    ghost = [p.name for p in province_files if p.stem not in VALID_PROVINCES]
    if ghost:
        errors.append(f"file provincia fantasma/non validi: {ghost}")
    if len(province_files) < MIN_PROVINCE:
        errors.append(f"file provincia={len(province_files)} sotto soglia {MIN_PROVINCE}")
    if meta.get("province_con_prezzi") != len(province_files):
        errors.append(
            f"meta province_con_prezzi={meta.get('province_con_prezzi')} != "
            f"file provincia presenti {len(province_files)} (file stale o meta vecchio)")

    impianti_file = prezzi_file = senza_coordinate = 0
    seen_ids = set()
    for path in province_files:
        try:
            rows = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as e:
            errors.append(f"{path.name}: JSON illeggibile: {e}")
            continue
        if not isinstance(rows, list) or not rows:
            errors.append(f"{path.name}: lista vuota o non valida")
            continue
        for s in rows:
            impianti_file += 1
            if s.get("provincia") != path.stem or s.get("provincia") not in VALID_PROVINCES:
                errors.append(f"{path.name}: impianto {s.get('id')} provincia "
                              f"{s.get('provincia')!r} non valida o diversa dal file")
            if s.get("id") in seen_ids:
                errors.append(f"{path.name}: id impianto duplicato {s.get('id')}")
            seen_ids.add(s.get("id"))
            if s.get("lat") is None or s.get("lon") is None:
                senza_coordinate += 1
            prezzi = s.get("prezzi") or {}
            if not prezzi:
                errors.append(f"{path.name}: impianto {s.get('id')} senza prezzi")
            for key, v in prezzi.items():
                prezzi_file += 1
                if not isinstance(v.get("prezzo"), (int, float)) or v["prezzo"] <= 0:
                    errors.append(f"{path.name}: impianto {s.get('id')} {key} prezzo non valido {v.get('prezzo')!r}")
                if extraction is not None:
                    try:
                        price_age = (extraction - date.fromisoformat(v["dt"])).days
                    except (KeyError, ValueError, TypeError):
                        errors.append(f"{path.name}: impianto {s.get('id')} {key} data prezzo non valida {v.get('dt')!r}")
                        continue
                    if price_age < 0 or price_age > MAX_PRICE_AGE_DAYS:
                        errors.append(
                            f"{path.name}: impianto {s.get('id')} {key} prezzo del {v['dt']} "
                            f"età {price_age} giorni (max {MAX_PRICE_AGE_DAYS})")
    print(f"File provincia: {len(province_files)} | impianti nei file: {impianti_file} | "
          f"prezzi nei file: {prezzi_file} | senza coordinate: {senza_coordinate}")
    if impianti_file != n_meta:
        errors.append(f"impianti nei file provincia {impianti_file} != meta impianti_con_prezzi {n_meta}")
    if prezzi_file != tenuti:
        errors.append(f"prezzi nei file provincia {prezzi_file} != meta prezzi_tenuti {tenuti}")

    # --- comuni ---
    if len(comuni) < MIN_COMUNI:
        errors.append(f"comuni={len(comuni)} sotto soglia {MIN_COMUNI}")
    if meta.get("comuni_con_impianti") != len(comuni):
        errors.append(f"meta comuni_con_impianti={meta.get('comuni_con_impianti')} != comuni.json {len(comuni)}")
    bad_comuni = [c for c in comuni if c.get("provincia") not in VALID_PROVINCES]
    if bad_comuni:
        errors.append(f"comuni con provincia non valida: "
                      f"{[(c.get('comune'), c.get('provincia')) for c in bad_comuni[:10]]}")
    pairs = [(c.get("comune"), c.get("provincia")) for c in comuni]
    if len(set(pairs)) != len(pairs):
        errors.append("comuni.json: coppie (comune, provincia) duplicate")
    comuni_impianti = sum(c.get("impianti", 0) for c in comuni)
    if comuni_impianti != n_meta:
        errors.append(f"somma impianti per comune {comuni_impianti} != meta impianti_con_prezzi {n_meta}")

    # --- statistiche ---
    if not stats.get("nazionale"):
        errors.append("statistiche nazionali mancanti")
    bad_stats_prov = [p for p in (stats.get("province") or {}) if p not in VALID_PROVINCES]
    if bad_stats_prov:
        errors.append(f"stats.json: province non valide {bad_stats_prov}")
    if set((stats.get("province") or {})) != {p.stem for p in province_files}:
        errors.append("stats.json: province statistiche diverse dai file provincia")
    bad_regions = [r for r in (stats.get("regioni") or {}) if r not in VALID_REGIONS]
    if bad_regions:
        errors.append(f"stats.json: regioni non valide {bad_regions}")
    # Voci stats per livello + coerenza esclusi_alti col meta (se dichiarato).
    esclusi_per_livello = {"nazionale": 0, "regioni": 0, "province": 0}
    for key, entry in (stats.get("nazionale") or {}).items():
        esclusi_per_livello["nazionale"] += check_stat_entry(
            f"stats nazionale {key}", entry, errors)
    for level in ("regioni", "province"):
        for group, fuels in (stats.get(level) or {}).items():
            for key, entry in (fuels or {}).items():
                esclusi_per_livello[level] += check_stat_entry(
                    f"stats {level} {group} {key}", entry, errors)
    meta_esclusi = (meta.get("stats_esclusi_alti") or {}).get("per_livello")
    if meta_esclusi is not None and dict(meta_esclusi) != esclusi_per_livello:
        errors.append(f"meta stats_esclusi_alti.per_livello {meta_esclusi} != "
                      f"somma esclusi_alti in stats.json {esclusi_per_livello}")
    print(f"Stats esclusi alti (solo statistiche): {esclusi_per_livello}")

    # --- widget ---
    widget_province = widget.get("province") or []
    bad_widget_prov = [p for p in widget_province if p not in VALID_PROVINCES]
    if bad_widget_prov:
        errors.append(f"widget.json: province dichiarate non valide {bad_widget_prov}")
    if widget.get("data_estrazione") != meta.get("data_estrazione"):
        errors.append(f"widget.json data_estrazione {widget.get('data_estrazione')} != meta {meta.get('data_estrazione')}")
    widget_impianti = widget.get("impianti") or []
    if len(widget_impianti) < MIN_WIDGET_IMPIANTI:
        errors.append(f"widget impianti={len(widget_impianti)} sotto soglia {MIN_WIDGET_IMPIANTI}")
    if meta.get("widget_impianti") != len(widget_impianti):
        errors.append(f"meta widget_impianti={meta.get('widget_impianti')} != widget.json {len(widget_impianti)}")
    if meta.get("widget_comuni") != len(widget.get("comuni") or []):
        errors.append(f"meta widget_comuni={meta.get('widget_comuni')} != widget.json {len(widget.get('comuni') or [])}")
    bad_widget = [w for w in widget_impianti
                  if w.get("p") not in VALID_PROVINCES or w.get("p") not in widget_province]
    if bad_widget:
        errors.append(f"widget.json: {len(bad_widget)} impianti con provincia non valida/fuori copertura, "
                      f"es. {[(w.get('c'), w.get('p')) for w in bad_widget[:5]]}")
    bad_widget_comuni = [c for c in (widget.get("comuni") or [])
                         if c.get("provincia") not in VALID_PROVINCES
                         or c.get("provincia") not in widget_province]
    if bad_widget_comuni:
        errors.append(f"widget.json: comuni con provincia non valida/fuori copertura: "
                      f"{[(c.get('comune'), c.get('provincia')) for c in bad_widget_comuni[:5]]}")
    # widget.json: dt comunicazione per prezzo (se presente: completo e
    # con eta' valida) e medie provinciali con mediana (validate come stats).
    widget_con_dt = 0
    for w in widget_impianti:
        pr, dt = w.get("pr") or {}, w.get("dt")
        if dt is None:
            continue  # dati vecchi senza dt: retrocompatibile
        widget_con_dt += 1
        if set(dt) != set(pr):
            errors.append(f"widget.json: impianto {w.get('id')} chiavi dt {sorted(dt)} "
                          f"diverse da pr {sorted(pr)}")
            continue
        for key, value in dt.items():
            if extraction is None:
                break
            try:
                price_age = (extraction - date.fromisoformat(value)).days
            except (ValueError, TypeError):
                errors.append(f"widget.json: impianto {w.get('id')} {key} dt non valida {value!r}")
                continue
            if price_age < 0 or price_age > MAX_PRICE_AGE_DAYS:
                errors.append(f"widget.json: impianto {w.get('id')} {key} dt {value} "
                              f"età {price_age} giorni (max {MAX_PRICE_AGE_DAYS})")
    if widget_impianti and 0 < widget_con_dt < len(widget_impianti):
        errors.append(f"widget.json: dt presente solo su {widget_con_dt}/"
                      f"{len(widget_impianti)} impianti (generazione parziale?)")
    for prov, fuels in (widget.get("medie_provinciali") or {}).items():
        if prov not in VALID_PROVINCES:
            errors.append(f"widget.json: medie_provinciali provincia non valida {prov}")
        for key, entry in (fuels or {}).items():
            check_stat_entry(f"widget medie {prov} {key}", entry, errors)
    print(f"Comuni: {len(comuni)} | widget: {len(widget_impianti)} impianti, "
          f"{len(widget.get('comuni') or [])} comuni, province {widget_province}, "
          f"impianti con dt prezzi: {widget_con_dt}")

    if errors:
        for err in errors[:50]:
            print(f"ERRORE: {err}")
        if len(errors) > 50:
            print(f"ERRORE: ... e altri {len(errors) - 50} problemi")
        print("Controllo fallito: nessun commit, restano i dati precedenti con la loro data.")
        return 1
    print("Controllo di sanità superato.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
