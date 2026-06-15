<script setup>
import { ref, onMounted, computed } from 'vue';
import DataTable from 'primevue/datatable';
import Column from 'primevue/column';
import ProgressBar from 'primevue/progressbar';
import Card from 'primevue/card';
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import Tag from 'primevue/tag';
import InputText from 'primevue/inputtext';
import api from '../services/api';

const agreements = ref([]);
const isAuditDialogVisible = ref(false);
const selectedAgreementName = ref('');
const auditLogData = ref([]);
const auditSearchQuery = ref('');

const loadData = async () => {
  try {
    const response = await api.get('/agreements');
    agreements.value = response.data;
  } catch (error) { console.error(error); }
};

onMounted(() => { loadData(); });

const totalAgreements = computed(() => agreements.value.length);
const completedAgreements = computed(() => agreements.value.filter(a => a.executedAt !== null).length);
const activeAgreements = computed(() => agreements.value.filter(a => a.executedAt === null && !a.isArchived).length);

const tableData = computed(() => {
  return agreements.value.map(agr => {
    let totalProcesses = 0, completedProcesses = 0;

    agr.stages.forEach(stage => {
      totalProcesses += stage.processes.length;
      completedProcesses += stage.processes.filter(p => p.status === 'DONE').length;
    });

    const progress = totalProcesses === 0 ? 0 : Math.round((completedProcesses / totalProcesses) * 100);

    return {
      id: agr.id,
      clientName: agr.client?.name || '—',
      title: agr.title,
      status: agr.executedAt ? 'Завершено' : (agr.isArchived ? 'В архіві' : 'Активний'),
      progress,
      stagesInfo: `${agr.stages.length} етап(ів)`,
      processesInfo: `${completedProcesses} / ${totalProcesses}`
    };
  });
});

const openAuditLog = async (agreementId, agreementTitle) => {
  selectedAgreementName.value = agreementTitle;
  auditSearchQuery.value = '';
  try {
    const response = await api.get(`/agreements/${agreementId}/audit`);
    auditLogData.value = response.data;
    isAuditDialogVisible.value = true;
  } catch (error) { console.error(error); }
};

const filteredAuditLog = computed(() => {
  if (!auditSearchQuery.value.trim()) return auditLogData.value;
  const q = auditSearchQuery.value.toLowerCase();
  return auditLogData.value.filter(item =>
    item.processTitle.toLowerCase().includes(q) ||
    item.comment.toLowerCase().includes(q)
  );
});

const formatDate = (d) => d ? new Date(d).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
</script>

<template>
  <div class="reports-page">
    <h2 class="mb-4">Звітна аналітика</h2>

    <div class="kpi-grid">
      <Card class="kpi-card bg-primary"><template #content><div class="kpi-content"><div class="kpi-text"><span class="kpi-title">Всього договорів</span><h3 class="kpi-value">{{ totalAgreements }}</h3></div><i class="pi pi-folder kpi-icon"></i></div></template></Card>
      <Card class="kpi-card bg-success"><template #content><div class="kpi-content"><div class="kpi-text"><span class="kpi-title">Успішно завершено</span><h3 class="kpi-value">{{ completedAgreements }}</h3></div><i class="pi pi-check-circle kpi-icon"></i></div></template></Card>
      <Card class="kpi-card bg-warning"><template #content><div class="kpi-content"><div class="kpi-text"><span class="kpi-title">Зараз в роботі</span><h3 class="kpi-value">{{ activeAgreements }}</h3></div><i class="pi pi-spin pi-cog kpi-icon"></i></div></template></Card>
    </div>

    <div class="report-table-wrapper">
      <h3 class="mt-4 mb-3">Деталізація по договорах</h3>
      <DataTable :value="tableData" class="p-datatable-sm" tableStyle="min-width: 60rem">
        <Column field="clientName" header="Контрагент" sortable></Column>
        <Column field="title" header="Назва договору" sortable style="width: 25%"></Column>
        <Column field="status" header="Статус" sortable></Column>
        <Column header="Прогрес процесів">
          <template #body="slotProps">
            <div class="progress-cell">
              <span>{{ slotProps.data.processesInfo }}</span>
              <ProgressBar :value="slotProps.data.progress" :showValue="false" class="custom-progress" />
              <span class="progress-percent">{{ slotProps.data.progress }}%</span>
            </div>
          </template>
        </Column>
        <Column field="stagesInfo" header="Структура"></Column>
        <Column header="Дії" style="width: 8rem; text-align: center">
          <template #body="slotProps">
            <Button label="Журнал" icon="pi pi-list" size="small" severity="secondary" @click="openAuditLog(slotProps.data.id, slotProps.data.title)" />
          </template>
        </Column>
      </DataTable>
    </div>

    <Dialog v-model:visible="isAuditDialogVisible" modal :header="'Детальний журнал: ' + selectedAgreementName" :style="{ width: '80rem' }">
      <div class="search-toolbar">
                <span class="p-input-icon-left w-full sm:w-auto">
                    <i class="pi pi-search search-icon" />
                    <InputText v-model="auditSearchQuery" placeholder="Швидкий пошук по назві процесу або коментарю..." class="w-full" />
                </span>
      </div>

      <DataTable :value="filteredAuditLog" rowGroupMode="subheader" groupRowsBy="stageName" class="p-datatable-sm audit-table" scrollable scrollHeight="500px">
        <template #groupheader="slotProps">
          <div class="stage-group-header">
            <i class="pi pi-folder-open"></i> Етап: {{ slotProps.data.stageName }}
          </div>
        </template>
        <Column field="createdAt" header="Час створення" style="width: 15%">
          <template #body="slotProps">{{ formatDate(slotProps.data.createdAt) }}</template>
        </Column>
        <Column field="processTitle" header="Процес" style="width: 25%"></Column>
        <Column field="assignee" header="Виконавець" style="width: 15%"></Column>

        <Column field="comment" header="Опис документа / Подія" style="width: 30%">
          <template #body="slotProps">
            <div v-if="slotProps.data.eventType !== 'DOCUMENT'" class="system-log-entry">
              <i class="pi pi-info-circle"></i> <span>{{ slotProps.data.comment }}</span>
            </div>
            <span v-else>{{ slotProps.data.comment }}</span>
          </template>
        </Column>

        <Column field="isFrozen" header="Проведено" style="width: 15%">
          <template #body="slotProps">
            <Tag v-if="slotProps.data.isFrozen" icon="pi pi-lock" severity="success" :value="formatDate(slotProps.data.executedAt)"></Tag>
            <span v-else class="text-muted">Відкрито</span>
          </template>
        </Column>
      </DataTable>
      <template #footer>
        <Button label="Закрити" icon="pi pi-times" text @click="isAuditDialogVisible = false" />
      </template>
    </Dialog>
  </div>
</template>

<style scoped>
.mb-4 { margin-bottom: 1.5rem; }
.mt-4 { margin-top: 1.5rem; }
.mb-3 { margin-bottom: 1rem; }
.text-muted { color: var(--p-text-muted-color); }
.w-full { width: 100%; }

.kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 1.5rem; margin-bottom: 2rem; }
.kpi-card { border: none; border-radius: 12px; color: #fff; }
.bg-primary { background: linear-gradient(135deg, #3B82F6 0%, #2563EB 100%); }
.bg-success { background: linear-gradient(135deg, #10B981 0%, #059669 100%); }
.bg-warning { background: linear-gradient(135deg, #F59E0B 0%, #D97706 100%); }
.kpi-content { display: flex; justify-content: space-between; align-items: center; padding: 0.5rem; }
.kpi-title { font-size: 0.9rem; opacity: 0.9; text-transform: uppercase; letter-spacing: 0.5px; }
.kpi-value { font-size: 2.5rem; margin: 0.5rem 0 0 0; font-weight: 700; }
.kpi-icon { font-size: 3rem; opacity: 0.3; }

.report-table-wrapper { background: var(--p-surface-card); border: 1px solid var(--p-content-border-color); padding: 1.5rem; border-radius: 12px; }
.progress-cell { display: flex; align-items: center; gap: 1rem; }
.custom-progress { flex: 1; height: 8px; border-radius: 4px; }
.progress-percent { font-weight: bold; width: 40px; text-align: right; }

.search-toolbar { margin-bottom: 1rem; display: flex; position: relative; }
.search-icon { position: absolute; left: 0.8rem; top: 50%; transform: translateY(-50%); color: var(--p-text-muted-color); }
.search-toolbar input { padding-left: 2.2rem; }

.stage-group-header { display: flex; align-items: center; gap: 0.5rem; font-weight: bold; font-size: 1.05rem; color: var(--p-primary-color); padding: 0.5rem 0; }
.audit-table :deep(.p-rowgroup-header) { background-color: var(--p-surface-section) !important; border-top: 1px solid var(--p-content-border-color); }

.system-log-entry { display: flex; align-items: flex-start; gap: 0.5rem; color: var(--p-text-muted-color); font-style: italic; font-size: 0.9rem; }
.system-log-entry i { margin-top: 0.15rem; }
</style>
