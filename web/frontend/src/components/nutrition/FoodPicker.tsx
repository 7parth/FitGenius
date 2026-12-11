import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api, getErrorMessage } from '@/lib/api'
import { useAuthStore } from '@/store/authStore'

export interface FoodSummary {
  id: string
  name: string
  source: 'usda' | 'custom' | 'indb' | 'off'
  state: string
  category: string | null
  is_recipe: boolean
}
export interface FoodDetail extends FoodSummary {
  release?: string | null
  source_id?: string
  attribution: string
  units: Record<string, string>
  per_100g: Record<string, string>
  micronutrients: Record<string, string>
}
const sources = { usda: 'USDA', custom: 'Custom', indb: 'INDB', off: 'Open Food Facts' }

export function FoodPicker({ onSelect }: { onSelect: (food: FoodSummary) => void }) {
  const userId = useAuthStore((s) => s.user?.id)
  const [query, setQuery] = useState('')
  const [term, setTerm] = useState('')
  const [page, setPage] = useState(0)
  const [source, setSource] = useState('')
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setTerm(query.trim())
      setPage(0)
    }, 200)
    return () => window.clearTimeout(timer)
  }, [query])
  const results = useQuery({
    queryKey: ['food-search', userId, term, source, page],
    queryFn: ({ signal }) =>
      api
        .post<{ items: FoodSummary[]; has_more: boolean }>(
          '/nutrition/foods/search',
          { query: term, source: source || null, limit: 8, offset: page * 8 },
          { signal },
        )
        .then((r) => r.data),
  })
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input
          aria-label="Search foods"
          className="input min-w-0 flex-1"
          type="search"
          placeholder="Search foods, dishes, or brands (e.g. rice, roti, Amul)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          aria-label="Food source"
          className="input !w-auto"
          value={source}
          onChange={(e) => {
            setSource(e.target.value)
            setPage(0)
          }}
        >
          <option value="">All sources</option>
          <option value="indb">Indian (INDB)</option>
          <option value="off">Market Brands (OFF)</option>
          <option value="usda">USDA</option>
          <option value="custom">Custom</option>
        </select>
      </div>
      {results.isError && <p role="alert" className="text-xs text-[#A63A32]">{getErrorMessage(results.error)}</p>}
      {results.isLoading && <p role="status" className="text-xs text-[#68645F]">Searching…</p>}
      {results.data?.items?.length === 0 && (
        <p role="status" className="text-xs text-[#68645F]">No matching foods. Try another name or create a food.</p>
      )}
      <ul className="max-h-52 overflow-y-auto divide-y divide-[#DED9D0]">
        {results.data?.items?.map((food) => (
          <li key={food.id}>
            <button
              type="button"
              className="w-full py-2 text-left hover:text-[#BE603D] transition-colors"
              onClick={() => onSelect(food)}
            >
              <span className="block font-medium text-[#171717]">{food.name}</span>
              <span className="font-mono text-xs text-[#68645F]">
                <span className="text-[#BE603D]">{sources[food.source]}</span>
                {' · '}
                {food.state === 'unspecified' ? 'Preparation unspecified' : food.state}
                {food.category && ' · ' + food.category}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {(page > 0 || results.data?.has_more) && (
        <div className="flex justify-between text-xs font-medium text-[#171717]">
          <button type="button" className="hover:underline disabled:text-[#68645F]/50" disabled={!page} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <button type="button" className="hover:underline disabled:text-[#68645F]/50" disabled={!results.data?.has_more} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </div>
      )}
    </div>
  )
}
