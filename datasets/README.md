# FitGenius — Datasets

This directory documents every external dataset used by FitGenius and explains how to download, verify, and import each one. No raw dataset files are committed to the repository — all archives are downloaded on demand and verified against pinned SHA-256 checksums before import.

---

## Table of Contents

| # | Dataset | Used for | License | Size |
|---|---------|----------|---------|------|
| 1 | [USDA FoodData Central — Foundation Foods](#1-usda-fooddata-central--foundation-foods) | Nutrition tracking, macro/micro logging | CC0 1.0 (public domain) | ~419 eligible foods |
| 2 | [USDA FoodData Central — SR Legacy](#2-usda-fooddata-central--sr-legacy) | Nutrition tracking, macro/micro logging | CC0 1.0 (public domain) | ~7 793 eligible foods |
| 3 | [Indian Nutrient Databank (INDB 2024)](#3-indian-nutrient-databank-indb-2024) | Indian staples & cooked recipes | Academic/research use; commercial requires ICMR–NIN permission | Curated subset |
| 4 | [Open Food Facts — India Market Pack](#4-open-food-facts--india-market-pack) | Packaged brand SKUs & barcode lookup | ODbL (Open Database Licence) | Curated subset |
| 5 | [Exercise Catalog](#5-exercise-catalog) | Workout recommendations, templates | Proprietary (FitGenius-authored) | 44 exercises, 15 templates, 10 achievements |

---

## 1. USDA FoodData Central — Foundation Foods

**Source:** U.S. Department of Agriculture, Agricultural Research Service, Beltsville Human Nutrition Research Center.  
**Release pinned:** Foundation Foods — October 2026 corrected CSV  
**License:** [CC0 1.0 Universal (public domain)](https://fdc.nal.usda.gov/)  
**Official download page:** <https://fdc.nal.usda.gov/download-datasets/>  
**Direct URL (pinned):**
```
https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_foundation_food_csv_2026-10-29.zip
```
**SHA-256:** `c3158a5d1b758f56ef20ec76d93603d2bf872e739d51f5f3079e3ef46181351a`

### What it contains
419 rigorously measured foods covering proteins, carbohydrates, fats, fibre, sugars, sodium, calcium, iron, magnesium, potassium, vitamin C, and vitamin B12 — all expressed per 100 g with household portion conversions.

### How to import

```bash
cd web/backend
# Dry run — validates the archive without touching the database
.venv/bin/python -m scripts.load_foods foundation --dry-run

# Full import into the DATABASE_URL configured in web/.env
.venv/bin/python -m scripts.load_foods foundation
```

The script downloads the archive to `web/backend/data/usda/` (git-ignored), verifies the SHA-256, and imports in a single transaction. Re-runs are idempotent — existing FDC IDs are updated in-place.

---

## 2. USDA FoodData Central — SR Legacy

**Source:** Same as above.  
**Release pinned:** SR Legacy — April 2018 CSV  
**License:** CC0 1.0 Universal (public domain)  
**Direct URL (pinned):**
```
https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip
```
**SHA-256:** `b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0`

### What it contains
7 793 foods from USDA's Standard Reference database — broader coverage of ingredients, raw produce, meats, dairy, and pantry staples.

### How to import

```bash
cd web/backend
.venv/bin/python -m scripts.load_foods legacy --dry-run
.venv/bin/python -m scripts.load_foods legacy
```

---

## 3. Indian Nutrient Databank (INDB 2024)

**Source:** Vijayakumar, Dubasi, Awasthi & Jaacks. INDB 2024, compiled from Longvah, Ananthan, Bhaskarachary & Venkaiah, *Indian Food Composition Tables 2017*, National Institute of Nutrition (NIN), Hyderabad.  
**Repository:** <https://github.com/lindsayjaacks/Indian-Nutrient-Databank-INDB->  
**License:** Academic/research use. **Commercial redistribution of IFCT 2017 content requires prior written permission from ICMR–NIN.** See [IFCT copyright notice](https://nin.res.in/ebooks/IFCT2017_16122024.pdf#page=3).  
**Manifest:** `web/backend/scripts/indb_sources.json`  
**Curated selection:** `web/backend/scripts/indb_curated.json`

### What it contains
Indian staples, regional dishes, and everyday cooked recipes — dals, rice preparations, rotis, curries, street food, and spices — with per-100-g macros and selected micronutrients.

### How to import

```bash
cd web/backend
.venv/bin/python -m scripts.load_indb --dry-run
.venv/bin/python -m scripts.load_indb
```

> **Note:** Only import this dataset for academic or research builds. Confirm licensing compliance before any commercial deployment.

---

## 4. Open Food Facts — India Market Pack

**Source:** Community-contributed [Open Food Facts](https://world.openfoodfacts.org/) records for Indian market packaged brands.  
**License:** [Open Database Licence (ODbL)](https://world.openfoodfacts.org/terms-of-use) — attribution required; derived databases must be shared under ODbL.  
**Manifest:** `web/backend/scripts/off_india_sources.json`  
**Curated catalog:** `web/backend/scripts/off_india_catalog.json`

### What it contains
Packaged Indian market brand SKUs with barcodes, macros, and serving sizes — used by the barcode lookup feature in the nutrition tracker.

### How to import

```bash
cd web/backend
.venv/bin/python -m scripts.load_off_india --dry-run
.venv/bin/python -m scripts.load_off_india
```

**Attribution required** in any public-facing application using this data:
> "This product uses data from Open Food Facts, available at [https://world.openfoodfacts.org/](https://world.openfoodfacts.org/), licensed under ODbL."

---

## 5. Exercise Catalog

**Source:** FitGenius-authored — not from an external dataset.  
**Location:** `web/backend/scripts/seed_data.py`  
**License:** Proprietary — part of this repository.

### What it contains

| Category | Count |
|----------|------:|
| Exercises (strength, cardio, flexibility, HIIT, yoga, rehab) | 44 |
| Workout templates | 15 |
| Achievements | 10 |

5 exercises support real-time pose analysis via MediaPipe: `squat`, `push_up`, `bicep_curl`, `shoulder_press`, `lunge`.

### How to seed

```bash
cd web/backend
# Idempotent — safe to re-run; checks slug uniqueness before inserting
.venv/bin/python scripts/seed_data.py
```

---

## Full initial setup (all datasets)

Run these commands in order after a fresh `alembic upgrade head`:

```bash
cd web/backend

# 1. Seed exercises, templates, achievements
.venv/bin/python scripts/seed_data.py

# 2. USDA food catalog
.venv/bin/python -m scripts.load_foods foundation --dry-run && \
.venv/bin/python -m scripts.load_foods legacy --dry-run && \
.venv/bin/python -m scripts.load_foods foundation && \
.venv/bin/python -m scripts.load_foods legacy

# 3. Indian foods (academic/research builds only — verify licensing first)
.venv/bin/python -m scripts.load_indb --dry-run && \
.venv/bin/python -m scripts.load_indb

# 4. Open Food Facts India pack
.venv/bin/python -m scripts.load_off_india --dry-run && \
.venv/bin/python -m scripts.load_off_india
```

---

## Downloaded file locations (git-ignored)

| Dataset | Local path after download |
|---------|--------------------------|
| USDA Foundation & SR Legacy zip archives | `web/backend/data/usda/` |
| INDB archive | `web/backend/data/indb/` |
| Open Food Facts India | `web/backend/data/off/` |

All paths under `web/backend/data/` are listed in `.gitignore` — raw dataset archives are never committed.

---

## Notes on the ML recommendation model

The TruncatedSVD collaborative-filtering model (`web/backend/models/recommendation_model.pkl`) is trained live from real user–exercise interactions stored in Supabase PostgreSQL. It has no static training dataset file. An admin can retrain it at any time via the admin panel (`POST /api/admin/retrain-model`) once ≥ 20 workout sessions exist.
