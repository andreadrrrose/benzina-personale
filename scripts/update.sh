#!/usr/bin/env bash
# Aggiornamento manuale locale (l'automatico giornaliero lo fa GitHub
# Actions): scarica i CSV MIMIT freschi, rigenera i JSON e li controlla.
# Poi committa e pusha site/data, oppure lascia fare al workflow.
set -euo pipefail
cd "$(dirname "$0")/.."
python3 scripts/build_data.py
python3 scripts/check_data.py
echo "Fatto. JSON aggiornati in site/data (data prezzi in site/data/meta.json)."
