import { Apple, Dumbbell, TrendingUp, Zap } from 'lucide-react'

const features = [
  {
    icon: Dumbbell,
    label: 'Personalized Workout Plans',
    prompt: 'Suggest a workout plan based on my goals and available equipment.',
  },
  { icon: Apple, label: 'Nutrition Guidance', prompt: 'Help me plan meals that support my fitness goal.' },
  {
    icon: TrendingUp,
    label: 'Progress Insights',
    prompt: 'Review my recent training and suggest one practical progression.',
  },
  {
    icon: Zap,
    label: '24/7 Support',
    prompt: 'Help me decide what to focus on in my next training session.',
  },
]

export function CoachHero({ onPrompt, busy }: { onPrompt: (text: string) => void; busy: boolean }) {
  return (
    <section className="coach-hero">
      <div className="coach-hero-content">
        <h1>Your AI Coach</h1>
        <p>Plan smarter. Train better. Achieve more.</p>
        <div className="coach-features">
          {features.map(({ icon: Icon, label, prompt }) => (
            <button key={label} disabled={busy} onClick={() => onPrompt(prompt)}>
              <Icon aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
