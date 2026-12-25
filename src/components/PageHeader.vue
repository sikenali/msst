<script setup lang="ts">
import { RiMoneyCnyCircleFill, RiInformationLine } from '@remixicon/vue'
import TabSwitcher from './TabSwitcher.vue'

interface Props {
  showInfoBtn?: boolean
}

interface Emits {
  (e: 'logo-click'): void
  (e: 'history'): void
}

withDefaults(defineProps<Props>(), {
  showInfoBtn: true
})

const emit = defineEmits<Emits>()

// 彩种切换（顶栏）：父级 v-model:lottery-type
const lotteryType = defineModel<'ssq' | 'dlt'>('lotteryType', { default: 'ssq' })

function handleLogoClick() {
  emit('logo-click')
}

function handleHistory() {
  emit('history')
}
</script>

<template>
  <header class="home-header">
    <div class="header-inner">
      <div class="header-content">
        <!-- Logo区域：可点击（返回首页），键盘可达 -->
        <div class="logo-area" style="cursor: pointer;" role="button" tabindex="0" aria-label="返回首页" @click="handleLogoClick" @keydown.enter.prevent="handleLogoClick" @keydown.space.prevent="handleLogoClick">
          <div class="logo-icon">
            <RiMoneyCnyCircleFill class="logo-svg" />
          </div>
          <div class="logo-spacer"></div>
          <h1 class="logo-text">妙手神透</h1>
        </div>

        <!-- 彩种切换：标签居中、无背景 -->
        <TabSwitcher v-model="lotteryType" class="header-lottery" />

        <!-- 右侧按钮组 -->
        <div class="header-actions">
          <!-- 关于按钮 -->
          <button v-lg.nofocus class="history-btn" @click="handleHistory">
            <RiInformationLine class="history-icon-svg" />
            <span class="header-tooltip">关于</span>
          </button>
        </div>
      </div>
    </div>
    </header>
</template>

<style scoped>/* 顶部导航栏 - 悬浮透明背景 */
.home-header {

  width: 100%;
  padding: 0;
  margin: 0;
  background: transparent;
  box-shadow: none;
  position: relative;
  z-index: 10;
  top: 0;
  /* webview 刘海/状态栏遮挡：顶部留出安全区（env 为 0 时兜底 12px） */
  padding-top: max(env(safe-area-inset-top, 0px), 12px);

}.header-inner {

  padding: 0;
  max-width: none;
  margin: 0;
  width: 100%;

}.header-content {

  display: flex;
  align-items: center;
  justify-content: space-between;
  position: relative;
  padding: 10px 0;

}/* 彩种切换：水平/垂直双居中 */
.header-lottery {

  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  z-index: 2;

}/* 极浅分隔线 */
.header-content::after {

  content: '';
  position: absolute;
  bottom: 0;
  left: 24px;
  right: 24px;
  height: 1px;
  background: rgba(0, 0, 0, 0.05);

}.logo-area {

  display: flex;
  align-items: center;
  z-index: 1;
  margin-left: 12px;

}.logo-icon {

  width: 28px;
  height: 28px;
  border-radius: 9999px;
  background: linear-gradient(180deg, rgba(239,68,68,1) 0%, rgba(245,158,11,1) 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;

}.logo-svg {

  width: 16px;
  height: 20px;
  font-size: 14px;
  color: #FFFFFF;

}.logo-spacer {

  width: 6px;

}.logo-text {

  font-size: 16px;
  font-weight: 800;
  line-height: 1.2;
  color: var(--glass-text);
  font-family: var(--font-cn);
  margin: 0;

}.history-icon-svg {

  width: 18px;
  height: 18px;
  color: var(--color-blue-500);

}.header-actions {

  display: flex;
  align-items: center;
  gap: 4px;
  position: relative;
  z-index: 1;

}.history-btn {

  position: relative;
  width: 32px;
  height: 32px;
  border: 1px solid rgba(255, 255, 255, 0.45);
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.5), rgba(255, 255, 255, 0.16));
  backdrop-filter: blur(8px) saturate(180%);
  -webkit-backdrop-filter: blur(8px) saturate(180%);
  box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.5), 0 2px 8px rgba(0, 0, 0, 0.12);
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
  flex-shrink: 0;
  z-index: 1;
  transition: transform 0.2s ease, background 0.2s ease;

}@media (hover: hover) and (pointer: fine) {
  .history-btn:hover {

  background: linear-gradient(135deg, rgba(255, 255, 255, 0.62), rgba(255, 255, 255, 0.24));

  }
}.header-tooltip {

  position: absolute;
  top: calc(100% + 6px);
  left: 50%;
  transform: translateX(-50%);
  background: rgba(0, 0, 0, 0.75);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  color: #FFFFFF;
  font-size: 12px;
  font-weight: 500;
  padding: 4px 10px;
  border-radius: 6px;
  white-space: nowrap;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.2s, visibility 0.2s;
  pointer-events: none;
  font-family: var(--font-cn);

}.header-tooltip::before {

  content: '';
  position: absolute;
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%);
  border: 5px solid transparent;
  border-bottom-color: rgba(0, 0, 0, 0.75);

}@media (hover: hover) and (pointer: fine) {
  .history-btn:hover .header-tooltip {

  opacity: 1;
  visibility: visible;

  }
}@media (hover: hover) and (pointer: fine) {
  .history-btn:hover {

  transform: translateY(-1px);

  }
}/* 移动端适配 */
@media screen and (max-width: 767px) {

  .home-header {
    top: -8px;
    padding: 8px 0;
  }

  .header-inner {
    padding: 0;
    max-width: 1158px;
    width: 100%;
    margin: 0 auto;
    box-sizing: border-box;
  }

  .header-content {
    width: 100%;
    gap: 8px;
    align-items: center;
    /* 左 logo / 右操作按钮分居两端，避免与绝对居中的彩种切换 TabSwitcher 重叠 */
    justify-content: space-between;
    padding: 12px 8px;
    box-sizing: border-box;
  }

  .logo-area {
    flex-shrink: 0;
    margin-left: 4px;
  }

  .logo-icon {
    width: 28px;
    height: 28px;
  }

  .logo-svg {
    width: 16px;
    height: 22px;
    font-size: 14px;
  }

  .logo-spacer {
    width: 4px;
  }

  .logo-text {
    font-size: 16px;
    max-width: 80px;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .history-btn {
    width: 32px;
    height: 32px;
    flex-shrink: 0;
  }

  .history-icon-svg {
    width: 16px;
    height: 16px;
  }

}/* 平板适配 */
@media screen and (min-width: 768px) {

  .header-inner {
    padding: 0 32px;
    max-width: 1158px;
    margin: 0 auto;
    width: 100%;
    box-sizing: border-box;
  }

  .header-content {
    padding: 12px 0;
    justify-content: space-between;
  }

}/* 桌面端适配 */
@media screen and (min-width: 1024px) {

  .home-header {
    padding: 10px 0;
  }

  .header-inner {
    padding: 0 48px;
    max-width: 1158px;
    margin: 0 auto;
    width: 100%;
    box-sizing: border-box;
  }

  .header-content {
    padding: 12px 0;
  }

  .logo-icon {
    width: 24px;
    height: 24px;
  }

  .logo-svg {
    width: 14px;
    height: 18px;
    font-size: 14px;
  }

  .logo-spacer {
    width: 8px;
  }

  .logo-text {
    font-size: 18px;
  }

  .history-btn {
    width: 32px;
    height: 32px;
  }

  .history-icon-svg {
    width: 18px;
    height: 18px;
  }

}
</style>
