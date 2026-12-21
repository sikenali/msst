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

const lotteryType = computed<'ssq' | 'dlt'>(() => (route.query.type === 'dlt' ? 'dlt' : 'ssq'))
const notes = computed(() => Number(route.query.notes) || 5)
const mode = computed<'single' | 'multiple' | 'dantuo'>(() => {
  const m = route.query.mode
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
    @close="handleClose"
    @regenerate="handleRegenerate"
  />
</template>
