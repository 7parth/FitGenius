import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Apple,
  ArrowRight,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Dumbbell,
  Flag,
  HeartPulse,
  Moon,
  Star,
  Trophy,
} from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { capitalize, formatRelativeTime } from '@/lib/utils'
import type { CoachContext } from './useCoachContext'
import hydrationPhoto from '@/assets/coach/hydration.jpg'

function Goals({ profile, nutrition }: Pick<CoachContext, 'profile' | 'nutrition'>) {
  const goal = profile.data?.primary_goal
  const title = goal === 'general' ? 'General fitness' : goal && capitalize(goal)
  const target = nutrition.data?.goal?.target_calories
  const logged = nutrition.data?.total_calories
  const percent = target && logged != null ? Math.round((100 * logged) / target) : null
  return (
    <section className="coach-card">
      <header className="coach-card-head">
        <h2>
          <BarChart3 />
          Your Goals
        </h2>
        <Link className="coach-action" to="/settings/profile">
          Edit Goal <ArrowRight />
        </Link>
      </header>
      <div className="coach-goals">
        <div>
          <h3>
            {title ||
              (profile.isLoading
                ? 'Loading goal…'
                : profile.isError
                  ? 'Goal unavailable'
                  : 'Set a fitness goal')}
          </h3>
          <p>Target calories</p>
          <Link className="coach-target" to="/nutrition">
            {target ? `${target.toLocaleString()} Cal/day` : nutrition.isLoading ? 'Loading…' : 'Unavailable'}
          </Link>
        </div>
        <div
          className="coach-ring"
          aria-label={
            percent != null
              ? `${percent}% of today’s calorie target logged`
              : 'Daily calorie progress unavailable'
          }
        >
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <defs>
              <linearGradient id="coach-ring-fill" x2="0.7" y2="1">
                <stop stopColor="#61d6ff" />
                <stop offset="1" stopColor="#52e3ab" />
              </linearGradient>
            </defs>
            <circle cx="50" cy="50" r="44" stroke="#303644" />
            {!!percent && (
              <circle
                cx="50"
                cy="50"
                r="44"
                stroke="url(#coach-ring-fill)"
                strokeLinecap="round"
                pathLength="100"
                strokeDasharray={`${Math.min(percent, 100)} 100`}
                transform="rotate(-90 50 50)"
              />
            )}
          </svg>
          <div>
            <strong>{percent == null ? '—' : `${percent}%`}</strong>
            <small>Daily calories</small>
          </div>
        </div>
      </div>
    </section>
  )
}

function RecentActivity({ training, meals, records }: Pick<CoachContext, 'training' | 'meals' | 'records'>) {
  const [expanded, setExpanded] = useState(false)
  const items = [
    ...(training.data ?? []).map((w) => ({
      id: 'workout-' + w.id,
      title: 'Workout completed',
      detail: w.name,
      time: w.completed_at,
      icon: Dumbbell,
      link: '/workout/summary/' + w.id,
    })),
    ...(meals.data ?? []).map((m) => ({
      id: 'meal-' + m.id,
      title: 'Meal logged',
      detail: `${m.name} · ${m.calories} Cal`,
      time: m.created_at,
      icon: Apple,
      link: '/nutrition',
    })),
    ...(records.data ?? []).map((r) => ({
      id: 'record-' + r.exercise_id,
      title: 'Personal record',
      detail: [
        r.exercise_name,
        r.record_weight_kg != null && `${r.record_weight_kg} kg`,
        r.record_reps != null && `${r.record_reps} reps`,
      ]
        .filter(Boolean)
        .join(' · '),
      time: r.achieved_at,
      icon: Trophy,
      link: '/progress',
    })),
  ]
    .filter((item) => item.time && Number.isFinite(Date.parse(item.time)))
    .sort((a, b) => Date.parse(b.time!) - Date.parse(a.time!))
  const loading = [training, meals, records].some((q) => q.isLoading)
  const failed = [training, meals, records].some((q) => q.isError)
  const rows = (limit: number) => (
    <ul className="coach-activity">
      {items.slice(0, limit).map(({ id, title, detail, time, icon: Icon, link }) => (
        <li key={id}>
          <Link to={link}>
            <span className={`coach-activity-icon ${Icon === Apple ? 'mint' : ''}`}>
              <Icon />
            </span>
            <span className="min-w-0">
              <b>{title}</b>
              <span className="coach-activity-detail">{detail}</span>
            </span>
            <time dateTime={time!} title={new Date(time!).toLocaleString()}>
              {formatRelativeTime(time!)}
            </time>
          </Link>
        </li>
      ))}
    </ul>
  )
  return (
    <section className="coach-card">
      <header className="coach-card-head">
        <h2>
          <Flag />
          Recent Activity
        </h2>
        {items.length > 0 && (
          <button className="coach-action" onClick={() => setExpanded(true)}>
            View All <ArrowRight />
          </button>
        )}
      </header>
      {rows(3)}
      {items.length === 0 && !failed && (
        <p className="coach-note">
          {loading
            ? 'Loading activity…'
            : 'Completed workouts, logged meals and personal records will appear here.'}
        </p>
      )}
      {failed && (
        <p className="coach-note" role="status">
          Some activity could not be loaded. Use Refresh data to try again.
        </p>
      )}
      <Modal isOpen={expanded} onClose={() => setExpanded(false)} title="Recent activity">
        <div className="coach-modal-scroll">{rows(items.length)}</div>
      </Modal>
    </section>
  )
}

function QuickTips({
  nutrition,
  recovery,
  profile,
}: Pick<CoachContext, 'nutrition' | 'recovery' | 'profile'>) {
  const [index, setIndex] = useState(0)
  const daily = nutrition.data
  const target = daily?.goal?.target_water_ml
  const protein = daily?.goal?.target_protein_g
  const minutes = profile.data?.preferred_duration_minutes
  const tips = [
    {
      title: 'Stay hydrated',
      icon: Droplets,
      text:
        target && daily?.total_water_ml != null
          ? `You’ve logged ${(daily.total_water_ml / 1000).toLocaleString()} L of your ${(target / 1000).toLocaleString()} L daily water goal.`
          : 'Keep your water bottle nearby during training.',
    },
    {
      title: 'Plan your protein',
      icon: Apple,
      text:
        protein && daily?.total_protein_g != null
          ? `Your log shows ${Math.round(daily.total_protein_g)} g of protein toward your ${protein} g daily target.`
          : 'Include a source of protein in your next meal.',
    },
    {
      title: 'Make time for recovery',
      icon: Moon,
      text:
        (recovery.data?.recorded_at && recovery.data.recommendation_note) ||
        'Keep a regular sleep schedule between training days.',
    },
    {
      title: 'Protect your training time',
      icon: Dumbbell,
      text: minutes
        ? `Block out ${minutes} minutes for your next session to match your fitness profile.`
        : 'Choose a time for your next session and put it on your calendar.',
    },
  ]
  const tip = tips[index]
  return (
    <section className="coach-card">
      <header className="coach-card-head">
        <h2>
          <Star className="coach-gold" />
          Quick Tips
        </h2>
        <div className="coach-tip-controls">
          <button aria-label="Previous tip" onClick={() => setIndex((index + tips.length - 1) % tips.length)}>
            <ChevronLeft />
          </button>
          <button aria-label="Next tip" onClick={() => setIndex((index + 1) % tips.length)}>
            <ChevronRight />
          </button>
        </div>
      </header>
      <div className="coach-tip" aria-live="polite">
        {index === 0 ? (
          <img src={hydrationPhoto} alt="" width="92" height="78" />
        ) : (
          <span className="coach-tip-icon">
            <tip.icon />
          </span>
        )}
        <div>
          <h3>{tip.title}</h3>
          <p>{tip.text}</p>
        </div>
      </div>
      <div className="coach-dots">
        {tips.map((item, i) => (
          <button
            key={item.title}
            aria-label={`Show tip: ${item.title}`}
            aria-pressed={index === i}
            onClick={() => setIndex(i)}
          />
        ))}
      </div>
    </section>
  )
}

export function CoachSidebar({
  context,
  openTelemetry,
}: {
  context: CoachContext
  openTelemetry: () => void
}) {
  return (
    <aside className="coach-sidebar" aria-label="Your coaching information">
      <Goals {...context} />
      <RecentActivity {...context} />
      <QuickTips {...context} />
      <button className="coach-context-link" onClick={openTelemetry}>
        <HeartPulse />
        <span>
          <strong>Coaching context</strong>
          <small>Profile, vitals, training &amp; engine</small>
        </span>
        <ChevronRight />
      </button>
    </aside>
  )
}
