export type Answer = Record<string, string | number | boolean | string[] | null>
export type Journey = {
  defaults?: Record<string, Answer>
  current: string
  completed: boolean
  started: boolean
  answers: Record<string, Answer>
  identity: string
  xp: number
  badges: string[]
}
export const chapters = [
  [
    'discover',
    'Discover yourself',
    'Start with your measurements',
    'A baseline helps your coach tailor your training.',
  ],
  [
    'mission',
    'Choose your mission',
    'What are you training for?',
    'Choose the goal that matters most to you right now.',
  ],
  [
    'training',
    'Your training identity',
    'Find your training rhythm',
    'Build a week you can come back to.',
  ],
  [
    'environment',
    'Your training environment',
    'Where will you train?',
    'Your planner can work with the space and equipment you have.',
  ],
  [
    'fuel',
    'Fuel your journey',
    'What works on your plate?',
    'Choose the food preferences that fit your everyday life.',
  ],
  [
    'review',
    'Review your foundation',
    'Make this profile yours',
    'Review your choices before entering FitGenius.',
  ],
]
export const missions = [
  ['muscle_gain', 'Build Muscle'],
  ['weight_loss', 'Lose Body Fat'],
  ['strength', 'Build Strength'],
  ['endurance', 'Improve Endurance'],
  ['general', 'General Fitness'],
  ['maintenance', 'Maintain Fitness'],
]
export const initial: Record<string, Answer> = {
  discover: {
    age: '',
    height_cm: '',
    weight_kg: '',
    gender: '',
    body_fat: null,
  },
  mission: { goal: '', secondary: null },
  training: {
    fitness_level: 'beginner',
    days: [],
    minutes: 30,
    split: 'Flexible',
  },
  environment: {
    location: 'home',
    equipment: [],
    exercise_types: [],
    limitations: '',
    font_size_preference: 'md',
  },
  fuel: {
    diet: 'anything',
    objective: 'maintenance',
    allergies: '',
    restrictions: '',
    meals: null,
  },
}
export const pretty = (value: string) =>
  missions.find(([key]) => key === value)?.[1] ??
  value.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())
