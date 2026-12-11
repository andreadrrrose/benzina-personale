#!/usr/bin/env python3
"""Controllo di sanità sui JSON generati da build_data.py.

Usato dal workflow GitHub Actions prima del commit: se qualcosa non torna,
esce con errore e i dati precedenti restano pubblicati con la loro data,
invece di pubblicare numeri crollati o rotti.

Uso:
  python3 scripts/check_data.py                 # data estrazione max 5 giorni fa
  python3 scripts/check_data.py --max-age-days 30
"""
import argparse
import json
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE_DATA = ROOT / "site" / "data"

MIN_IMPIANTI_CON_PREZZI = 15000
MIN_COMUNI = 4000
MIN_PROVINCE = 100
MIN_WIDGET_IMPIANTI = 1000


def load(name):
    path = SITE_DATA / name
    with path.open(encoding="utf-8") as f:
        return json.load(f)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--max-age-days", type=int, default=5,
                    help="età massima accettata della data di estrazione")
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

    n = meta.get("impianti_con_prezzi", 0)
    print(f"Impianti con prezzi: {n} | estrazione: {meta.get('data_estrazione')}")
    if n < MIN_IMPIANTI_CON_PREZZI:
        errors.append(f"impianti_con_prezzi={n} sotto soglia {MIN_IMPIANTI_CON_PREZZI}")

    try:
        extraction = date.fromisoformat(meta["data_estrazione"])
        age = (date.today() - extraction).days
        print(f"Età data estrazione: {age} giorni")
        if age < 0 or age > args.max_age_days:
            errors.append(f"data estrazione {extraction} fuori finestra (età {age} giorni)")
    except (KeyError, ValueError) as e:
        errors.append(f"data_estrazione non valida: {e}")

    if len(comuni) < MIN_COMUNI:
        errors.append(f"comuni={len(comuni)} sotto soglia {MIN_COMUNI}")
    if not stats.get("nazionale"):
        errors.append("statistiche nazionali mancanti")
    if len(widget.get("impianti", [])) < MIN_WIDGET_IMPIANTI:
        errors.append(f"widget impianti={len(widget.get('impianti', []))} sotto soglia {MIN_WIDGET_IMPIANTI}")

    province_files = sorted((SITE_DATA / "province").glob("*.json"))
    print(f"File provincia: {len(province_files)} | comuni: {len(comuni)} | widget: {len(widget.get('impianti', []))}")
    if len(province_files) < MIN_PROVINCE:
        errors.append(f"file provincia={len(province_files)} sotto soglia {MIN_PROVINCE}")
    for path in province_files:
        try:
            rows = json.loads(path.read_text(encoding="utf-8"))
            if not isinstance(rows, list) or not rows:
                errors.append(f"{path.name}: lista vuota o non valida")
        except (OSError, json.JSONDecodeError) as e:
            errors.append(f"{path.name}: JSON illeggibile: {e}")

    if errors:
        for err in errors:
            print(f"ERRORE: {err}")
        print("Controllo fallito: nessun commit, restano i dati precedenti.")
        return 1
    print("Controllo di sanità superato.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
