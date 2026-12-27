import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router'
import { initActiveMethod } from './composables/useMethodPanel'
import { fetchHistoryData } from './composables/useHistoryData'
import './assets/styles/main.css'
import './assets/styles/liquid-glass.css'
import { liquidGlass } from './directives/liquidGlass'

// 应用启动即恢复面板持久化的启用方法，避免整页刷新（如面板顶栏 <a href="/">）后丢失。
initActiveMethod()

// 预热历史数据：初始化界面「无选择默认按历史推荐」与历史趋势/每日一荐/图阵秘术都依赖它；
// 本地有 1h 缓存则秒回，无缓存再走网络，失败由 useHistoryData 内部兜底到内置最近 50 期。
void fetchHistoryData('ssq')
void fetchHistoryData('dlt')

const app = createApp(App)
app.use(router)
app.directive('lg', liquidGlass)
app.mount('#app')
