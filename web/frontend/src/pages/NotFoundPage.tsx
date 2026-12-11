import { Link } from 'react-router-dom'
import { Home, AlertCircle } from 'lucide-react'

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#FAF9F5] flex items-center justify-center p-6">
      <div className="text-center">
        <div className="flex justify-center mb-6">
          <div className="rounded-[6px] bg-[#FFDAD6] border border-[#BA1A1A]/30 p-6">
            <AlertCircle className="h-14 w-14 text-[#BA1A1A]" aria-hidden="true" />
          </div>
        </div>
        <h1 className="font-display text-6xl font-semibold text-[#141413] mb-4">404</h1>
        <h2 className="text-2xl font-bold text-[#1C1B1B] mb-2">Page not found</h2>
        <p className="text-[#464742] mb-8">The page you're looking for doesn't exist or has been moved.</p>
        <Link to="/dashboard" className="btn-primary btn-lg">
          <Home className="h-4 w-4" aria-hidden="true" />
          Back to Dashboard
        </Link>
      </div>
    </div>
  )
}
