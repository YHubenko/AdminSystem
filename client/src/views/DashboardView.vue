<script setup>
import { ref, onMounted, computed, watch } from 'vue';
import { useConfirm } from "primevue/useconfirm";
import DataTable from 'primevue/datatable';
import Column from 'primevue/column';
import Tag from 'primevue/tag';
import Dialog from 'primevue/dialog';
import Button from 'primevue/button';
import InputText from 'primevue/inputtext';
import Select from 'primevue/select';
import ConfirmDialog from 'primevue/confirmdialog';
import api from '../services/api';

const confirm = useConfirm();

const processes = ref([]);
const agreements = ref([]);
const employees = ref([]);
const processEvents = ref([]);
const selectedProcess = ref(null);
const isArchiveMode = ref(false);

const isCreateDialogVisible = ref(false);
const isHistoryDialogVisible = ref(false);

const newProcessTitle = ref('');
const newProcessAgreement = ref(null);
const newProcessStage = ref(null);
const newProcessAssignee = ref(null);

const newEventComment = ref('');
const editingEventId = ref(null);
const editingEventComment = ref('');

const searchQuery = ref('');
const filterStatus = ref(null);

const isErrorDialogVisible = ref(false);
const errorMessage = ref('');
const showError = (msg) => { errorMessage.value = msg; isErrorDialogVisible.value = true; };

const statusFilterOptions = ref([
  { label: 'Створено', value: 'CREATED' },
  { label: 'В роботі', value: 'IN_PROGRESS' },
  { label: 'Виконано', value: 'DONE' }
]);

const activeAgreementsOnly = computed(() => agreements.value.filter(a => !a.isArchived));
const availableStagesForCreation = computed(() => newProcessAgreement.value?.stages || []);

const hasUnfrozenEvents = computed(() => {
  return processEvents.value.some(e => !e.isFrozen && e.status === 'DOCUMENT');
});

watch(newProcessAgreement, () => { newProcessStage.value = null; });

const filteredProcesses = computed(() => {
  return processes.value.filter(p => {
    const matchesArchive = isArchiveMode.value ? p.status === 'ARCHIVED' : p.status !== 'ARCHIVED';
    if (!matchesArchive) return false;
    if (searchQuery.value.trim() && !p.title.toLowerCase().includes(searchQuery.value.toLowerCase())) return false;
    if (filterStatus.value && p.status !== filterStatus.value.value) return false;
    return true;
  });
});

const clearFilters = () => { searchQuery.value = ''; filterStatus.value = null; };

const loadDashboard = async () => {
  try {
    const [pRes, aRes, eRes] = await Promise.all([api.get('/processes'), api.get('/agreements'), api.get('/employees')]);
    processes.value = pRes.data; agreements.value = aRes.data; employees.value = eRes.data;
  } catch (error) { console.error(error); }
};

const fetchEvents = async (processId) => {
  const res = await api.get(`/processes/${processId}/events`);
  processEvents.value = res.data;
};

onMounted(() => { loadDashboard(); });

const onRowSelect = async (event) => {
  selectedProcess.value = event.data;
  await fetchEvents(selectedProcess.value.id);
  isHistoryDialogVisible.value = true;
};

const handleCreateProcess = async () => {
  if (!newProcessTitle.value.trim() || !newProcessStage.value) return;
  try {
    await api.post('/processes', {
      title: newProcessTitle.value, stageId: newProcessStage.value.id,
      assigneeId: newProcessAssignee.value ? newProcessAssignee.value.id : null
    });
    newProcessTitle.value = ''; newProcessAgreement.value = null; newProcessStage.value = null; newProcessAssignee.value = null;
    isCreateDialogVisible.value = false;
    await loadDashboard();
  } catch (err) { showError(err.response?.data?.error || 'Помилка'); }
};

const handleAddEvent = async () => {
  if (!newEventComment.value.trim()) return;
  try {
    await api.post(`/processes/${selectedProcess.value.id}/events`, { comment: newEventComment.value });
    newEventComment.value = '';
    await fetchEvents(selectedProcess.value.id);
    await loadDashboard();
    selectedProcess.value = processes.value.find(p => p.id === selectedProcess.value.id);
  } catch (error) { console.error(error); }
};

const completeProcess = () => {
  confirm.require({
    message: 'Остаточно завершити цей процес? Це вплине на статус Етапу та Договору.',
    header: 'Підтвердження',
    icon: 'pi pi-exclamation-triangle',
    acceptLabel: 'Так', rejectLabel: 'Ні', acceptClass: 'p-button-success', rejectClass: 'p-button-danger',
    accept: async () => {
      try {
        await api.post(`/processes/${selectedProcess.value.id}/complete`);
        await loadDashboard();
        isHistoryDialogVisible.value = false;
      } catch (err) { showError(err.response?.data?.error || 'Помилка'); }
    }
  });
};

const reopenProcess = () => {
  confirm.require({
    message: 'Повернути процес в роботу? Автоматичне закриття етапів буде скасовано.',
    header: 'Повернення в роботу',
    icon: 'pi pi-info-circle',
    acceptLabel: 'Так', rejectLabel: 'Ні', acceptClass: 'p-button-success', rejectClass: 'p-button-danger',
    accept: async () => {
      try {
        await api.post(`/processes/${selectedProcess.value.id}/reopen`);
        await loadDashboard();
        selectedProcess.value = processes.value.find(p => p.id === selectedProcess.value.id);
        await fetchEvents(selectedProcess.value.id);
      } catch (err) { showError(err.response?.data?.error || 'Помилка'); }
    }
  });
};

const executeEvent = async (eventId) => {
  try { await api.post(`/events/${eventId}/execute`); await fetchEvents(selectedProcess.value.id); }
  catch (err) { showError(err.response?.data?.error); }
};

const cancelEventExecution = async (eventId) => {
  try { await api.post(`/events/${eventId}/cancel`); await fetchEvents(selectedProcess.value.id); }
  catch (err) { showError(err.response?.data?.error); }
};

const startEditEvent = (doc) => { editingEventId.value = doc.id; editingEventComment.value = doc.description; };
const saveEditEvent = async () => {
  try { await api.put(`/events/${editingEventId.value}`, { comment: editingEventComment.value }); editingEventId.value = null; await fetchEvents(selectedProcess.value.id); }
  catch (err) { showError(err.response?.data?.error); }
};

const deleteEvent = (eventId) => {
  confirm.require({
    message: 'Безповоротно вилучити цей документ?', header: 'Видалення', icon: 'pi pi-trash',
    acceptLabel: 'Так', rejectLabel: 'Ні', acceptClass: 'p-button-success', rejectClass: 'p-button-danger',
    accept: async () => {
      try { await api.delete(`/events/${eventId}`); await fetchEvents(selectedProcess.value.id); }
      catch (err) { showError(err.response?.data?.error); }
    }
  });
};

const archiveProcess = (id) => {
  confirm.require({
    message: 'Перенести процес в архів?', header: 'Архівування', icon: 'pi pi-box',
    acceptLabel: 'Так', rejectLabel: 'Ні', acceptClass: 'p-button-success', rejectClass: 'p-button-danger',
    accept: async () => {
      try { await api.delete(`/processes/${id}`); await loadDashboard(); }
      catch (err) { showError(err.response?.data?.error); }
    }
  });
};

const restoreProcess = async (id) => {
  try { await api.post(`/processes/${id}/restore`); await loadDashboard(); }
  catch (err) { showError(err.response?.data?.error); }
};

const getSeverity = (status) => ({ 'DONE': 'success', 'IN_PROGRESS': 'warn', 'CREATED': 'info', 'ARCHIVED': 'danger', 'DOCUMENT': 'secondary' }[status] || 'secondary');
const translateStatus = (status) => ({ 'DONE': 'Виконано', 'IN_PROGRESS': 'В роботі', 'CREATED': 'Створено', 'ARCHIVED': 'В архіві', 'DOCUMENT': 'Документ' }[status] || status);
const formatDate = (d) => d ? new Date(d).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
</script>

<template>
  <div class="dashboard">
    <ConfirmDialog></ConfirmDialog>

    <Dialog v-model:visible="isErrorDialogVisible" modal header="Увага" :style="{ width: '28rem' }">
      <div class="error-modal-content">
        <i class="pi pi-exclamation-triangle text-danger" style="font-size: 2rem"></i>
        <p class="m-0">{{ errorMessage }}</p>
      </div>
      <template #footer>
        <Button label="Зрозуміло" icon="pi pi-check" @click="isErrorDialogVisible = false" autofocus />
      </template>
    </Dialog>

    <div class="dashboard-header">
      <div class="title-block">
        <h2>{{ isArchiveMode ? 'Архів процесів' : 'Головна папка документів' }}</h2>
        <div class="view-toggle-buttons">
          <Button label="Активні" icon="pi pi-bolt" :class="!isArchiveMode ? 'p-button-primary' : 'p-button-text'" @click="isArchiveMode = false" />
          <Button label="Архів" icon="pi pi-box" :class="isArchiveMode ? 'p-button-danger' : 'p-button-text'" @click="isArchiveMode = true" />
        </div>
      </div>
      <Button v-if="!isArchiveMode" label="Новий процес" icon="pi pi-plus" @click="isCreateDialogVisible = true" />
    </div>

    <div class="filter-dashboard-bar">
      <div class="filter-inputs-grid">
        <div class="filter-field-box search-box">
          <i class="pi pi-search search-inline-icon"></i>
          <InputText v-model="searchQuery" placeholder="Пошук за назвою процесу..." class="w-full search-input" />
        </div>
        <div class="filter-field-box">
          <Select v-model="filterStatus" :options="statusFilterOptions" optionLabel="label" placeholder="За статусом" class="w-full" showClear />
        </div>
        <Button v-if="searchQuery || filterStatus" label="Скинути" icon="pi pi-filter-slash" severity="secondary" text @click="clearFilters" />
      </div>
    </div>

    <DataTable :value="filteredProcesses" selectionMode="single" @row-select="onRowSelect" class="interactive-table" tableStyle="min-width: 75rem">
      <Column field="agreementTitle" header="Договір" sortable style="width: 15%"></Column>
      <Column field="stageName" header="Етап" sortable style="width: 15%">
        <template #body="slotProps">{{ slotProps.data.stageName }} <span class="stage-fraction">({{ slotProps.data.currentStageIndex }}/{{ slotProps.data.totalStages }})</span></template>
      </Column>
      <Column field="title" header="Процес" sortable style="width: 20%"></Column>
      <Column field="assigneeName" header="Виконавець" sortable style="width: 10%"></Column>
      <Column field="status" header="Статус" sortable style="width: 10%">
        <template #body="slotProps"><Tag :value="translateStatus(slotProps.data.status)" :severity="getSeverity(slotProps.data.status)" /></template>
      </Column>
      <Column field="createdAt" header="Створено" sortable style="width: 10%">
        <template #body="slotProps">{{ formatDate(slotProps.data.createdAt) }}</template>
      </Column>
      <Column field="executedAt" header="Виконано" sortable style="width: 10%">
        <template #body="slotProps">
          <span v-if="slotProps.data.executedAt" class="text-success font-bold"><i class="pi pi-check-circle mr-1"></i> {{ formatDate(slotProps.data.executedAt) }}</span>
          <span v-else class="text-muted">—</span>
        </template>
      </Column>
      <Column header="Дії" style="width: 5%">
        <template #body="slotProps">
          <Button v-if="!isArchiveMode" icon="pi pi-trash" severity="danger" text rounded @click.stop="archiveProcess(slotProps.data.id)" />
          <Button v-else icon="pi pi-refresh" severity="success" text rounded @click.stop="restoreProcess(slotProps.data.id)" />
        </template>
      </Column>
    </DataTable>

    <Dialog v-model:visible="isCreateDialogVisible" modal header="Новий процес системи" :style="{ width: '32rem' }">
      <div class="form-container">
        <div class="form-field"><label>Оберіть Договір *</label><Select v-model="newProcessAgreement" :options="activeAgreementsOnly" optionLabel="title" class="w-full" /></div>
        <div class="form-field"><label>Оберіть Етап *</label><Select v-model="newProcessStage" :options="availableStagesForCreation" optionLabel="name" class="w-full" :disabled="!newProcessAgreement" /></div>
        <div class="form-field"><label>Назва процесу *</label><InputText v-model="newProcessTitle" /></div>
        <div class="form-field"><label>Виконавець</label><Select v-model="newProcessAssignee" :options="employees" optionLabel="name" class="w-full" showClear /></div>
      </div>
      <template #footer>
        <Button label="Скасувати" icon="pi pi-times" text @click="isCreateDialogVisible = false" />
        <Button label="Зберегти" icon="pi pi-check" @click="handleCreateProcess" :disabled="!newProcessTitle.trim() || !newProcessStage" />
      </template>
    </Dialog>

    <Dialog v-model:visible="isHistoryDialogVisible" modal :header="'Картка Процесу: ' + selectedProcess?.title" :style="{ width: '55rem' }">
      <div class="split-dialog-layout">
        <div class="left-control-panel">
          <div class="event-action-block" :class="{ 'disabled-block': isArchiveMode }">
            <h3>✅ Управління процесом</h3>
            <p class="current-stage-info">Поточний статус: <b><Tag :value="translateStatus(selectedProcess?.status)" :severity="getSeverity(selectedProcess?.status)" /></b></p>

            <template v-if="selectedProcess?.status !== 'DONE' && !isArchiveMode">
              <Button label="Завершити процес" icon="pi pi-check-square" severity="success" class="w-full mt-2" @click="completeProcess" :disabled="hasUnfrozenEvents" />
              <small v-if="hasUnfrozenEvents" class="text-danger mt-1 block">⚠️ Є непроведені документи! Проведіть або видаліть їх перед завершенням.</small>
            </template>
            <template v-else-if="selectedProcess?.status === 'DONE'">
              <p class="text-success font-bold mt-2"><i class="pi pi-lock"></i> Процес завершено.</p>
              <Button label="Повернути в роботу" icon="pi pi-undo" severity="warning" class="w-full mt-2" @click="reopenProcess" />
            </template>
          </div>

          <div class="event-action-block mt-3" :class="{ 'disabled-block': isArchiveMode || selectedProcess?.status === 'DONE' }">
            <h3>📝 Реєстрація нового документа</h3>
            <div class="form-container">
              <div class="form-field"><label>Коментар / Дія *</label><InputText v-model="newEventComment" /></div>
              <Button label="Зареєструвати" icon="pi pi-file-edit" @click="handleAddEvent" :disabled="!newEventComment.trim() || selectedProcess?.status === 'DONE'" />
            </div>
          </div>
        </div>

        <div class="documents-list-panel">
          <h3>📁 Журнал подій (Документів)</h3>
          <div class="documents-scroll-area">
            <div v-if="processEvents.length === 0" class="no-data">Документів немає</div>

            <template v-for="doc in processEvents" :key="doc.id">

              <div v-if="doc.status !== 'DOCUMENT'" class="system-event-message">
                <i class="pi pi-info-circle"></i>
                <div>
                  <span class="system-date">{{ formatDate(doc.createdAt) }}</span>
                  <span class="system-text"><b>Системне повідомлення:</b> {{ doc.description }}</span>
                </div>
              </div>

              <div v-else class="doc-card" :class="{ 'doc-frozen': doc.isFrozen }">
                <div class="doc-header">
                  <Tag :value="translateStatus(doc.status)" :severity="getSeverity(doc.status)" />
                  <span class="doc-date">Створено: {{ formatDate(doc.createdAt) }}</span>
                </div>
                <div class="doc-body">
                  <div v-if="editingEventId === doc.id" class="edit-mode">
                    <InputText v-model="editingEventComment" class="w-full mb-2" autofocus />
                    <div class="edit-actions">
                      <Button icon="pi pi-check" severity="success" text rounded size="small" @click="saveEditEvent" />
                      <Button icon="pi pi-times" severity="secondary" text rounded size="small" @click="editingEventId = null" />
                    </div>
                  </div>
                  <p v-else class="doc-desc">{{ doc.description }}</p>
                </div>
                <div class="doc-footer">
                  <template v-if="doc.isFrozen">
                    <div class="frozen-status"><i class="pi pi-lock"></i> <span>Проведено: {{ formatDate(doc.executedAt) }}</span></div>
                    <Button v-if="!isArchiveMode && selectedProcess?.status !== 'DONE'" label="Скасувати" icon="pi pi-unlock" severity="warning" text size="small" @click="cancelEventExecution(doc.id)" />
                  </template>
                  <template v-else>
                    <div class="open-actions" v-if="!isArchiveMode && selectedProcess?.status !== 'DONE'"><Button label="Провести" icon="pi pi-check-circle" severity="success" size="small" @click="executeEvent(doc.id)" /></div>
                    <div class="modify-actions" v-if="!isArchiveMode && selectedProcess?.status !== 'DONE'">
                      <Button icon="pi pi-pencil" severity="secondary" text rounded @click="startEditEvent(doc)" />
                      <Button icon="pi pi-trash" severity="danger" text rounded @click="deleteEvent(doc.id)" />
                    </div>
                  </template>
                </div>
              </div>

            </template>
          </div>
        </div>
      </div>
      <template #footer><Button label="Закрити" icon="pi pi-times" text @click="isHistoryDialogVisible = false" /></template>
    </Dialog>
  </div>
</template>

<style scoped>
.dashboard-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem; }
.title-block { display: flex; align-items: center; gap: 2rem; }
.view-toggle-buttons { background: var(--p-surface-section); padding: 0.25rem; border-radius: 8px; display: flex; gap: 0.25rem; border: 1px solid var(--p-content-border-color); }
.interactive-table :deep(.p-datatable-tbody > tr) { cursor: pointer; transition: background-color 0.2s; }
.stage-fraction { font-size: 0.85rem; color: var(--p-text-muted-color); font-weight: bold; margin-left: 0.2rem; }
.text-success { color: #10B981; }
.text-danger { color: #EF4444; font-size: 0.85rem; }
.text-muted { color: var(--p-text-muted-color); }
.font-bold { font-weight: bold; }
.block { display: block; }
.mb-2 { margin-bottom: 0.5rem; }
.mt-2 { margin-top: 0.8rem; }
.mt-1 { margin-top: 0.4rem; }
.mt-3 { margin-top: 1.5rem; }
.w-full { width: 100%; }

.filter-dashboard-bar { background: var(--p-surface-card); border: 1px solid var(--p-content-border-color); padding: 1rem; border-radius: 8px; margin-bottom: 1.5rem; }
.filter-inputs-grid { display: flex; flex-wrap: wrap; gap: 1rem; align-items: center; }
.filter-field-box { flex: 1; min-width: 180px; position: relative; }
.search-box { flex: 2; min-width: 250px; }
.search-inline-icon { position: absolute; left: 0.75rem; top: 50%; transform: translateY(-50%); color: var(--p-text-muted-color); z-index: 2; }
.search-input { padding-left: 2.2rem !important; }

.form-container { display: flex; flex-direction: column; gap: 1rem; }
.form-field { display: flex; flex-direction: column; gap: 0.4rem; }
.form-field label { font-weight: 500; font-size: 0.9rem; }
.split-dialog-layout { display: flex; gap: 1.5rem; padding-top: 1rem; }

.left-control-panel { flex: 4; display: flex; flex-direction: column; }
.event-action-block { background: var(--p-surface-section); padding: 1.2rem; border-radius: 8px; border: 1px dashed var(--p-content-border-color); }
.event-action-block h3 { margin-top: 0; margin-bottom: 1rem; font-size: 1.05rem; border-bottom: 1px solid var(--p-content-border-color); padding-bottom: 0.5rem; }
.current-stage-info { margin-top: 0; margin-bottom: 0.8rem; font-size: 0.95rem; color: var(--p-text-color); }

.documents-list-panel { flex: 6; display: flex; flex-direction: column; background: var(--p-surface-section); padding: 1rem; border-radius: 8px; border: 1px solid var(--p-content-border-color); }
.documents-list-panel h3 { margin-top: 0; margin-bottom: 1rem; font-size: 1.1rem; }
.documents-scroll-area { overflow-y: auto; max-height: 520px; display: flex; flex-direction: column; gap: 1rem; padding-right: 0.5rem; }
.no-data { text-align: center; padding: 2rem; color: var(--p-text-muted-color); }

.system-event-message { display: flex; flex-direction: column; align-items: center; justify-content: center; margin: 1.5rem auto; padding: 0.4rem 1rem; background: var(--p-surface-ground); border-radius: 20px; border: 1px dashed var(--p-content-border-color); max-width: 80%; text-align: center; }
.system-date { font-size: 0.75rem; color: var(--p-text-muted-color); margin-bottom: 0.2rem; display: block; }
.system-text { font-size: 0.85rem; color: var(--p-text-color); font-style: italic; opacity: 0.8; }

.doc-card { background: var(--p-surface-card); border: 1px solid var(--p-content-border-color); border-radius: 6px; padding: 1rem; display: flex; flex-direction: column; gap: 0.8rem; transition: all 0.2s; }
.doc-frozen { background: var(--p-surface-hover); opacity: 0.95; border-left: 4px solid #10B981; }
.doc-header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px dashed var(--p-content-border-color); padding-bottom: 0.5rem; }
.doc-date { font-size: 0.8rem; color: var(--p-text-muted-color); }
.doc-body { font-size: 0.95rem; color: var(--p-text-color); line-height: 1.4; }
.doc-desc { margin: 0; }
.edit-mode { display: flex; flex-direction: column; }
.edit-actions { display: flex; justify-content: flex-end; gap: 0.5rem; }
.doc-footer { display: flex; justify-content: space-between; align-items: center; padding-top: 0.5rem; }
.frozen-status { display: flex; align-items: center; gap: 0.5rem; color: #10B981; font-weight: 600; font-size: 0.85rem; }
.open-actions { flex: 1; }
.modify-actions { display: flex; gap: 0.2rem; }

.error-modal-content { display: flex; align-items: center; gap: 1rem; }
.m-0 { margin: 0; }
</style>
