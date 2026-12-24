<script setup lang="ts">
/**
 * 三功能页统一布局（历史趋势 / 每日一荐 / 图阵秘术）。
 * 语义：
 *  - left   ：左侧类型/方法选择列（通高）
 *  - graphic：右上图形区（遗漏走势 / 推荐号码球 / 阵图）
 *  - desc   ：图下规则文字说明
 *  - footer ：底部开关按钮通栏（展开收起 / 切换视图 / 期数切换）
 */
defineSlots<{
  left: () => unknown
  graphic: () => unknown
  desc: () => unknown
  footer: () => unknown
}>()
</script>

<template>
  <div class="fpl">
    <aside class="fpl-left">
      <slot name="left" />
    </aside>
    <section class="fpl-graphic">
      <slot name="graphic" />
    </section>
    <section class="fpl-desc">
      <slot name="desc" />
    </section>
    <footer class="fpl-footer">
      <slot name="footer" />
    </footer>
  </div>
</template>

<style scoped>.fpl {

  display: grid;
  grid-template-columns: 200px 1fr;
  grid-template-rows: 1fr auto;
  grid-template-areas:
    'left graphic'
    'left desc'
    'footer footer';
  gap: 12px;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  background: var(--glass-bg, rgba(20, 16, 12, 0.9));
  border: 1px solid var(--glass-border, rgba(255, 255, 255, 0.12));
  border-radius: 16px;
  color: var(--glass-text, #f5f2ee);
  overflow: hidden;

}.fpl-left {

  grid-area: left;
  min-height: 0;
  overflow-y: auto;
  padding: 12px;
  border-right: 1px solid var(--glass-divider, rgba(255, 255, 255, 0.08));
  overscroll-behavior: contain;

}.fpl-graphic {

  grid-area: graphic;
  min-height: 0;
  min-width: 0;
  overflow: auto;
  padding: 12px 12px 0;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  overscroll-behavior: contain;

}.fpl-desc {

  grid-area: desc;
  min-height: 0;
  overflow-y: auto;
  padding: 8px 12px;
  font-size: 14px;
  line-height: 1.7;
  color: var(--glass-text-muted, rgba(245, 242, 238, 0.75));
  border-top: 1px solid var(--glass-divider, rgba(255, 255, 255, 0.08));
  overscroll-behavior: contain;

}.fpl-footer {

  grid-area: footer;
  padding: 10px 12px;
  border-top: 1px solid var(--glass-divider, rgba(255, 255, 255, 0.08));
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;

}@media (max-width: 640px) {
.fpl {

    grid-template-columns: 1fr;
    grid-template-rows: auto 1fr auto auto;
    grid-template-areas:
      'left'
      'graphic'
      'desc'
      'footer';
  
}.fpl-left {

    border-right: none;
    border-bottom: 1px solid var(--glass-divider, rgba(255, 255, 255, 0.08));
    overflow-x: auto;
  
}

}
</style>
