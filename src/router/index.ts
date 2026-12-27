import { createRouter, createWebHistory } from 'vue-router'
import HomePage from '@/views/HomePage.vue'
import ResultPageRoute from '@/views/ResultPageRoute.vue'
import RuleAnalysis from '@/views/RuleAnalysis.vue'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomePage,
    },
    {
      path: '/result',
      name: 'result',
      component: ResultPageRoute,
    },
    {
      path: '/analysis',
      name: 'analysis',
      component: RuleAnalysis,
    },
    {
      path: '/diagrams',
      name: 'diagrams',
      component: () => import('@/views/MethodDiagrams.vue'),
    },
    {
      path: '/method-panel',
      name: 'method-panel',
      component: () => import('@/views/MethodPanel.vue'),
      meta: { title: '选号方法面板' },
    },
  ],
})
