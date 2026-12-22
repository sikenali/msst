<script lang="ts">
// 逻辑与全局 toast 队列放在纯 TS 模块（components/toast.ts），
// 这样 useLottery 等非 SFC 代码可直接复用 showToast 而不触发 SFC 样式管线。
export { showToast, hideToast } from './toast'
</script>

<script setup lang="ts">
import { toasts } from './toast'
</script>

<template>
  <Teleport to="body">
    <div class="toast-container">
      <TransitionGroup name="toast">
        <div
          v-for="toast in toasts"
          :key="toast.id"
          class="toast"
          :class="`toast--${toast.type}`"
        >
          {{ toast.text }}
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<style scoped>
.toast-container {
  position: fixed;
  top: 24px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 9999;
  display: flex;
  flex-direction: column;
  gap: 12px;
  pointer-events: none;
}

.toast {
  padding: 12px 24px;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 500;
  font-family: 'SourceHanSans-Medium';
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  pointer-events: auto;
  max-width: 90vw;
  text-align: center;
  white-space: nowrap;
}

.toast--success {
  background: rgba(34, 197, 94, 0.9);
  color: #FFFFFF;
}

.toast--error {
  background: rgba(239, 68, 68, 0.9);
  color: #FFFFFF;
}

.toast--info {
  background: rgba(59, 130, 246, 0.9);
  color: #FFFFFF;
}

.toast-enter-active {
  transition: all 0.3s ease;
}

.toast-leave-active {
  transition: all 0.3s ease;
}

.toast-enter-from {
  opacity: 0;
  transform: translateY(-20px);
}

.toast-leave-to {
  opacity: 0;
  transform: translateY(-20px);
}
</style>
