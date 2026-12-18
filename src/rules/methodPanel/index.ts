import type { MethodModule } from './types'
import { headTailCrossKill } from './headTailCrossKill'

export * from './types'
export const methodPanelMethods: MethodModule[] = [headTailCrossKill]
export function getMethodModule(id: string): MethodModule | undefined {
  return methodPanelMethods.find(m => m.id === id)
}
