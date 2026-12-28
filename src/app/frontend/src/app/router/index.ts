import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { INDUSTRIAL_HUD_TOKENS, applyTwinThemeToDom } from '@reservoirtwin/twin-ui'

export function createAppRoutes(extraRoutes: RouteRecordRaw[] = []): RouteRecordRaw[] {
  return [
    {
      path: '/',
      redirect: '/overview',
    },
    {
      path: '/overview',
      name: 'basin-overview',
      component: () => import('@/views/BasinOverviewView.vue'),
      meta: {
        title: '流域综合态势 | 水库流域数字孪生系统',
      },
    },
    {
      path: '/reservoir/:reservoirId',
      name: 'reservoir-twin',
      component: () => import('@/views/ReservoirEntry.vue'),
      meta: {
        title: '单体水库数字孪生 | 水库流域数字孪生系统',
      },
    },
    ...extraRoutes,
    {
      path: '/:pathMatch(.*)*',
      redirect: '/overview',
    },
  ]
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: createAppRoutes(),
})

router.beforeEach(() => {
  applyTwinThemeToDom(INDUSTRIAL_HUD_TOKENS, 'comfortable')
})

router.afterEach((to) => {
  if (typeof document !== 'undefined' && typeof to.meta?.title === 'string') {
    document.title = to.meta.title
  }
})

export default router
