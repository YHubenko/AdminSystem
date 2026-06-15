<template>
  <div class="admin-app-layout">
    <header class="app-header">
      <div class="logo-area">
        <i class="pi pi-server logo-icon"></i>
        <h1>Система <span>адміністрування</span></h1>
      </div>

      <nav class="app-nav">
        <router-link to="/agreements" class="nav-btn"><i class="pi pi-folder"></i> Реєстр договорів</router-link>
        <router-link to="/" class="nav-btn"><i class="pi pi-list"></i> Папка документів</router-link>
        <router-link to="/directories" class="nav-btn"><i class="pi pi-book"></i> Довідники</router-link>
        <router-link to="/reports" class="nav-btn"><i class="pi pi-chart-bar"></i> Звітність</router-link>
      </nav>
    </header>

    <main class="app-main-content">
      <router-view></router-view>
    </main>
  </div>
</template>

<style>
body { margin: 0; font-family: var(--font-family, sans-serif); background-color: var(--p-surface-ground, #121212); color: var(--p-text-color, #ffffff); }
.admin-app-layout { display: flex; flex-direction: column; min-height: 100vh; }
.app-header { display: flex; justify-content: space-between; align-items: center; padding: 1rem 2rem; background-color: var(--p-surface-card, #1e1e1e); border-bottom: 1px solid var(--p-content-border-color, #3f3f46); }
.logo-area { display: flex; align-items: center; gap: 0.8rem; }
.logo-icon { font-size: 1.8rem; color: var(--p-primary-color, #10b981); }
.logo-area h1 { margin: 0; font-size: 1.3rem; letter-spacing: 0.5px; font-weight: 700; color: #fff; }
.logo-area h1 span { color: var(--p-primary-color, #10b981); font-weight: 400; }
.app-nav { display: flex; gap: 1rem; }
.nav-btn { display: flex; align-items: center; gap: 0.5rem; padding: 0.6rem 1.2rem; text-decoration: none; color: var(--p-text-muted-color, #a1a1aa); font-weight: 500; border-radius: 6px; transition: all 0.2s; }
.nav-btn:hover { background-color: var(--p-surface-hover, #27272a); color: #fff; }
.nav-btn.router-link-exact-active { background-color: var(--p-primary-color, #10b981); color: var(--p-primary-contrast-color, #fff); }
.app-main-content { padding: 2rem; flex: 1; max-width: 1600px; margin: 0 auto; width: 100%; }

/* ГЛОБАЛЬНІ СТИЛІ ConfirmDialog */
.p-confirm-dialog .p-dialog-footer { display: flex !important; gap: 1rem !important; padding-top: 0.5rem !important; }
.p-confirm-dialog .p-dialog-footer .p-button { flex: 1 !important; justify-content: center !important; margin: 0 !important; }

/* ГЛОБАЛЬНІ СТИЛІ ШАПКИ ТАБЛИЦЬ */
.p-datatable .p-datatable-thead > tr > th {
  background-color: var(--p-surface-section, #27272a) !important;
  color: var(--p-primary-color, #10b981) !important;
  font-weight: 700 !important;
  text-transform: uppercase;
  font-size: 0.85rem;
  letter-spacing: 0.5px;
  padding: 1rem 0.5rem !important;
  border-bottom: 2px solid var(--p-content-border-color, #3f3f46) !important;
}
</style>
