<script setup>
import { ref, onMounted } from 'vue';
import { useConfirm } from "primevue/useconfirm";
import DataTable from 'primevue/datatable';
import Column from 'primevue/column';
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import InputText from 'primevue/inputtext';
import Card from 'primevue/card';
import ConfirmDialog from 'primevue/confirmdialog';
import api from '../services/api';

const confirm = useConfirm();
const clients = ref([]);
const employees = ref([]);

const isClientDialogVisible = ref(false);
const isEmployeeDialogVisible = ref(false);
const editingMode = ref(false);
const currentId = ref(null);

// Стан для модального вікна помилок
const isErrorDialogVisible = ref(false);
const errorMessage = ref('');
const showError = (msg) => { errorMessage.value = msg; isErrorDialogVisible.value = true; };

const formClient = ref({ name: '', email: '', phone: '' });
const formEmployee = ref({ name: '', position: '' });

const loadData = async () => {
  try {
    const [cliRes, empRes] = await Promise.all([api.get('/clients'), api.get('/employees')]);
    clients.value = cliRes.data; employees.value = empRes.data;
  } catch (error) { console.error(error); }
};

onMounted(() => { loadData(); });

// КЛІЄНТИ
const openCreateClient = () => { formClient.value = { name: '', email: '', phone: '' }; editingMode.value = false; isClientDialogVisible.value = true; };
const openEditClient = (data) => { formClient.value = { ...data }; currentId.value = data.id; editingMode.value = true; isClientDialogVisible.value = true; };

const saveClient = async () => {
  if (!formClient.value.name.trim()) return;
  try {
    if (editingMode.value) await api.put(`/clients/${currentId.value}`, formClient.value);
    else await api.post('/clients', formClient.value);
    isClientDialogVisible.value = false;
    await loadData();
  } catch (err) { showError(err.response?.data?.error || 'Помилка збереження'); }
};

const deleteClient = (id) => {
  confirm.require({
    message: 'Безповоротно видалити цього контрагента?', header: 'Підтвердження', icon: 'pi pi-trash',
    acceptLabel: 'Так', rejectLabel: 'Ні', acceptClass: 'p-button-success', rejectClass: 'p-button-danger',
    accept: async () => {
      try { await api.delete(`/clients/${id}`); await loadData(); }
      catch (err) { showError(err.response?.data?.error || 'Помилка видалення'); }
    }
  });
};

// ПРАЦІВНИКИ
const openCreateEmployee = () => { formEmployee.value = { name: '', position: '' }; editingMode.value = false; isEmployeeDialogVisible.value = true; };
const openEditEmployee = (data) => { formEmployee.value = { ...data }; currentId.value = data.id; editingMode.value = true; isEmployeeDialogVisible.value = true; };

const saveEmployee = async () => {
  if (!formEmployee.value.name.trim()) return;
  try {
    if (editingMode.value) await api.put(`/employees/${currentId.value}`, formEmployee.value);
    else await api.post('/employees', formEmployee.value);
    isEmployeeDialogVisible.value = false;
    await loadData();
  } catch (err) { showError(err.response?.data?.error || 'Помилка збереження'); }
};

const deleteEmployee = (id) => {
  confirm.require({
    message: 'Видалити цього працівника?', header: 'Підтвердження', icon: 'pi pi-trash',
    acceptLabel: 'Так', rejectLabel: 'Ні', acceptClass: 'p-button-success', rejectClass: 'p-button-danger',
    accept: async () => {
      try { await api.delete(`/employees/${id}`); await loadData(); }
      catch (err) { showError(err.response?.data?.error || 'Помилка видалення'); }
    }
  });
};
</script>

<template>
  <div class="directories-page">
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

    <h2 class="mb-4">Довідники системи</h2>

    <div class="directories-grid">
      <Card class="directory-card">
        <template #title>
          <div class="card-header">
            <span>🏢 Клієнти (Контрагенти)</span>
            <Button icon="pi pi-plus" label="Додати" size="small" @click="openCreateClient" />
          </div>
        </template>
        <template #content>
          <DataTable :value="clients" class="p-datatable-sm" scrollable scrollHeight="400px">
            <Column field="name" header="Назва компанії" sortable></Column>
            <Column field="email" header="Email"></Column>
            <Column field="phone" header="Телефон"></Column>
            <Column header="Дії" style="width: 6rem">
              <template #body="slotProps">
                <Button icon="pi pi-pencil" text rounded severity="secondary" size="small" @click="openEditClient(slotProps.data)" />
                <Button icon="pi pi-trash" text rounded severity="danger" size="small" @click="deleteClient(slotProps.data.id)" />
              </template>
            </Column>
          </DataTable>
        </template>
      </Card>

      <Card class="directory-card">
        <template #title>
          <div class="card-header">
            <span>👥 Працівники (Виконавці)</span>
            <Button icon="pi pi-plus" label="Додати" size="small" severity="secondary" @click="openCreateEmployee" />
          </div>
        </template>
        <template #content>
          <DataTable :value="employees" class="p-datatable-sm" scrollable scrollHeight="400px">
            <Column field="name" header="ПІБ Працівника" sortable></Column>
            <Column field="position" header="Посада" sortable></Column>
            <Column header="Дії" style="width: 6rem">
              <template #body="slotProps">
                <Button icon="pi pi-pencil" text rounded severity="secondary" size="small" @click="openEditEmployee(slotProps.data)" />
                <Button icon="pi pi-trash" text rounded severity="danger" size="small" @click="deleteEmployee(slotProps.data.id)" />
              </template>
            </Column>
          </DataTable>
        </template>
      </Card>
    </div>

    <Dialog v-model:visible="isClientDialogVisible" modal :header="editingMode ? 'Редагувати контрагента' : 'Новий контрагент'" :style="{ width: '30rem' }">
      <div class="form-container">
        <div class="form-field"><label>Назва компанії *</label><InputText v-model="formClient.name" placeholder="ТОВ 'Альфа'..." autofocus /></div>
        <div class="form-field"><label>Email</label><InputText v-model="formClient.email" placeholder="example@mail.com" /></div>
        <div class="form-field"><label>Телефон</label><InputText v-model="formClient.phone" placeholder="+380..." /></div>
      </div>
      <template #footer>
        <Button label="Скасувати" icon="pi pi-times" text @click="isClientDialogVisible = false" />
        <Button label="Зберегти" icon="pi pi-check" @click="saveClient" :disabled="!formClient.name.trim()" />
      </template>
    </Dialog>

    <Dialog v-model:visible="isEmployeeDialogVisible" modal :header="editingMode ? 'Редагувати працівника' : 'Новий працівник'" :style="{ width: '30rem' }">
      <div class="form-container">
        <div class="form-field"><label>Ім'я / ПІБ *</label><InputText v-model="formEmployee.name" placeholder="Іванов І.І." autofocus /></div>
        <div class="form-field"><label>Посада / Роль</label><InputText v-model="formEmployee.position" placeholder="Менеджер проектів..." /></div>
      </div>
      <template #footer>
        <Button label="Скасувати" icon="pi pi-times" text @click="isEmployeeDialogVisible = false" />
        <Button label="Зберегти" icon="pi pi-check" @click="saveEmployee" :disabled="!formEmployee.name.trim()" />
      </template>
    </Dialog>
  </div>
</template>

<style scoped>
.mb-4 { margin-bottom: 1.5rem; }
.directories-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 2rem; align-items: start; }
@media (max-width: 1024px) { .directories-grid { grid-template-columns: 1fr; } }
.directory-card { background: var(--p-surface-card); border: 1px solid var(--p-content-border-color); border-radius: 12px; }
.card-header { display: flex; justify-content: space-between; align-items: center; font-size: 1.1rem; }
.form-container { display: flex; flex-direction: column; gap: 1rem; padding-top: 0.5rem; }
.form-field { display: flex; flex-direction: column; gap: 0.4rem; }
.form-field label { font-weight: 500; font-size: 0.9rem; }

.error-modal-content { display: flex; align-items: center; gap: 1rem; }
.text-danger { color: #EF4444; }
.m-0 { margin: 0; }
</style>
