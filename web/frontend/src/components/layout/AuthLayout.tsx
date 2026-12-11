import { Outlet } from 'react-router-dom'
import { Activity, Cpu, Trophy, Video } from 'lucide-react'
import { ToastContainer } from '@/components/ui/Toast'

const FEATURES = [
  { icon: Cpu, title: 'Synapse 4.8 Bio-AI', desc: 'Predictive motor unit recruitment' },
  { icon: Video, title: 'Pose Studio 60 FPS', desc: '33-keypoint kinetic form tracking' },
  { icon: Activity, title: 'Autonomic Telemetry', desc: 'Continuous multi-sensor recovery' },
  { icon: Trophy, title: 'Bio-Compete League', desc: 'Restrained training leaderboards' },
]

export function AuthLayout() {
  return (
    <div className="min-h-screen bg-[#FAF9F5] text-[#1C1B1B] flex relative">
      {/* Left panel — dark editorial contrast block */}
      <div className="hidden lg:flex lg:w-1/2 bg-[#141413] text-[#FAF9F5] border-r border-[#E8E6DC] flex-col items-center justify-center p-12 relative" aria-hidden="true">
        <div className="relative z-10 text-center max-w-lg">
          <div className="flex items-center justify-center gap-3 mb-7">
            <img
              src="/favicon.svg"
              alt="FitGenius Logo"
              className="w-11 h-11 rounded-[4px] object-contain border border-[#464742] bg-[#141413] p-0.5"
            />
            <div className="text-left">
              <span className="text-3xl font-semibold tracking-tight text-[#FAF9F5] font-display">FitGenius</span>
              <span className="block text-[10px] font-mono tracking-[0.08em] text-[#D97757] uppercase">PRECISION BIO-AI</span>
            </div>
          </div>

          <h1 className="text-3xl font-semibold text-[#FAF9F5] tracking-tight font-display mb-3 leading-tight">
            Autonomous Biometric Intelligence &amp; Computer Vision
          </h1>
          <p className="text-[#C7C7C0] text-sm leading-relaxed mb-8">
            Adaptive periodization, sub-millisecond pose tracking at 60 FPS, and multi-sensor recovery telemetry.
          </p>

          <div className="grid grid-cols-2 gap-3 text-left">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="rounded-[6px] bg-[#1C1B1B] border border-[#464742]/60 p-4 flex flex-col gap-1">
                <Icon className="w-5 h-5 text-[#D97757] mb-1.5" aria-hidden="true" />
                <div className="text-xs font-medium text-[#FAF9F5] font-mono">{title}</div>
                <div className="text-[11px] text-[#87867F]">{desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right panel — auth form */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 lg:p-12 relative z-10 bg-[#FAF9F5]">
        {/* Mobile logo */}
        <div className="flex items-center gap-3 mb-8 lg:hidden">
          <img
            src="/favicon.svg"
            alt="FitGenius Logo"
            className="w-10 h-10 rounded-[4px] object-contain border border-[#C7C7C0] bg-[#141413] p-1"
          />
          <div>
            <span className="text-2xl font-semibold text-[#141413] font-display">FitGenius</span>
            <span className="block text-[9px] font-mono tracking-widest text-[#D97757] uppercase">PRECISION BIO-AI</span>
          </div>
        </div>

        <div className="w-full max-w-md bg-[#FDF8F7] border border-[#E8E6DC] rounded-[6px] p-8">
          <main id="main-content">
            <Outlet />
          </main>
        </div>
      </div>

      <ToastContainer />
    </div>
  )
}
