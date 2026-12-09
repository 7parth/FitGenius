// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { ActivityNutritionColumn } from '../ActivityNutritionColumn'

describe('ActivityNutritionColumn live nutrition date context', () => {
  it('shows today date label and last logged meal banner when today total is 0', () => {
    render(
      <MemoryRouter>
        <ActivityNutritionColumn
          plan={null}
          planLoading={false}
          recentWorkout={null}
          onStartPlan={vi.fn()}
          onGeneratePlan={vi.fn()}
          generatingPlan={false}
          nutrition={{
            calories: 0,
            caloriesGoal: 2200,
            protein: 0,
            proteinGoal: 140,
            carbs: 0,
            carbsGoal: 220,
            fat: 0,
            fatGoal: 65,
            logs: [],
            dateLabel: 'Dec 9',
            lastLoggedSummary: { date: 'Dec 8', calories: 1052 },
          }}
        />
      </MemoryRouter>,
    )

    expect(screen.getByText(/· Dec 9/)).toBeInTheDocument()
    expect(screen.getByText('No meals logged yet today')).toBeInTheDocument()
    expect(screen.getByText(/Last log Dec 8: 1,052 kcal/)).toBeInTheDocument()
  })
})
