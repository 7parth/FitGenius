import { Link } from 'react-router-dom'
import { Activity, ArrowRight } from 'lucide-react'
import { capitalize } from '@/lib/utils'
import type { CoachContext } from './useCoachContext'

export function CoachTelemetry({
  context,
  name,
  provider,
}: {
  context: CoachContext
  name: string
  provider: string | null
}) {
  const { wearable, recovery, training, profile, engine } = context
  const latest = wearable.data
  const bio = profile.data
  return (
    <div className="coach-context coach-modal-scroll">
      <section>
        <h3>{name}</h3>
        <p>
          {bio?.fitness_level && capitalize(bio.fitness_level)}{' '}
          {bio?.primary_goal && `· ${capitalize(bio.primary_goal)}`}
        </p>
        <dl>
          {[
            ['Age', bio?.age],
            ['Weight', bio?.weight_kg != null && `${bio.weight_kg} kg`],
            ['Height', bio?.height_cm != null && `${bio.height_cm} cm`],
            ['Preferred session', bio?.preferred_duration_minutes && `${bio.preferred_duration_minutes} min`],
          ].map(([label, value]) => (
            <div key={String(label)}>
              <dt>{label}</dt>
              <dd>{value || '—'}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section>
        <h3>
          <Activity />
          Recovery &amp; strain
        </h3>
        <p>
          {recovery.data?.fatigue_level}{' '}
          {recovery.data?.recommendation_note ||
            (recovery.isLoading ? 'Loading assessment…' : 'Recovery assessment unavailable.')}
        </p>
        {recovery.data?.fatigue_confidence != null && (
          <p>Assessment confidence · {Math.round(100 * recovery.data.fatigue_confidence)}%</p>
        )}
        {recovery.data?.disclaimer && <small>{recovery.data.disclaimer}</small>}
      </section>
      <section>
        <h3>Wearable vitals</h3>
        {latest ? (
          <>
            <dl>
              {[
                ['Resting HR', latest.resting_heart_rate, 'bpm'],
                ['HRV', latest.hrv_ms, 'ms'],
                ['Sleep', latest.sleep_hours, 'h'],
                ['Recovery', latest.recovery_score, '/100'],
              ].map(([label, value, unit]) => (
                <div key={String(label)}>
                  <dt>{label}</dt>
                  <dd>{value == null ? '—' : `${value} ${unit}`}</dd>
                </div>
              ))}
            </dl>
            <small>
              {latest.source} · {new Date(latest.recorded_at).toLocaleString()}
            </small>
          </>
        ) : (
          <p>
            {wearable.isLoading
              ? 'Loading wearables…'
              : wearable.isError
                ? 'Wearable data unavailable.'
                : 'No wearable readings yet.'}
          </p>
        )}
        <Link className="coach-action" to="/wearables">
          Open wearable settings <ArrowRight />
        </Link>
      </section>
      <section>
        <h3>Recent training</h3>
        {training.data?.length ? (
          training.data.map((w) => (
            <p key={w.id}>
              <b>{w.name}</b>
              <br />
              {[
                w.completed_at && new Date(w.completed_at).toLocaleDateString(),
                w.duration_seconds != null && `${Math.round(w.duration_seconds / 60)} min`,
                w.total_volume_kg != null && `${Math.round(w.total_volume_kg)} kg volume`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          ))
        ) : (
          <p>
            {training.isLoading
              ? 'Loading sessions…'
              : training.isError
                ? 'Training history unavailable.'
                : 'No completed sessions yet.'}
          </p>
        )}
      </section>
      <section>
        <h3>Coach engine</h3>
        <p>
          {engine.data?.description ||
            (engine.isLoading ? 'Checking provider…' : 'Engine status unavailable.')}
        </p>
        {engine.data && (
          <p>
            {engine.data.provider} · {engine.data.model} · {engine.data.status}
          </p>
        )}
        {provider && <small>Last reply · {provider}</small>}
        <button className="coach-action" disabled={engine.isFetching} onClick={() => void engine.refetch()}>
          Check engine status
        </button>
      </section>
    </div>
  )
}
