import type { ComponentType, CSSProperties } from 'react'

interface TopographyProps {
  color?: string
  lineCount?: number
  lineWidth?: number
  elevation?: number
  tilt?: number
  speed?: number
  morph?: number
  glow?: number
  fog?: number
  depthOfField?: number
  hoverEffect?: 'lift' | 'trace' | 'light'
  clickEffect?: 'pulse' | 'peak' | 'none'
  dpr?: number
  style?: CSSProperties
}
declare const Topography: ComponentType<TopographyProps>
export default Topography
