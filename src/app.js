const express = require('express');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const app = express();

// Налаштування для читання JSON у тілі запитів
app.use(express.json());

// 1. Тестовий ендпоінт для перевірки роботи сервера
app.get('/api/ping', (req, res) => {
    res.json({ message: 'Admin System API is running!' });
});

// 2. Ендпоінт для створення нового Клієнта
app.post('/api/clients', async (req, res) => {
    try {
        const { name, edrpou, contactInfo } = req.body;
        const newClient = await prisma.client.create({
            data: { name, edrpou, contactInfo }
        });
        res.status(201).json(newClient);
    } catch (error) {
        res.status(500).json({ error: 'Failed to create client', details: error.message });
    }
});

// 3. Головний ендпоінт: Створення події для процесу (Event Logging)
app.post('/api/events', async (req, res) => {
    try {
        const { processId, eventType, payload } = req.body;

        // Створюємо незмінний запис у журналі подій
        const newEvent = await prisma.eventLog.create({
            data: {
                processId,
                eventType,
                payload
            }
        });
        res.status(201).json(newEvent);
    } catch (error) {
        res.status(500).json({ error: 'Failed to log event', details: error.message });
    }
});

// Ендпоінт для створення Договору
app.post('/api/agreements', async (req, res) => {
    try {
        const { title, clientId } = req.body;
        const newAgreement = await prisma.agreement.create({ data: { title, clientId } });
        res.status(201).json(newAgreement);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Ендпоінт для створення Етапу
app.post('/api/stages', async (req, res) => {
    try {
        const { name, agreementId } = req.body;
        const newStage = await prisma.stage.create({ data: { name, agreementId } });
        res.status(201).json(newStage);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Ендпоінт для створення Процесу
app.post('/api/processes', async (req, res) => {
    try {
        const { title, stageId, assigneeId } = req.body;
        const newProcess = await prisma.process.create({ data: { title, stageId, assigneeId } });
        res.status(201).json(newProcess);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Запуск сервера на порту 3000
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});