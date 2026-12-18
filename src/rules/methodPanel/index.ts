import type { MethodModule } from './types'
import { headTailCrossKill } from './headTailCrossKill'
import { positionTailOverlay } from './positionTailOverlay'
import { tailRemainder } from './tailRemainder'
import { sevenRemainderKill } from './sevenRemainderKill'
import { substituteRing } from './substituteRing'
import { fiveRowSevenCol } from './fiveRowSevenCol'
import { headTailSum34 } from './headTailSum34'
import { spanSumCross } from './spanSumCross'
import { nineStepFlow } from './nineStepFlow'
import { layerPointKill } from './layerPointKill'
import { existingRuleMethods } from './existingRules'

export * from './types'

/** 方法 1-10（doc 方法）在前，现有规则库包装（existing）在后。 */
const docMethods: MethodModule[] = [
  headTailCrossKill,
  positionTailOverlay,
  tailRemainder,
  sevenRemainderKill,
  substituteRing,
  fiveRowSevenCol,
  headTailSum34,
  spanSumCross,
  nineStepFlow,
  layerPointKill,
]

export const methodPanelMethods: MethodModule[] = [...docMethods, ...existingRuleMethods]
export function getMethodModule(id: string): MethodModule | undefined {
  return methodPanelMethods.find(m => m.id === id)
}
