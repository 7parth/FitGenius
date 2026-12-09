import { useState } from 'react'
import type { Answer } from './chapters'

export function Measurements({
  values,
  change,
}: {
  values: Answer
  change: (a: Answer) => void
}) {
  const [imperial, setImperial] = useState(false)
  const fields = [
    { key: 'age', label: 'Age (years)', factor: 1, min: 13, max: 120 },
    {
      key: 'height_cm',
      label: imperial ? 'Height (in)' : 'Height (cm)',
      factor: imperial ? 2.54 : 1,
      min: 50,
      max: 300,
    },
    {
      key: 'weight_kg',
      label: imperial ? 'Weight (lb)' : 'Weight (kg)',
      factor: imperial ? 0.45359237 : 1,
      min: 20,
      max: 500,
    },
  ]
  return (
    <>
      <div
        className="journey-options"
        role="group"
        aria-label="Measurement units"
      >
        <button
          type="button"
          aria-pressed={!imperial}
          onClick={() => setImperial(false)}
        >
          Metric
        </button>
        <button
          type="button"
          aria-pressed={imperial}
          onClick={() => setImperial(true)}
        >
          Imperial
        </button>
      </div>
      <div className="journey-numbers">
        {fields.map(({ key, label, factor, min, max }) => (
          <label key={label}>
            {label}
            <input
              type="number"
              required
              step={key === 'age' ? 1 : 'any'}
              min={min / factor}
              max={max / factor}
              defaultValue={
                values[key]
                  ? Number((Number(values[key]) / factor).toFixed(2))
                  : ''
              }
              onChange={(event) =>
                change({
                  ...values,
                  [key]:
                    event.target.value === ''
                      ? null
                      : Number(
                          (Number(event.target.value) * factor).toFixed(4),
                        ),
                })
              }
            />
          </label>
        ))}
      </div>
    </>
  )
}
