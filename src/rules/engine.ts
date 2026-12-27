import type { LotteryType, KillRule } from './types'
import { allKillRules, applyAllKillRules } from './kill/index'

export interface EngineConfig {
  type: LotteryType
  enabledKillRuleNames?: string[]
}

/**
 * 杀号引擎（每日一荐 trendPredictor 使用）。
 * 用户规则工具（杀号/选号/定胆/过滤/矩阵）已移除；本引擎只保留杀号能力，
 * 供每日一荐与图阵秘术（复用 rules/kill）使用。
 */
export class RuleEngine {
  private config: EngineConfig

  constructor(config: EngineConfig) {
    this.config = config
  }

  getKillRules(): KillRule[] {
    if (!this.config.enabledKillRuleNames) return allKillRules
    return allKillRules.filter(r => this.config.enabledKillRuleNames!.includes(r.name))
  }
}

export function createDefaultEngine(type: LotteryType): RuleEngine {
  return new RuleEngine({
    type,
    enabledKillRuleNames: [
      '减法/差值杀号',
      '红一红二减法杀号',
      '龙头杀号',
      '凤尾杀号',
      '龙头+蓝球杀号',
      '龙头与蓝球差值杀号',
      '和值尾数杀号',
      '过热尾数杀号',
      '断区杀号',
      '红蓝联动绝对值杀号',
    ],
  })
}

export { allKillRules, applyAllKillRules }
