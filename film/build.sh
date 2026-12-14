#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python prepare.py
swiftc -O film.swift -o render
python score.py
python encode.py video
python encode.py finish
