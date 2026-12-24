<script setup lang="ts">
/**
 * 选号方法图阵 —— 单张图阵的图片徽章渲染器（真图片文件，非内联 SVG 数据图）
 *
 * 消费 public/methods/<id>.png（由原 JADE&INK SVG 数据图栅格化的方形徽章图），
 * 渲染 <img> 徽章 + 辉光，并按 id 挂专属动画类 `md-anim-<id>`
 * （scoped CSS 实现，含 prefers-reduced-motion 降级）。
 *
 * 主题色板沿用 JADE & INK（栅格化图片已内嵌该配色，组件不再持有色板常量）。
 */
defineProps<{ id: string }>()
</script>

<template>
  <div class="method-diagram" :class="`md-anim-${id}`" role="img" :aria-label="`选号方法图阵 #${id}`">
    <div class="md-glow" aria-hidden="true"></div>
    <img
      class="md-emblem"
      :src="`/methods/${id}.png`"
      :alt="`选号方法图阵 #${id}`"
      loading="lazy"
      decoding="async"
    />
  </div>
</template>

<style scoped>
.method-diagram {
  position: relative;
  width: 100%;
  overflow: hidden;
  border-radius: 16px;
}

/* 辉光：径向光晕，位于徽章后方，像八卦那样呼吸 */
.md-glow {
  position: absolute;
  inset: -8%;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    rgba(201, 168, 76, 0.18) 0%,
    rgba(59, 130, 246, 0.07) 52%,
    transparent 72%
  );
  pointer-events: none;
  opacity: 0.7;
  animation: md-glow-pulse 3.4s ease-in-out infinite;
}

@keyframes md-glow-pulse {
  0%,
  100% {
    opacity: 0.55;
    transform: scale(0.96);
  }
  50% {
    opacity: 1;
    transform: scale(1.05);
  }
}

/* 徽章：方形图片，圆角，置于辉光之上 */
.md-emblem {
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: 1 / 1;
  border-radius: 16px;
  object-fit: cover;
  transform-origin: center;
  will-change: transform, opacity;
  box-shadow: 0 0 24px rgba(59, 130, 246, 0.1);
  background: #0a0c15;
}

/* ───────────── 逐 id 专属动画（映射到徽章，静态图上为透明度/位移/旋转） ───────────── */

/* #11 / #15：慢速旋转 */
@keyframes md-spin {
  to {
    transform: rotate(360deg);
  }
}

.md-anim-11 .md-emblem {
  animation: md-spin 48s linear infinite;
}

.md-anim-15 .md-emblem {
  animation: md-spin 64s linear infinite reverse;
}

/* #12：扫光 → 透明度脉冲（静态图退化） */
@keyframes md-cell-pulse {
  0%,
  100% {
    opacity: 0.6;
  }
  50% {
    opacity: 1;
  }
}

.md-anim-12 .md-emblem {
  animation: md-cell-pulse 3.8s ease-in-out infinite;
}

/* #13 / #16：渐次入场（整图缩放淡入） */
@keyframes md-cell-in {
  from {
    opacity: 0;
    transform: scale(0.9);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

.md-anim-13 .md-emblem,
.md-anim-16 .md-emblem {
  animation: md-cell-in 0.7s ease both;
}

/* #14 / #6：脉冲 */
.md-anim-14 .md-emblem {
  animation: md-cell-pulse 2.6s ease-in-out infinite;
}

.md-anim-6 .md-emblem {
  animation: md-cell-pulse 3.4s ease-in-out infinite;
}

/* #17：径向脉冲 */
@keyframes md-radial {
  0%,
  100% {
    transform: scale(0.94);
    opacity: 0.7;
  }
  50% {
    transform: scale(1);
    opacity: 1;
  }
}

.md-anim-17 .md-emblem {
  animation: md-radial 3.2s ease-in-out infinite;
}

/* #23 / #25：描画 → 呼吸（透明度） */
@keyframes md-breathe {
  from {
    opacity: 0.6;
  }
  to {
    opacity: 1;
  }
}

.md-anim-23 .md-emblem {
  animation: md-breathe 6s ease-in-out infinite alternate;
}

.md-anim-25 .md-emblem {
  animation: md-breathe 3.2s ease-in-out infinite alternate;
}

/* #7：自中心向外揭示（位移+淡入） */
@keyframes md-reveal {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.md-anim-7 .md-emblem {
  animation: md-reveal 0.6s ease both;
}

/* #18：箭头脉冲 */
@keyframes md-arrow-pulse {
  0%,
  100% {
    opacity: 0.6;
  }
  50% {
    opacity: 1;
  }
}

.md-anim-18 .md-emblem {
  animation: md-arrow-pulse 2.4s ease-in-out infinite;
}

/* 可访问性：减少动态偏好时停用全部动画 */
@media (prefers-reduced-motion: reduce) {
  .method-diagram,
  .method-diagram * {
    animation: none !important;
    transition: none !important;
  }
  .md-emblem {
    transform: none;
  }
}
</style>
