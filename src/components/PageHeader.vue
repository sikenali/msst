<script setup lang="ts">
import { RiMoneyCnyCircleFill, RiSunLine, RiMoonLine, RiInformationLine } from '@remixicon/vue'
import { useTheme } from '@/composables/useTheme'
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

const { themeMode, toggle } = useTheme()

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
        <!-- Logo区域 -->
        <div class="logo-area" style="cursor: pointer;" @click="handleLogoClick">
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
          <!-- 主题切换按钮（深/浅） -->
          <button v-lg.nofocus class="history-btn" @click="toggle" :aria-label="themeMode === 'light' ? '切换到深色主题' : '切换到浅色主题'">
            <RiMoonLine v-if="themeMode === 'light'" class="history-icon-svg" />
            <RiSunLine v-else class="history-icon-svg" />
            <span class="header-tooltip">{{ themeMode === 'light' ? '深色' : '浅色' }}</span>
          </button>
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

<style scoped>
/* 顶部导航栏 - 悬浮透明背景 */
.home-header {
  width: 100%;
  padding: 0;
  margin: 0;
  background: transparent;
  box-shadow: none;
  position: relative;
  z-index: 10;
  top: -12px;
}

.header-inner {
  padding: 0;
  max-width: none;
  margin: 0;
  width: 100%;
}

.header-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  position: relative;
  padding: 10px 0;
}

/* 彩种切换：水平/垂直双居中 */
.header-lottery {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  z-index: 2;
}

/* 极浅分隔线 */
.header-content::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 24px;
  right: 24px;
  height: 1px;
  background: rgba(0, 0, 0, 0.05);
}

.logo-area {
  display: flex;
  align-items: center;
  z-index: 1;
  margin-left: 12px;
}

.logo-icon {
  width: 28px;
  height: 28px;
  border-radius: 9999px;
  background: linear-gradient(180deg, rgba(239,68,68,1) 0%, rgba(245,158,11,1) 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.logo-svg {
  width: 16px;
  height: 20px;
  font-size: 14px;
  color: #FFFFFF;
}

.logo-spacer {
  width: 6px;
}

.logo-text {
  font-size: 16px;
  font-weight: 800;
  line-height: 1.2;
  color: var(--glass-text);
  font-family: 'SourceHanSans-ExtraBold';
  margin: 0;
}

.history-icon-svg {
  width: 18px;
  height: 18px;
  color: #3B82F6;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  position: relative;
  z-index: 1;
}

.history-btn {
  position: relative;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.45), rgba(255, 255, 255, 0.14));
  backdrop-filter: blur(8px) saturate(180%);
  -webkit-backdrop-filter: blur(8px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.4);
  box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.5), inset 0 -1px 1px rgba(255, 255, 255, 0.1), 0 2px 8px rgba(0, 0, 0, 0.06);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
  flex-shrink: 0;
  z-index: 1;
  transition: transform 0.2s ease;
}

.header-tooltip {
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
  font-family: 'SourceHanSans-Medium';
}

.header-tooltip::before {
  content: '';
  position: absolute;
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%);
  border: 5px solid transparent;
  border-bottom-color: rgba(0, 0, 0, 0.75);
}

.history-btn:hover .header-tooltip {
  opacity: 1;
  visibility: visible;
}

.history-btn:hover {
  background: linear-gradient(135deg, rgba(254,243,199,0.9) 0%, rgba(255,251,235,0.95) 50%, rgba(254,243,199,0.9) 100%) !important;
  box-shadow: 0 4px 16px rgba(217, 119, 6, 0.25), 0 2px 8px rgba(217, 119, 6, 0.15) !important;
  border-color: rgba(253, 230, 138, 0.8) !important;
}

/* 移动端适配 */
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
    justify-content: space-around;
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
    font-size: 15px;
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
}

/* 平板适配 */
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
}

/* 桌面端适配 */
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
    font-size: 13px;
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
