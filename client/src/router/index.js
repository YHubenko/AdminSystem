import { createRouter, createWebHistory } from 'vue-router'
import DashboardView from '../views/DashboardView.vue'
import AgreementsView from '../views/AgreementsView.vue'
import ReportsView from '../views/ReportsView.vue'
import DirectoriesView from '../views/DirectoriesView.vue'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'dashboard',
      component: DashboardView
    },
    {
      path: '/agreements',
      name: 'agreements',
      component: AgreementsView
    },
    {
      path: '/reports',
      name: 'reports',
      component: ReportsView
    },
    {
      path: '/directories',
      name: 'directories',
      component: DirectoriesView
    }
  ]
})

export default router
