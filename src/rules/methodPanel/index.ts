import type { MethodModule } from './types'
import { headTailCrossKill } from './headTailCrossKill'
import { positionTailOverlay } from './positionTailOverlay'
import { tailRemainder } from './tailRemainder'
import { sevenRemainderKill } from './sevenRemainderKill'
import { substituteRing } from './substituteRing'
import { fiveRowSevenCol } from './fiveRowSevenCol'

export * from './types'
export const methodPanelMethods: MethodModule[] = [
  headTailCrossKill,
  positionTailOverlay,
  tailRemainder,
  sevenRemainderKill,
  substituteRing,
  fiveRowSevenCol,
]
export function getMethodModule(id: string): MethodModule | undefined {
  return methodPanelMethods.find(m => m.id === id)
}
