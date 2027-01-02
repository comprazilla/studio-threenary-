#!/bin/bash
set -eu
cd "$(dirname "$0")"
export OPENBLAS_NUM_THREADS=1
python3 dados.py
python3 forma.py
python3 build.py
python3 teste.py final
python3 verificar.py
