# Food catalog sources and attribution

## Included datasets

U.S. Department of Agriculture, Agricultural Research Service, Beltsville Human Nutrition Research Center. FoodData Central. Accessed December 8, 2026. The dataset is public domain under CC0 1.0 Universal. FitGenius keeps the original FDC ID, dataset release and preparation description for each imported record. [Licensing](https://fdc.nal.usda.gov/) · [Official bulk downloads and field descriptions](https://fdc.nal.usda.gov/download-datasets/)

| Catalog | Pinned release | Eligible foods in the verified archive |
| --- | --- | ---: |
| Foundation Foods | October 2026 corrected CSV | 419 |
| SR Legacy | April 2018 CSV | 7,793 |

The checked-in manifest records the official archive URL and SHA-256 checksum of each downloaded file. These checksums identify the exact bytes tested with FitGenius. Each archive contains the supporting reference CSVs used by this loader. [Release manifest](usda_sources.json) · [Nutrient IDs and units](usda_nutrients.json)

## Import and refresh

From `web/backend`, activate the backend environment and select the intended PostgreSQL database using `DATABASE_URL`. The application normally reads it from `web/.env`. Run the following commands for an initial load.

```sh
python -m alembic upgrade head
python -m scripts.load_foods foundation --dry-run
python -m scripts.load_foods legacy --dry-run
python -m scripts.load_foods foundation
python -m scripts.load_foods legacy
```

The CLI downloads to the ignored `web/backend/data/usda/` directory and verifies the pin before parsing. Dry runs perform the same parsing and validation without opening a database connection. For offline loading, pass `--archive /path/to/pinned-release.zip`. A checksum mismatch exits before import. For a new USDA release, review the official URL, file schema and mapping, compute the new SHA-256, update its manifest entry, and run both the dry run and import. The PostgreSQL role applying revision 011 needs access to the `pg_trgm` extension. The backend and loader use the database owner or a trusted server role with row-level security bypass. The catalog tables and meal logs have row-level security enabled. Catalog access from the app goes through the authenticated FastAPI backend.

Each archive commits in one transaction. Concurrent imports serialize. Matching FDC IDs update their source values and household measures. A re-run keeps their internal IDs, custom foods, recipes and historical logs. An ID absent from a later file keeps its previous release label and values. Catalog searches query the local database. They require no external credentials or per-search network calls to USDA.

## Interpretation and quality checks

- All selected USDA nutrient values describe 100 g of the named food. Energy uses the first available value in this order: reported kcal, Atwater specific kcal, Atwater general kcal, then kJ divided by 4.184. Mass units are normalized using the nutrient definition table. Fiber, total sugars and sodium remain unknown when missing.
- The micronutrient mapping currently includes calcium, iron, magnesium, potassium, vitamin C and vitamin B12. Stored keys include their units. Each value is taken from one FDC record.
- The importer counts excluded sample/other data types, foods with missing core macros, malformed or conflicting nutrient values, impossible per-100-g amounts, and unusable portion weights. An energy difference exceeding both 30 kcal and 20% of reported kcal is flagged and retains the published value. Fiber, alcohol and specific energy factors can explain differences.
- Household portions use the published gram weight divided by the source portion amount. A volume or piece is available only for foods with a documented conversion. Preparation labels use explicit terms in the description and otherwise show “unspecified.” The original food name can give additional context.
- Custom foods and recipes are private. Nutrients scale from the entered label weight or the recipe’s finished yield. An unknown nutrient in any ingredient makes the combined recipe value unknown. Recipe calculations account for weight changes, without estimating micronutrient losses during cooking. Decimal arithmetic preserves source precision and rounds presentation values in the UI. Ratios with repeating decimal expansions have finite computational precision. Label weights, recipe yield and serving counts remain available as their original inputs.
- To check a release, compare ten foods spanning raw, cooked and household measures against their USDA detail pages by FDC ID. Check a fractional portion, log it, then repeat an import and confirm its saved name, weight and totals. Also verify that a second account cannot search for or log a private food from the first.

## Other sources

**Indian Nutrient Databank and ICMR–NIN.** Vijayakumar, Dubasi, Awasthi and Jaacks compiled INDB using multiple sources, including Longvah, Ananthan, Bhaskarachary and Venkaiah, *Indian Food Composition Tables 2017*, National Institute of Nutrition, Hyderabad. The authors direct users to request underlying IFCT tables separately. IFCT 2017 requires prior written permission for electronic reproduction to create a product. Indian recipe and household-unit imports are deferred pending permission covering the files and their intended use. Regional coverage depends on USDA and user-created foods in this release. [INDB repository and provenance](https://github.com/lindsayjaacks/Indian-Nutrient-Databank-INDB-) · [IFCT copyright notice](https://nin.res.in/ebooks/IFCT2017_16122024.pdf#page=3)

**Open Food Facts.** The existing barcode lookup uses community-contributed product data. The database is licensed under ODbL with attribution and share-alike terms. A future packaged-food catalog requires a separate decision on database combination and redistribution. USDA Branded Foods are also outside the two pinned generic releases. [Open Food Facts terms](https://world.openfoodfacts.org/terms-of-use) · [Database reuse guidance](https://support.openfoodfacts.org/help/en-gb/12-api-data-reuse/94-are-there-conditions-to-use-the-api)
