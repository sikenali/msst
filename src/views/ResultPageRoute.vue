<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ResultPage from '@/views/ResultPage.vue'

// /result 深链包装：route.query → ResultPage props
const route = useRoute()
const router = useRouter()

const visible = ref(true)
// 换一批：key 递增强制重建 ResultPage，重新生成且保持可见
const resultKey = ref(0)

// 分享态：shareId → localStorage 读取完整结果（存储数据为准，忽略 query 中的 type/notes/mode）
interface SharedResult {
  type?: string
  notes?: number
  mode?: string
  numbers: any[]
  issueNumber: string
  issuePrefix: string
  issueSuffix: string
  metaTime: string
  ticketCode: string
  drawDate: string
  ticketTime: string
}

const sharedResult = computed<SharedResult | undefined>(() => {
  const shareId = route.query.shareId
  if (typeof shareId !== 'string' || !shareId) return undefined
  try {
    const raw = localStorage.getItem(shareId)
    return raw ? (JSON.parse(raw) as SharedResult) : undefined
  } catch {
    return undefined
  }
})

const lotteryType = computed<'ssq' | 'dlt'>(() => {
  if (sharedResult.value) return sharedResult.value.type === 'dlt' ? 'dlt' : 'ssq'
  return route.query.type === 'dlt' ? 'dlt' : 'ssq'
})
const notes = computed(() => sharedResult.value?.notes || Number(route.query.notes) || 5)
const mode = computed<'single' | 'multiple' | 'dantuo'>(() => {
  const m = sharedResult.value?.mode ?? route.query.mode
  return m === 'multiple' || m === 'dantuo' ? m : 'single'
})
const targetRedCount = computed(() => Number(route.query.rc) || undefined)
const targetBlueCount = computed(() => Number(route.query.bc) || undefined)

function handleClose() {
  router.push('/')
}

function handleRegenerate() {
  resultKey.value++
}
</script>

<template>
  <ResultPage
    :key="resultKey"
    :visible="visible"
    :lottery-type="lotteryType"
    :notes="notes"
    :mode="mode"
    :target-red-count="targetRedCount"
    :target-blue-count="targetBlueCount"
    :shared-result="sharedResult"
    @close="handleClose"
    @regenerate="handleRegenerate"
  />
</template>
