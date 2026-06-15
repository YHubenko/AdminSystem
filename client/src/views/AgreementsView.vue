<script setup>
import { ref, onMounted, computed } from 'vue';
import { useConfirm } from "primevue/useconfirm";
import DataTable from 'primevue/datatable';
import Column from 'primevue/column';
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import InputText from 'primevue/inputtext';
import Select from 'primevue/select';
import ConfirmDialog from 'primevue/confirmdialog';
import api from '../services/api';

const confirm = useConfirm();

const agreements = ref([]);
const clients = ref([]);
const selectedAgreement = ref(null);
const isArchiveMode = ref(false);

const isAgreementDialogVisible = ref(false);
const newAgreementTitle = ref('');
const newAgreementClient = ref(null);
const newAgreementInitialStage = ref('Етап 1');

const inlineStageName = ref('');
const editingStageId = ref(null);
const editingStageName = ref('');

const isErrorDialogVisible = ref(false);
const errorMessage = ref('');
const showError = (msg) => { errorMessage.value = msg; isErrorDialogVisible.value = true; };

const filteredAgreements = computed(() => agreements.value.filter(a => a.isArchived === isArchiveMode.value));

const loadData = async () => {
  try {
    const [agrRes, cliRes] = await Promise.all([api.get('/agreements'), api.get('/clients')]);
    agreements.value = agrRes.data; clients.value = cliRes.data;
    if (selectedAgreement.value) {
      const updated = agreements.value.find(a => a.id === selectedAgreement.value.id);
      selectedAgreement.value = updated && updated.isArchived === isArchiveMode.value ? updated : null;
    }
  } catch (error) { console.error('Помилка завантаження:', error); }
};

onMounted(() => { loadData(); });
const onRowSelect = (event) => { selectedAgreement.value = event.data; };

const handleCreateAgreement = async () => {
  if (!newAgreementTitle.value.trim() || !newAgreementClient.value) return;
  try {
    await api.post('/agreements', { title: newAgreementTitle.value, clientId: newAgreementClient.value.id, initialStageName: newAgreementInitialStage.value });
    newAgreementTitle.value = ''; newAgreementClient.value = null; newAgreementInitialStage.value = 'Етап 1';
    isAgreementDialogVisible.value = false;
    await loadData();
  } catch (err) { showError(err.response?.data?.error || 'Помилка'); }
};

const handleAddInlineStage = async () => {
  if (!inlineStageName.value.trim() || !selectedAgreement.value) return;
  try {
    await api.post('/stages', { name: inlineStageName.value, agreementId: selectedAgreement.value.id });
    inlineStageName.value = '';
    await loadData();
  } catch (err) { showError(err.response?.data?.error || 'Помилка'); }
};

const handleSaveStageName = async () => {
  if (!editingStageName.value.trim()) return;
  try {
    await api.put(`/stages/${editingStageId.value}`, { name: editingStageName.value });
    editingStageId.value = null; editingStageName.value = '';
    await loadData();
  } catch (err) { showError(err.response?.data?.error || 'Помилка'); }
};

const startEditStage = (stage) => { editingStageId.value = stage.id; editingStageName.value = stage.name; };
const cancelEditStage = () => { editingStageId.value = null; editingStageName.value = ''; };

const archiveAgreement = (id) => {
  confirm.require({
    message: 'Перенести цей договір в архів?', header: 'Архівування', icon: 'pi pi-box',
    acceptLabel: 'Так', rejectLabel: 'Ні', acceptClass: 'p-button-success', rejectClass: 'p-button-danger',
    accept: async () => {
      try { await api.delete(`/agreements/${id}`); selectedAgreement.value = null; await loadData(); }
      catch (err) { showError(err.response?.data?.error || 'Помилка'); }
    }
  });
};

const restoreAgreement = async (id) => {
  try { await api.post(`/agreements/${id}/restore`); selectedAgreement.value = null; await loadData(); }
  catch (err) { showError(err.response?.data?.error || 'Помилка'); }
};

const deleteStage = (stageId) => {
  confirm.require({
    message: 'Видалити цей етап безповоротно?', header: 'Видалення етапу', icon: 'pi pi-trash',
    acceptLabel: 'Так', rejectLabel: 'Ні', acceptClass: 'p-button-success', rejectClass: 'p-button-danger',
    accept: async () => {
      try { await api.delete(`/stages/${stageId}`); await loadData(); }
      catch (err) { showError(err.response?.data?.error || 'Помилка видалення'); }
    }
  });
};

const changeMode = (mode) => { isArchiveMode.value = mode; selectedAgreement.value = null; };
</script>

<template>
  <div class="agreements-page">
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

    <div class="page-header">
      <div class="title-toggle-block">
        <h2>{{ isArchiveMode ? 'Архів договорів' : 'Реєстр договорів' }}</h2>
        <div class="view-toggle-buttons">
          <Button label="Активні" icon="pi pi-bolt" :class="!isArchiveMode ? 'p-button-primary' : 'p-button-text'" @click="changeMode(false)" />
          <Button label="Архів" icon="pi pi-box" :class="isArchiveMode ? 'p-button-danger' : 'p-button-text'" @click="changeMode(true)" />
        </div>
      </div>
      <Button v-if="!isArchiveMode" label="Новий договір" icon="pi pi-file-plus" @click="isAgreementDialogVisible = true" />
    </div>

    <div class="erp-split-layout">
      <div class="master-panel">
        <DataTable :value="filteredAgreements" selectionMode="single" @row-select="onRowSelect" v-model:selection="selectedAgreement" dataKey="id" class="interactive-table">
          <Column field="client.name" header="Клієнт (Контрагент)"></Column>
          <Column field="title" header="Назва договору"></Column>
          <Column header="Стадій" style="width: 6rem">
            <template #body="slotProps"><span>🧬 {{ slotProps.data.stages?.length || 0 }}</span></template>
          </Column>
          <Column header="Дії" style="width: 5rem">
            <template #body="slotProps">
              <Button v-if="!isArchiveMode" icon="pi pi-trash" severity="danger" text rounded @click.stop="archiveAgreement(slotProps.data.id)" />
              <Button v-else icon="pi pi-refresh" severity="success" text rounded @click.stop="restoreAgreement(slotProps.data.id)" />
            </template>
          </Column>
        </DataTable>
      </div>

      <div class="detail-panel">
        <div v-if="selectedAgreement" class="details-card">
          <div class="card-header">
            <h3>📋 Внутрішні етапи договору</h3>
            <h4 class="agreement-title-display">{{ selectedAgreement.title }}</h4>
          </div>

          <div v-if="!isArchiveMode" class="inline-stage-form">
            <InputText v-model="inlineStageName" placeholder="Назва нового етапу..." class="flex-1" />
            <Button label="Додати" icon="pi pi-plus" @click="handleAddInlineStage" :disabled="!inlineStageName.trim()" />
          </div>

          <div class="stages-list-container">
            <div v-if="selectedAgreement.stages?.length === 0" class="no-data">Етапів немає</div>
            <div v-for="(stage, index) in selectedAgreement.stages" :key="stage.id" class="stage-item-row">
              <div class="stage-info flex-1">
                <span class="stage-number-badge">Крок {{ index + 1 }}</span>
                <div v-if="editingStageId === stage.id" class="inline-edit-box">
                  <InputText v-model="editingStageName" class="p-inputtext-sm inline-input" autofocus />
                  <Button icon="pi pi-check" severity="success" text rounded @click="handleSaveStageName" :disabled="!editingStageName.trim()" />
                  <Button icon="pi pi-times" severity="secondary" text rounded @click="cancelEditStage" />
                </div>
                <span v-else class="stage-text-name">{{ stage.name }}</span>
              </div>

              <div class="stage-item-actions">
                <Button v-if="editingStageId !== stage.id && !isArchiveMode" icon="pi pi-pencil" severity="secondary" text rounded @click="startEditStage(stage)" />
                <Button v-if="!isArchiveMode" icon="pi pi-times" severity="danger" text rounded @click="deleteStage(stage.id)" :disabled="index === 0" />
              </div>
            </div>
          </div>
        </div>

        <div class="empty-details-placeholder" v-else>
          <i class="pi pi-arrow-left placeholder-icon"></i>
          <p>Оберіть договір, щоб переглянути його етапи.</p>
        </div>
      </div>
    </div>

    <Dialog v-model:visible="isAgreementDialogVisible" modal header="Реєстрація нового договору" :style="{ width: '32rem' }">
      <div class="form-container">
        <div class="form-field">
          <label>Клієнт (Контрагент) *</label>
          <Select v-model="newAgreementClient" :options="clients" optionLabel="name" placeholder="Оберіть контрагента..." class="w-full" />
        </div>
        <div class="form-field">
          <label>Предмет / Назва договору *</label>
          <InputText v-model="newAgreementTitle" placeholder="Наприклад: Впровадження системи обліку..." />
        </div>
        <div class="form-field">
          <label>Назва стартового етапу *</label>
          <InputText v-model="newAgreementInitialStage" placeholder="Наприклад: Збір вимог та планування" />
        </div>
      </div>
      <template #footer>
        <Button label="Скасувати" icon="pi pi-times" text @click="isAgreementDialogVisible = false" />
        <Button label="Зберегти" icon="pi pi-check" @click="handleCreateAgreement" :disabled="!newAgreementTitle.trim() || !newAgreementClient || !newAgreementInitialStage.trim()" />
      </template>
    </Dialog>
  </div>
</template>

<style scoped>
.page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1.5rem; }
.title-toggle-block { display: flex; align-items: center; gap: 2rem; }
.view-toggle-buttons { background: var(--p-surface-section); padding: 0.25rem; border-radius: 8px; display: flex; gap: 0.25rem; border: 1px solid var(--p-content-border-color); }
.erp-split-layout { display: flex; gap: 2rem; align-items: flex-start; }
.master-panel { flex: 5.5; background: var(--p-surface-card); border: 1px solid var(--p-content-border-color); border-radius: 8px; overflow: hidden; }
.detail-panel { flex: 4.5; position: sticky; top: 1rem; }
.interactive-table :deep(.p-datatable-tbody > tr) { cursor: pointer; transition: background-color 0.2s; }
.details-card { background: var(--p-surface-card); border: 1px solid var(--p-content-border-color); padding: 1.5rem; border-radius: 8px; display: flex; flex-direction: column; gap: 1.2rem; }
.card-header { border-bottom: 1px solid var(--p-content-border-color); padding-bottom: 0.8rem; }
.card-header h3 { margin: 0; font-size: 1.1rem; color: var(--p-text-muted-color); text-transform: uppercase; }
.agreement-title-display { margin: 0.4rem 0 0 0; font-size: 1.2rem; color: var(--p-primary-color); font-weight: 600; }
.inline-stage-form { display: flex; gap: 0.5rem; background: var(--p-surface-section); padding: 0.6rem; border-radius: 6px; border: 1px dashed var(--p-content-border-color); }
.flex-1 { flex: 1; }
.stages-list-container { display: flex; flex-direction: column; gap: 0.6rem; max-height: 400px; overflow-y: auto; }
.stage-item-row { display: flex; justify-content: space-between; align-items: center; background: var(--p-surface-section); padding: 0.6rem 0.8rem; border-radius: 6px; border: 1px solid var(--p-content-border-color); gap: 0.5rem; }
.stage-info { display: flex; align-items: center; gap: 0.8rem; overflow: hidden; }
.inline-edit-box { display: flex; align-items: center; gap: 0.2rem; flex: 1; }
.inline-input { flex: 1; min-width: 100px; height: 32px; }
.stage-number-badge { background: var(--p-primary-color); color: var(--p-primary-contrast-color); font-size: 0.75rem; font-weight: bold; padding: 0.2rem 0.5rem; border-radius: 4px; white-space: nowrap; }
.stage-text-name { font-size: 0.95rem; color: var(--p-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.stage-item-actions { display: flex; gap: 0.1rem; align-items: center; }
.empty-details-placeholder { border: 2px dashed var(--p-content-border-color); border-radius: 8px; padding: 3rem 2rem; text-align: center; color: var(--p-text-muted-color); background: var(--p-surface-section); }
.placeholder-icon { font-size: 2.5rem; margin-bottom: 1rem; color: var(--p-content-border-color); }
.empty-details-placeholder p { margin: 0; font-size: 0.95rem; line-height: 1.5; }
.form-container { display: flex; flex-direction: column; gap: 1rem; padding-top: 0.5rem; }
.form-field { display: flex; flex-direction: column; gap: 0.4rem; }
.form-field label { font-weight: 500; font-size: 0.9rem; }

.error-modal-content { display: flex; align-items: center; gap: 1rem; }
.text-danger { color: #EF4444; }
.m-0 { margin: 0; }
</style>
