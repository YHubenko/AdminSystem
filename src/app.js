const express = require('express');
const { PrismaClient } = require('@prisma/client');
const cors = require('cors');

const app = express();
const prisma = new PrismaClient();
const port = 3000;

app.use(cors());
app.use(express.json());

async function syncHierarchy(processId) {
    const process = await prisma.process.findUnique({ where: { id: processId } });
    const stage = await prisma.stage.findUnique({ where: { id: process.stageId }, include: { processes: true } });

    const allProcessesDone = stage.processes.length > 0 && stage.processes.every(p => p.status === 'DONE');
    await prisma.stage.update({ where: { id: stage.id }, data: { executedAt: allProcessesDone ? new Date() : null } });

    const agreement = await prisma.agreement.findUnique({ where: { id: stage.agreementId }, include: { stages: true } });

    const allStagesDone = agreement.stages.length > 0 && agreement.stages.every(s => s.executedAt !== null);
    await prisma.agreement.update({ where: { id: agreement.id }, data: { executedAt: allStagesDone ? new Date() : null } });
}

// ==========================================
// ДОВІДНИКИ (КЛІЄНТИ ТА ПРАЦІВНИКИ)
// ==========================================
app.get('/api/clients', async (req, res) => res.json(await prisma.client.findMany({ orderBy: { name: 'asc' } })));

app.post('/api/clients', async (req, res) => {
    try {
        const existing = await prisma.client.findFirst({ where: { name: req.body.name } });
        if (existing) return res.status(400).json({ error: 'Контрагент з такою назвою вже існує!' });
        res.json(await prisma.client.create({ data: req.body }));
    } catch (error) { res.status(500).json({ error: 'Помилка створення' }); }
});

app.put('/api/clients/:id', async (req, res) => {
    try {
        const existing = await prisma.client.findFirst({ where: { name: req.body.name, id: { not: req.params.id } } });
        if (existing) return res.status(400).json({ error: 'Інший контрагент з такою назвою вже існує!' });
        res.json(await prisma.client.update({ where: { id: req.params.id }, data: req.body }));
    } catch (error) { res.status(500).json({ error: 'Помилка оновлення' }); }
});

app.delete('/api/clients/:id', async (req, res) => {
    try {
        const linked = await prisma.agreement.findFirst({ where: { clientId: req.params.id } });
        if (linked) return res.status(400).json({ error: 'Неможливо видалити контрагента, у якого є договори!' });
        await prisma.client.delete({ where: { id: req.params.id } });
        res.json({ success: true });
    } catch (error) { res.status(500).json({ error: 'Помилка видалення' }); }
});

app.get('/api/employees', async (req, res) => res.json(await prisma.employee.findMany({ orderBy: { name: 'asc' } })));

app.post('/api/employees', async (req, res) => res.json(await prisma.employee.create({ data: req.body })));

app.put('/api/employees/:id', async (req, res) => {
    try { res.json(await prisma.employee.update({ where: { id: req.params.id }, data: req.body })); }
    catch (error) { res.status(500).json({ error: 'Помилка оновлення' }); }
});

app.delete('/api/employees/:id', async (req, res) => {
    try {
        const linked = await prisma.process.findFirst({ where: { assigneeId: req.params.id } });
        if (linked) return res.status(400).json({ error: 'Неможливо видалити працівника, який призначений на активні процеси!' });
        await prisma.employee.delete({ where: { id: req.params.id } });
        res.json({ success: true });
    } catch (error) { res.status(500).json({ error: 'Помилка видалення' }); }
});

// ==========================================
// ДОГОВОРИ ТА ЕТАПИ
// ==========================================
app.get('/api/agreements', async (req, res) => {
    try {
        const agreements = await prisma.agreement.findMany({
            include: { client: true, stages: { include: { processes: true }, orderBy: { createdAt: 'asc' } } },
            orderBy: { createdAt: 'desc' }
        });
        res.json(agreements.map(a => ({ ...a, isArchived: a.endDate !== null })));
    } catch (error) { res.status(500).json({ error: 'Помилка' }); }
});

app.get('/api/agreements/:id/audit', async (req, res) => {
    try {
        const agreement = await prisma.agreement.findUnique({
            where: { id: req.params.id },
            include: { stages: { include: { processes: { include: { events: { orderBy: { createdAt: 'asc' } }, assignee: true } } } } }
        });
        if (!agreement) return res.status(404).json({ error: 'Договір не знайдено' });

        let auditLog = [];
        agreement.stages.forEach(stage => {
            stage.processes.forEach(process => {
                process.events.forEach(event => {
                    auditLog.push({
                        id: event.id, stageName: stage.name, processTitle: process.title, assignee: process.assignee?.name || 'Не призначено',
                        eventType: event.eventType, comment: event.comment, createdAt: event.createdAt, executedAt: event.executedAt, isFrozen: event.executedAt !== null
                    });
                });
            });
        });
        auditLog.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        res.json(auditLog);
    } catch (error) { res.status(500).json({ error: 'Помилка' }); }
});

app.post('/api/agreements', async (req, res) => {
    try {
        res.status(201).json(await prisma.agreement.create({
            data: { title: req.body.title, clientId: req.body.clientId, stages: { create: { name: req.body.initialStageName || "Етап 1" } } },
            include: { stages: true }
        }));
    } catch (error) { res.status(500).json({ error: 'Помилка' }); }
});

// АРХІВУВАННЯ ДОГОВОРУ ІЗ ЗАХИСТОМ
app.delete('/api/agreements/:id', async (req, res) => {
    try {
        const activeProcess = await prisma.process.findFirst({
            where: {
                stage: { agreementId: req.params.id },
                status: { in: ['CREATED', 'IN_PROGRESS'] }
            }
        });

        if (activeProcess) {
            return res.status(400).json({ error: 'Неможливо заархівувати: у договорі є незавершені процеси!' });
        }

        await prisma.agreement.update({ where: { id: req.params.id }, data: { endDate: new Date() } });
        res.json({ success: true });
    } catch (error) { res.status(500).json({ error: 'Помилка архівування договору' }); }
});

app.post('/api/agreements/:id/restore', async (req, res) => res.json(await prisma.agreement.update({ where: { id: req.params.id }, data: { endDate: null } })));

app.post('/api/stages', async (req, res) => res.status(201).json(await prisma.stage.create({ data: req.body })));
app.put('/api/stages/:id', async (req, res) => res.json(await prisma.stage.update({ where: { id: req.params.id }, data: { name: req.body.name } })));
app.delete('/api/stages/:id', async (req, res) => {
    const linked = await prisma.process.findFirst({ where: { stageId: req.params.id } });
    if (linked) return res.status(400).json({ error: 'Етап містить процеси!' });
    res.json(await prisma.stage.delete({ where: { id: req.params.id } }));
});

// ==========================================
// ПРОЦЕСИ
// ==========================================
app.get('/api/processes', async (req, res) => {
    try {
        const processes = await prisma.process.findMany({
            include: { stage: { include: { agreement: true } }, assignee: true, events: { orderBy: { createdAt: 'desc' } } },
            orderBy: { createdAt: 'desc' }
        });
        const formatted = await Promise.all(processes.map(async p => {
            let currentStageIndex = 1, totalStages = 1;
            if (p.stage?.agreementId) {
                const allStages = await prisma.stage.findMany({ where: { agreementId: p.stage.agreementId }, orderBy: { createdAt: 'asc' } });
                totalStages = allStages.length;
                currentStageIndex = allStages.findIndex(s => s.id === p.stageId) + 1;
            }
            return {
                id: p.id, title: p.title, stageName: p.stage?.name, agreementTitle: p.stage?.agreement?.title,
                assigneeName: p.assignee?.name || 'Не призначено', status: p.status, currentStageIndex, totalStages,
                createdAt: p.createdAt, updatedAt: p.events[0]?.createdAt || p.updatedAt, executedAt: p.executedAt
            };
        }));
        res.json(formatted);
    } catch (error) { res.status(500).json({ error: 'Помилка' }); }
});

app.post('/api/processes', async (req, res) => {
    try {
        const newProcess = await prisma.process.create({ data: { title: req.body.title, stageId: req.body.stageId, assigneeId: req.body.assigneeId, status: 'CREATED' } });
        await prisma.event.create({ data: { processId: newProcess.id, eventType: 'CREATED', comment: 'Процес створено.', executedAt: new Date() } });
        res.status(201).json(newProcess);
    } catch (error) { res.status(500).json({ error: 'Помилка' }); }
});

app.post('/api/processes/:id/complete', async (req, res) => {
    try {
        const unexecutedEvents = await prisma.event.count({ where: { processId: req.params.id, executedAt: null } });
        if (unexecutedEvents > 0) return res.status(400).json({ error: 'Є непроведені (відкриті) документи!' });
        await prisma.process.update({ where: { id: req.params.id }, data: { status: 'DONE', executedAt: new Date() } });
        await prisma.event.create({ data: { processId: req.params.id, eventType: 'INFO', comment: 'Процес успішно завершено.', executedAt: new Date() } });
        await syncHierarchy(req.params.id);
        res.json({ success: true });
    } catch (error) { res.status(500).json({ error: 'Помилка' }); }
});

app.post('/api/processes/:id/reopen', async (req, res) => {
    try {
        await prisma.process.update({ where: { id: req.params.id }, data: { status: 'IN_PROGRESS', executedAt: null } });
        await prisma.event.create({ data: { processId: req.params.id, eventType: 'INFO', comment: 'Процес повернуто в роботу.', executedAt: new Date() } });
        await syncHierarchy(req.params.id);
        res.json({ success: true });
    } catch (error) { res.status(500).json({ error: 'Помилка' }); }
});

app.delete('/api/processes/:id', async (req, res) => {
    await prisma.process.update({ where: { id: req.params.id }, data: { status: 'ARCHIVED' } });
    await prisma.event.create({ data: { processId: req.params.id, eventType: 'INFO', comment: 'Процес перенесено в архів.', executedAt: new Date() } });
    res.json({ success: true });
});

app.post('/api/processes/:id/restore', async (req, res) => {
    await prisma.process.update({ where: { id: req.params.id }, data: { status: 'IN_PROGRESS' } });
    await prisma.event.create({ data: { processId: req.params.id, eventType: 'INFO', comment: 'Процес відновлено з архіву.', executedAt: new Date() } });
    res.json({ success: true });
});

// ==========================================
// ПОДІЇ / ПЕРВИННІ ДОКУМЕНТИ
// ==========================================
app.get('/api/processes/:id/events', async (req, res) => {
    try {
        const events = await prisma.event.findMany({ where: { processId: req.params.id }, orderBy: { createdAt: 'asc' } });
        res.json(events.map(e => ({ id: e.id, status: e.eventType, description: e.comment, isFrozen: e.executedAt !== null, createdAt: e.createdAt, executedAt: e.executedAt })));
    } catch (error) { res.status(500).json({ error: 'Помилка' }); }
});

app.post('/api/processes/:id/events', async (req, res) => {
    try {
        const newEvent = await prisma.event.create({ data: { processId: req.params.id, eventType: 'DOCUMENT', comment: req.body.comment } });
        const process = await prisma.process.findUnique({ where: { id: req.params.id } });
        if (process.status === 'CREATED') await prisma.process.update({ where: { id: req.params.id }, data: { status: 'IN_PROGRESS' } });
        res.status(201).json(newEvent);
    } catch (error) { res.status(500).json({ error: 'Помилка' }); }
});

app.put('/api/events/:id', async (req, res) => {
    const event = await prisma.event.findUnique({ where: { id: req.params.id } });
    if (event.executedAt) return res.status(400).json({ error: 'Документ проведено. Редагування заборонено.' });
    res.json(await prisma.event.update({ where: { id: req.params.id }, data: { comment: req.body.comment } }));
});

app.delete('/api/events/:id', async (req, res) => {
    const event = await prisma.event.findUnique({ where: { id: req.params.id } });
    if (event.executedAt) return res.status(400).json({ error: 'Документ проведено. Видалення заборонено.' });
    await prisma.event.delete({ where: { id: req.params.id } });
    res.json({ success: true });
});

app.post('/api/events/:id/execute', async (req, res) => res.json(await prisma.event.update({ where: { id: req.params.id }, data: { executedAt: new Date() } })));
app.post('/api/events/:id/cancel', async (req, res) => res.json(await prisma.event.update({ where: { id: req.params.id }, data: { executedAt: null } })));

app.listen(port, () => console.log(`Server is running on port ${port}`));