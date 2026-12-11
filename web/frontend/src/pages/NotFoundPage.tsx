import { Link } from 'react-router-dom'
import { Home, AlertCircle } from 'lucide-react'
import { BrandLogo } from '@/components/brand/BrandLogo'
import { TopographyPattern } from '@/components/brand/TopographyPattern'

export default function NotFoundPage() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#F8F6F0] flex items-center justify-center p-6">
      <TopographyPattern tone="copper" opacity={0.14} className="absolute inset-0 h-full w-full" />
      <div className="relative z-10 text-center max-w-md">
        <div className="flex justify-center mb-8">
          <BrandLogo theme="light" size="md" />
        </div>
        <div className="flex justify-center mb-6">
          <div className="rounded-[6px] bg-[#F6E2DF] border border-[#A63A32]/30 p-5">
            <AlertCircle className="h-12 w-12 text-[#A63A32]" aria-hidden="true" />
          </div>
        </div>
        <h1 className="font-display text-6xl font-semibold text-[#171717] mb-3">404</h1>
        <h2 className="text-2xl font-semibold text-[#171717] mb-2">Page not found</h2>
        <p className="text-[#68645F] mb-8">The page you're looking for doesn't exist or has been moved.</p>
        <Link to="/dashboard" className="btn-primary btn-lg">
          <Home className="h-4 w-4 text-[#D97850]" aria-hidden="true" />
          Back to Dashboard
        </Link>
      </div>
    </div>
  )
}
