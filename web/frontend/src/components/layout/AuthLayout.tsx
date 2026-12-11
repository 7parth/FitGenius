import { Outlet } from 'react-router-dom'
import { Activity, Cpu, Trophy, Video } from 'lucide-react'
import { ToastContainer } from '@/components/ui/Toast'
import { BrandLogo } from '@/components/brand/BrandLogo'
import { TopographyPattern } from '@/components/brand/TopographyPattern'

const FEATURES = [
  { icon: Cpu, title: 'Synapse Bio-AI', desc: 'Adaptive motor unit & volume intelligence' },
  { icon: Video, title: 'Pose Studio 60 FPS', desc: '33-keypoint kinetic form tracking' },
  { icon: Activity, title: 'Autonomic Telemetry', desc: 'Continuous multi-sensor recovery' },
  { icon: Trophy, title: 'Performance League', desc: 'Measured progression & milestones' },
]

export function AuthLayout() {
  return (
    <div className="min-h-screen bg-[#F8F6F0] text-[#171717] flex relative">
      {/* Left panel — dark editorial contrast block with subtle copper contours */}
      <div
        className="hidden lg:flex lg:w-1/2 bg-[#191919] text-[#F8F6F0] border-r border-[#DED9D0] flex-col items-center justify-center p-12 relative overflow-hidden"
        aria-hidden="true"
      >
        <TopographyPattern
          tone="copper"
          opacity={0.14}
          className="absolute inset-0 w-full h-full"
        />
        <div className="relative z-10 text-center max-w-lg">
          <div className="flex justify-center mb-9">
            <BrandLogo theme="dark" size="lg" showTagline showGuides />
          </div>

          <h1 className="text-[2.15rem] font-semibold text-[#F8F6F0] tracking-[-0.02em] font-display mb-3 leading-[1.12]">
            Biometric Intelligence &amp; Precision Movement
          </h1>
          <p className="text-[#DED9D0]/80 text-sm leading-relaxed mb-8 max-w-md mx-auto">
            Adaptive periodization, real-time pose telemetry, and integrated nutrition guidance crafted for clarity.
          </p>

          <div className="grid grid-cols-2 gap-3 text-left">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="rounded-[6px] bg-[#22211F]/90 border border-[#DED9D0]/15 p-4 flex flex-col gap-1 transition-colors hover:border-[#D97850]/50"
              >
                <Icon className="w-5 h-5 text-[#D97850] mb-1.5" aria-hidden="true" />
                <div className="text-xs font-medium text-[#F8F6F0] font-mono">{title}</div>
                <div className="text-[11px] text-[#DED9D0]/70 leading-relaxed">{desc}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right panel — auth form */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 lg:p-12 relative z-10 bg-[#F8F6F0]">
        {/* Mobile logo */}
        <div className="mb-8 lg:hidden">
          <BrandLogo theme="light" size="md" showTagline />
        </div>

        <div className="w-full max-w-md bg-[#FBF9F4] border border-[#DED9D0] rounded-[6px] p-8 shadow-[0_2px_8px_rgba(23,23,23,0.04)]">
          <main id="main-content">
            <Outlet />
          </main>
        </div>
      </div>

      <ToastContainer />
    </div>
  )
}
