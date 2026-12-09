// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { HealthMetricsColumn } from '../HealthMetricsColumn'

describe('HealthMetricsColumn live metrics', () => {
  it('renders live water intake ratio when tracked without nested anchors', () => {
    render(
      <MemoryRouter>
        <HealthMetricsColumn
          caloriesConsumed={632}
          caloriesGoal={2200}
          waterMl={1800}
          waterGoalMl={3000}
          wearable={null}
          fatigueLevel="NORMAL"
        />
      </MemoryRouter>,
    )

    expect(screen.getByText('632')).toBeInTheDocument()
    expect(screen.getByText('1.8 / 3.0 L')).toBeInTheDocument()
  })

  it('renders 0.0 / goal L when zero water has been logged today', () => {
    render(
      <MemoryRouter>
        <HealthMetricsColumn
          caloriesConsumed={0}
          caloriesGoal={2200}
          waterMl={0}
          waterGoalMl={3500}
          wearable={null}
          fatigueLevel="NORMAL"
        />
      </MemoryRouter>,
    )

    expect(screen.getByText('0.0 / 3.5 L')).toBeInTheDocument()
  })
})
