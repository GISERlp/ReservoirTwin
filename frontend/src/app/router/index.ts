import { createRouter, createWebHistory, type RouteComponent, type RouteRecordRaw } from 'vue-router'

export function createDevStudioRoute(studioLoader: () => Promise<RouteComponent>): RouteRecordRaw {
  return {
    path: '/dev/twin-ui',
    name: 'twin-ui-studio',
    component: studioLoader,
    meta: {
      title: 'TwinUI Studio (DEV) | ReservoirTwin',
      devOnly: true,
    },
  }
}

export function createDevStudioRoutes(studioLoader: () => Promise<RouteComponent>): RouteRecordRaw[] {
  return [
    createDevStudioRoute(studioLoader),
    {
      path: '/dev/twin-ui/:family/:category?/:component?',
      name: 'twin-ui-studio-detail',
      component: studioLoader,
      meta: {
        title: 'TwinUI Studio (DEV) | ReservoirTwin',
        devOnly: true,
      },
    },
  ]
}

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
        title: '流域综合态势 | ReservoirTwin',
      },
    },
    {
      path: '/reservoir/:reservoirId',
      name: 'reservoir-twin',
      component: () => import('@/views/ReservoirTwinView.vue'),
      meta: {
        title: '单体水库数字孪生 | ReservoirTwin',
      },
    },
    ...extraRoutes,
    {
      path: '/:pathMatch(.*)*',
      redirect: '/overview',
    },
  ]
}

// Static import.meta.env.DEV guard guarantees Rollup completely eliminates playground route & code in production builds.
const appRoutes = createAppRoutes(
  import.meta.env.DEV
    ? createDevStudioRoutes(() => import('@/playground/TwinUiStudioView.vue'))
    : [],
)

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: appRoutes,
})

router.afterEach((to) => {
  if (typeof document !== 'undefined' && typeof to.meta?.title === 'string') {
    document.title = to.meta.title
  }
})

export default router
