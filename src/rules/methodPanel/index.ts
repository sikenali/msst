import type { MethodModule } from './types'

export * from './types'
export const methodPanelMethods: MethodModule[] = []
export function getMethodModule(id: string): MethodModule | undefined {
  return methodPanelMethods.find(m => m.id === id)
}
