/** Motion presets: quick opacity fades only. No slide, scale or bounce. */
import type { Transition, Variants } from 'motion/react'

export const DURATION = {
  instant: 0.08,
  fast: 0.12,
  normal: 0.16,
  moderate: 0.2,
  slow: 0.24,
} as const

export const EASE = {
  out: [0.0, 0.0, 0.2, 1.0],
  in: [0.4, 0.0, 1.0, 1.0],
  inOut: [0.4, 0.0, 0.2, 1.0],
  spring: [0.0, 0.0, 0.2, 1.0],
  bounce: [0.0, 0.0, 0.2, 1.0],
} as const

const fade: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: DURATION.normal, ease: EASE.out } },
  exit: { opacity: 0, transition: { duration: DURATION.fast, ease: EASE.in } },
}

export const fadeIn: Variants = fade
export const slideInRight: Variants = fade
export const slideUpModal: Variants = fade
export const slideUpSheet: Variants = fade
export const taskEnter: Variants = fade
export const emptyStateEnter: Variants = fade

export const sidebarCollapse: Transition = {
  duration: DURATION.normal,
  ease: EASE.inOut,
}

export const noMotion: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1 },
  exit: { opacity: 0 },
}
