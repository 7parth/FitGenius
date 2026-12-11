import type { CSSProperties } from 'react'
import { Measurements } from './Measurements'
import {
  chapters,
  initial,
  missions,
  pretty,
  type Answer,
  type Journey,
} from './chapters'

interface Props {
  chapter: string
  answers: Answer
  change: (next: Answer) => void
  journey: Journey
  edit: (i: number) => void
}

export function ChapterFields({
  chapter,
  answers: a,
  change,
  journey,
  edit,
}: Props) {
  const set = (key: string, value: Answer[string]) =>
    change({ ...a, [key]: value })
  const number = (
    key: string,
    label: string,
    min: number,
    max: number,
    required = true,
    step = '1',
  ) => (
    <label>
      {label}
      <input
        type="number"
        required={required}
        step={step}
        min={min}
        max={max}
        value={String(a[key] ?? '')}
        onChange={(e) =>
          set(key, e.target.value === '' ? null : Number(e.target.value))
        }
      />
    </label>
  )
  const text = (key: string, label: string) => (
    <label>
      {label}
      <input
        value={String(a[key] ?? '')}
        maxLength={240}
        onChange={(e) => set(key, e.target.value)}
      />
    </label>
  )
  const select = (key: string, label: string, options: string[]) => (
    <label>
      {label}
      <select
        value={String(a[key] ?? '')}
        onChange={(e) => set(key, e.target.value || null)}
      >
        {options.map((v) => (
          <option key={v} value={v}>
            {pretty(v) || 'None'}
          </option>
        ))}
      </select>
    </label>
  )
  const choices = (
    key: string,
    label: string,
    options: string[],
    multi = false,
  ) => (
    <fieldset>
      <legend>{label}</legend>
      <div className="journey-options">
        {options.map((v, index) => {
          const selected = multi
            ? ((a[key] as string[]) ?? []).includes(v)
            : a[key] === v
          const toggle = () => {
            if (key === 'goal' && a.secondary === v)
              return change({ ...a, goal: v, secondary: null })
            if (!multi) return set(key, v)
            const old = (a[key] as string[]) ?? []
            set(
              key,
              selected ? old.filter((entry) => entry !== v) : [...old, v],
            )
          }
          const imageGroups: Record<string, [string, number]> = {
            goal: ['missions/goal', 6],
            location: ['environment/place', 2],
            diet: ['nutrition/diet', 3],
            equipment: ['environment/equipment', 10],
            fitness_level: ['training/level', 3],
          }
          const group = imageGroups[key]
          const art = group && index < group[1] ? group[0] + '-' + index : ''
          return (
            <button
              type="button"
              key={v}
              aria-pressed={selected}
              className={art ? 'journey-choice-art' : ''}
              style={{ '--i': index } as CSSProperties}
              onClick={toggle}
            >
              {art && (
                <img
                  src={'/assets/onboarding/' + art + '.webp'}
                  alt=""
                  loading="lazy"
                />
              )}
              <span>{pretty(v)}</span>
            </button>
          )
        })}
      </div>
    </fieldset>
  )
  if (chapter === 'discover')
    return (
      <>
        <Measurements values={a} change={change} />
        <details>
          <summary>Optional measurements</summary>
          {text('gender', 'Gender (optional)')}
          {number('body_fat', 'Estimated body fat (%)', 0, 100, false, 'any')}
        </details>
      </>
    )
  if (chapter === 'mission')
    return (
      <>
        {choices(
          'goal',
          'Primary goal',
          missions.map(([key]) => key),
        )}
        {select('secondary', 'Secondary goal (optional)', [
          '',
          ...missions.map(([key]) => key).filter((key) => key !== a.goal),
        ])}
      </>
    )
  if (chapter === 'training')
    return (
      <>
        {choices('fitness_level', 'Experience', [
          'beginner',
          'intermediate',
          'advanced',
        ])}
        {choices(
          'days',
          'Training days',
          ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
          true,
        )}
        <div className="journey-pair">
          {number('minutes', 'Minutes per session', 10, 180)}
          {select('split', 'Training split', [
            'Flexible',
            'Full body',
            'Upper / lower',
            'Push / pull / legs',
          ])}
        </div>
      </>
    )
  if (chapter === 'environment')
    return (
      <>
        {choices('location', 'Location', [
          'gym',
          'home',
          'both',
          'outdoor',
          'any',
        ])}
        {choices(
          'equipment',
          'Available equipment',
          [
            'dumbbells',
            'barbell',
            'cable_machine',
            'pull_up_bar',
            'resistance_bands',
            'bench',
            'kettlebell',
            'yoga_mat',
            'plyo_box',
            'jump_rope',
          ],
          true,
        )}
        <details>
          <summary>Exercise and accessibility preferences</summary>
          {choices(
            'exercise_types',
            'Preferred exercise types',
            ['strength', 'cardio', 'hiit', 'yoga', 'flexibility', 'balance'],
            true,
          )}
          {text('limitations', 'Exercise limitations (optional)')}
          {[
            'has_visual_impairment',
            'has_hearing_impairment',
            'has_mobility_limitation',
            'reduced_motion',
            'high_contrast_mode',
          ].map((key) => (
            <label className="journey-check" key={key}>
              <input
                type="checkbox"
                checked={Boolean(a[key])}
                onChange={(e) => set(key, e.target.checked)}
              />
              {pretty(key.replace('has_', ''))}
            </label>
          ))}
          {select('font_size_preference', 'Text size', [
            'sm',
            'md',
            'lg',
            'xl',
          ])}
        </details>
      </>
    )
  if (chapter === 'fuel')
    return (
      <>
        {choices('diet', 'Food preference', [
          'vegetarian',
          'non_vegetarian',
          'vegan',
          'anything',
          'other',
        ])}
        {select('objective', 'Nutrition objective', [
          'maintenance',
          'performance',
          'fat_loss',
          'lean_bulk',
          'recomp',
        ])}
        <details>
          <summary>Food restrictions and meal frequency</summary>
          {text('allergies', 'Allergies (optional)')}
          {text('restrictions', 'Food restrictions (optional)')}
          {number('meals', 'Meals per day (optional)', 1, 12, false)}
        </details>
      </>
    )
  return (
    <div className="journey-review">
      {chapters.slice(0, -1).map(([key, title], i) => (
        <section key={key} style={{ '--i': i } as CSSProperties}>
          <button
            type="button"
            onClick={() => edit(i)}
            aria-label={'Edit ' + title}
          >
            Edit
          </button>
          <h3>{title}</h3>
          <dl>
            {Object.entries(journey.answers[key] ?? initial[key])
              .filter(
                ([, v]) =>
                  v !== null &&
                  v !== '' &&
                  v !== false &&
                  (!Array.isArray(v) || v.length),
              )
              .map(([name, v]) => (
                <div key={name}>
                  <dt>{pretty(name)}</dt>
                  <dd>
                    {Array.isArray(v)
                      ? v.map(pretty).join(', ')
                      : v === true
                        ? 'Yes'
                        : pretty(String(v))}
                  </dd>
                </div>
              ))}
          </dl>
        </section>
      ))}
    </div>
  )
}
