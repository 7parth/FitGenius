import { Link } from 'react-router-dom'

export default function FoodSourcesPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-5 pb-8">
      <Link className="text-sm text-sky-300" to="/nutrition">
        ← Nutrition
      </Link>
      <h1 className="font-display text-3xl font-bold">Food data sources</h1>
      <article className="glass-card space-y-5 rounded-3xl p-6 text-sm leading-relaxed text-slate-300">
        <section>
          <h2 className="text-lg font-semibold text-white">USDA FoodData Central</h2>
          <p>
            Generic food entries come from Foundation Foods and SR Legacy, published by the U.S.
            Department of Agriculture, Agricultural Research Service. Each entry uses a single FDC record
            and its documented portion weights.
          </p>
          <a className="text-sky-300" href="https://fdc.nal.usda.gov/">
            FoodData Central · CC0 1.0
          </a>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-white">Private foods and recipes</h2>
          <p>
            Custom entries use your label values or ingredient weights. The finished weight sets a
            recipe’s nutrient concentration. Cooking losses and regional variations can affect the
            result.
          </p>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-white">Open Food Facts (Indian Market Brands)</h2>
          <p>
            Packaged Indian market products and barcode lookups use verified product entries from
            Open Food Facts contributors. Check the wrapper for batch or flavor changes.
          </p>
          <a className="text-sky-300" href="https://world.openfoodfacts.org/terms-of-use">
            Open Food Facts contributors · Open Database License (ODbL)
          </a>
        </section>
        <section>
          <h2 className="text-lg font-semibold text-white">Indian Nutrient Databank (INDB)</h2>
          <p>
            Everyday Indian staples and cooked recipes come from Anuvaad’s compiled Indian Nutrient
            Databank (INDB 2024), incorporating ICMR–NIN Indian Food Composition Tables 2017 and
            standard household Indian portions for academic food tracking.
          </p>
          <a
            className="text-sky-300"
            href="https://github.com/lindsayjaacks/Indian-Nutrient-Databank-INDB-"
          >
            Indian Nutrient Databank (INDB) · Anuvaad / ICMR–NIN IFCT
          </a>
        </section>
        <p className="border-t border-white/10 pt-4">
          Nutrient estimates support personal food tracking. Use the preparation state and portion that
          match what you ate.
        </p>
      </article>
    </main>
  )
}
