import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router'
import { initActiveMethod } from './composables/useMethodPanel'
import './assets/styles/main.css'
import './assets/styles/liquid-glass.css'
import { liquidGlass } from './directives/liquidGlass'

// 应用启动即恢复面板持久化的启用方法，避免整页刷新（如面板顶栏 <a href="/">）后丢失。
initActiveMethod()

const app = createApp(App)
app.use(router)
app.directive('lg', liquidGlass)
app.mount('#app')
