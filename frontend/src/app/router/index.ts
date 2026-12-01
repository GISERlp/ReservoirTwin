import { createRouter, createWebHistory, type RouteComponent, type RouteRecordRaw } from 'vue-router'
import { INDUSTRIAL_HUD_TOKENS, applyTwinThemeToDom } from '@twin-ui'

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

function buildRuntimeRoutes(): RouteRecordRaw[] {
  if (import.meta.env.DEV && __APP_RUNTIME_TARGET__ === 'studio') {
    const studioRoutes = createDevStudioRoutes(() => import('@/playground/TwinUiStudioView.vue'))
    return [
      {
        path: '/',
        redirect: '/dev/twin-ui',
      },
      ...studioRoutes,
      {
        path: '/:pathMatch(.*)*',
        redirect: '/dev/twin-ui',
      },
    ]
  }

  // Dedicated app process (--mode app) & production build strictly exclude all Studio routes.
  // Plain `vite` (--mode development / 'combined') mounts both so legacy single-server smoke tests pass.
  if (import.meta.env.DEV && __APP_RUNTIME_TARGET__ === 'combined') {
    return createAppRoutes(createDevStudioRoutes(() => import('@/playground/TwinUiStudioView.vue')))
  }

  return createAppRoutes([])
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: buildRuntimeRoutes(),
})

router.beforeEach((to) => {
  if (!to.meta?.devOnly) {
    applyTwinThemeToDom(INDUSTRIAL_HUD_TOKENS, 'comfortable')
  }
})

router.afterEach((to) => {
  if (typeof document !== 'undefined' && typeof to.meta?.title === 'string') {
    document.title = to.meta.title
  }
})

export default router
