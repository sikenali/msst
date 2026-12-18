<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue'

interface Props {
  theme?: 'ssq' | 'dlt'
  spinning?: boolean
  notes?: number
}

const props = withDefaults(defineProps<Props>(), {
  theme: 'ssq',
  spinning: false,
  notes: 1
})

const now = ref(new Date())
let timer: number | undefined

onMounted(() => {
  timer = window.setInterval(() => { now.value = new Date() }, 60000)
})

onUnmounted(() => {
  if (timer) clearInterval(timer)
})

const SHICHEN = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥']

function getShichenIndex(date: Date): number {
  const hour = date.getHours()
  return Math.floor((hour + 1) / 2) % 12
}

const currentShichen = computed(() => SHICHEN[getShichenIndex(now.value)])

const themeColors = computed(() => ({
  ssq: {
    ring: '#92400E',
    trigram: '#D97706',
    glow: 'rgba(217, 119, 6, 0.12)',
    text: '#92400E',
  },
  dlt: {
    ring: '#92400E',
    trigram: '#1D4ED8',
    glow: 'rgba(59, 130, 246, 0.12)',
    text: '#1E40AF',
  }
}[props.theme]))

const slogan = computed(() => props.theme === 'ssq' ? '🎉 恭喜发财 · 好运连连 🎉' : '🎊 吉星高照 · 鸿运当头 🎊')

const tc = computed(() => themeColors.value)

const spinDuration = computed(() => {
  const notes = props.notes
  let baseDuration = 0
  let extraPerNote = 0
  const maxDuration = 25

  if (notes <= 5) {
    baseDuration = 1.5
    extraPerNote = 0.2
  } else if (notes <= 10) {
    baseDuration = 6
    extraPerNote = 0.8
  } else {
    baseDuration = 8
    extraPerNote = 1
  }

  let duration = baseDuration + (notes - 1) * extraPerNote

  if (notes > 0 && notes % 5 === 0) {
    duration += 1
  }

  return Math.min(duration, maxDuration)
})

const spinRotations = computed(() => {
  const notes = props.notes
  let baseRotations = 0
  let extraPerNote = 0
  const maxRotations = 10

  if (notes <= 5) {
    baseRotations = 1
    extraPerNote = 0.15
  } else if (notes <= 10) {
    baseRotations = 3
    extraPerNote = 0.5
  } else {
    baseRotations = 4
    extraPerNote = 0.6
  }

  let rotations = baseRotations + (notes - 1) * extraPerNote

  if (notes > 0 && notes % 5 === 0) {
    rotations += 1
  }

  return Math.min(rotations, maxRotations)
})

const trigrams = [
  { name: '乾', angle: 0, lines: [true, true, true] },
  { name: '兑', angle: 45, lines: [true, true, false] },
  { name: '离', angle: 90, lines: [true, false, true] },
  { name: '震', angle: 135, lines: [true, false, false] },
  { name: '巽', angle: 180, lines: [false, true, true] },
  { name: '坎', angle: 225, lines: [false, true, false] },
  { name: '艮', angle: 270, lines: [false, false, true] },
  { name: '坤', angle: 315, lines: [false, false, false] },
]

// 外围祥云环：8 朵黑白相间，绕半径 138 均匀分布，偏移 22.5° 恰好嵌在两卦之间
const cloudRing = Array.from({ length: 8 }, (_, i) => {
  const angle = (i / 8) * Math.PI * 2 + Math.PI / 8
  const R = 138
  return {
    x: 140 + Math.cos(angle) * R,
    y: 140 + Math.sin(angle) * R,
    rot: (i / 8) * 360 + 90,
    black: i % 2 === 0,
  }
})

// 祥云主体（饱满云朵）
const CLOUD_PUFF = 'M -11 6 Q -15 6 -15 2 Q -15 -2 -11 -2 Q -10 -8 -2 -8 Q 5 -8 6 -3 Q 12 -4 13 2 Q 14 7 7 7 Q 5 11 -1 11 Q -8 11 -8 6 Z'
// 祥云内卷（螺旋）
const CLOUD_CURL = 'M -1 2 C 2 -1, 6 -1, 6 2 C 6 4, 3 4, 3 2'
// 中心云涡螺旋
const SPIRAL_CURL = 'M 0 0 C 5 -6, 13 -6, 14 0 C 15 6, 9 8, 6 4 C 4 1, 6 -3, 9 -2'
</script>

<template>
  <div class="bagua-container">
    <div class="bagua-3d">
      <div
        class="bagua-tilt"
        :class="{ 'bagua-spinning': spinning }"
        :style="{
          '--spin-duration': spinDuration + 's',
          '--spin-rotations': spinRotations
        }"
      >
        <div class="bagua-glow" :style="{ background: `radial-gradient(circle, ${tc.glow} 0%, transparent 70%)` }"></div>

        <div class="bagua-spinner">
          <svg class="bagua-svg" viewBox="0 0 280 280" xmlns="http://www.w3.org/2000/svg" :style="{ '--glow-color': tc.glow }">
            <defs>
              <clipPath id="bagua-clip">
                <circle cx="140" cy="140" r="155" />
              </clipPath>
            </defs>

            <g class="bagua-inner" clip-path="url(#bagua-clip)">
              <!-- 太极云涡中心：黑圆 + 白鱼 + 双点 + 双涡 -->
              <circle cx="140" cy="140" r="100" fill="#000000" />
              <path d="M 140 40 A 100 100 0 0 0 140 240 A 50 50 0 0 1 140 140 A 50 50 0 0 0 140 40 Z" fill="#FFFFFF" />
              <circle cx="140" cy="90" r="12" fill="#000000" />
              <circle cx="140" cy="190" r="12" fill="#FFFFFF" />
              <!-- 鱼头云涡（白鱼上黑涡 / 黑鱼上白涡） -->
              <path :d="SPIRAL_CURL" fill="none" stroke="#1a1208" stroke-width="2.6" stroke-linecap="round" transform="translate(164,96) rotate(18)" />
              <path :d="SPIRAL_CURL" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" transform="translate(116,184) rotate(198)" />

              <g :stroke="tc.trigram" stroke-width="3.5" stroke-linecap="round" fill="none">
                <g v-for="tg in trigrams" :key="tg.name" :transform="`rotate(${tg.angle}, 140, 140)`">
                  <template v-if="tg.lines[2]">
                    <line x1="116" y1="18" x2="164" y2="18" />
                  </template>
                  <template v-else>
                    <line x1="116" y1="18" x2="130" y2="18" />
                    <line x1="150" y1="18" x2="164" y2="18" />
                  </template>
                  <template v-if="tg.lines[1]">
                    <line x1="116" y1="26" x2="164" y2="26" />
                  </template>
                  <template v-else>
                    <line x1="116" y1="26" x2="130" y2="26" />
                    <line x1="150" y1="26" x2="164" y2="26" />
                  </template>
                  <template v-if="tg.lines[0]">
                    <line x1="116" y1="34" x2="164" y2="34" />
                  </template>
                  <template v-else>
                    <line x1="116" y1="34" x2="130" y2="34" />
                    <line x1="150" y1="34" x2="164" y2="34" />
                  </template>
                </g>
              </g>
            </g>
          </svg>

          <!-- 外围黑白祥云环（前置 3D 视差层，待机持续漂移） -->
          <svg class="cloud-ring" viewBox="0 0 280 280" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <defs>
              <clipPath id="ring-clip">
                <circle cx="140" cy="140" r="152" />
              </clipPath>
            </defs>
            <g clip-path="url(#ring-clip)">
              <g
                v-for="(c, i) in cloudRing"
                :key="i"
                :transform="`translate(${c.x},${c.y}) rotate(${c.rot}) scale(0.88)`"
              >
                <path :d="CLOUD_PUFF" :fill="c.black ? '#2b2016' : '#ffffff'" />
                <path
                  :d="CLOUD_CURL"
                  fill="none"
                  :stroke="c.black ? '#f3e7cf' : 'rgba(43,32,22,0.45)'"
                  stroke-width="1.7"
                  stroke-linecap="round"
                />
              </g>
            </g>
          </svg>
        </div>
      </div>
    </div>

    <div class="shichen-tip">
      <span class="shichen-icon">⏰</span>
      <span>当前时辰：{{ currentShichen }}时</span>
    </div>

    <p class="bagua-slogan" :style="{ color: tc.text, opacity: spinning ? '0.5' : '1' }">
      {{ spinning ? '天机不可泄露，推背图推算中...' : slogan }}
    </p>
  </div>
</template>

<style scoped>
.bagua-container {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 24px 24px;
}

/* 3D 视场 */
.bagua-3d {
  perspective: 700px;
}

/* 立体倾斜层：静止时以 3/4 视角呈现 */
.bagua-tilt {
  position: relative;
  width: 220px;
  height: 220px;
  transform: rotateX(10deg) rotateY(-6deg);
  transform-style: preserve-3d;
  transition: transform 2s cubic-bezier(0.4, 0, 0.2, 1);
}

.bagua-glow {
  position: absolute;
  inset: 0;
  border-radius: 9999px;
  transform: translateZ(-40px);
}

/* 旋转层：一次性仪式旋转 */
.bagua-spinner {
  position: absolute;
  inset: 0;
  transform-style: preserve-3d;
  transform-origin: 50% 50%;
  transition: transform 2s cubic-bezier(0.4, 0, 0.2, 1);
}

.bagua-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border-radius: 50%;
}

.bagua-inner {
  transform-origin: 140px 140px;
}

.bagua-spinning .bagua-spinner {
  animation: bagua-spin var(--spin-duration, 8s) cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
}

@keyframes bagua-spin {
  0% { transform: rotate(0deg); filter: drop-shadow(0 0 0px transparent); }
  30% { filter: drop-shadow(0 0 15px var(--glow-color, #F59E0B)); }
  100% { transform: rotate(calc(var(--spin-rotations, 3) * 360deg)) scale(1.1); filter: drop-shadow(0 0 25px var(--glow-color, #F59E0B)); }
}

.bagua-glow {
  animation: bagua-glow-pulse 2s ease-in-out forwards;
}

@keyframes bagua-glow-pulse {
  0% { opacity: 0.3; transform: translateZ(-40px) scale(0.9); }
  50% { opacity: 1; transform: translateZ(-40px) scale(1.2); }
  100% { opacity: 0.8; transform: translateZ(-40px) scale(1.3); }
}

/* 外围祥云环：前置 + 待机持续漂移 */
.cloud-ring {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  animation: cloud-drift 60s linear infinite;
}

@keyframes cloud-drift {
  from { transform: translateZ(40px) rotate(0deg); }
  to { transform: translateZ(40px) rotate(360deg); }
}

.shichen-tip {
  margin-top: 24px;
  font-size: 13px;
  color: #B45309;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  position: relative;
  z-index: 10;
  background: rgba(255, 251, 235, 0.8);
  padding: 4px 8px;
  border-radius: 12px;
  backdrop-filter: blur(2px);
}

.bagua-slogan {
  font-size: 16px;
  font-weight: 600;
  text-align: center;
  margin-top: 12px;
  font-family: 'SourceHanSans-SemiBold';
  transition: all 0.3s;
}

@media screen and (max-width: 767px) {
  .bagua-container {
    padding: 24px 16px 16px;
  }

  .bagua-tilt {
    width: 180px;
    height: 180px;
  }
}

/* 减弱动效：关闭旋转/漂移/倾斜/辉光 */
@media (prefers-reduced-motion: reduce) {
  .bagua-spinner,
  .cloud-ring,
  .bagua-glow {
    animation: none !important;
    transition: none !important;
  }
  .bagua-tilt {
    transform: none;
  }
}
</style>
