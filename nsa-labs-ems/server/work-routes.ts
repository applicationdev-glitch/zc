import type { Express } from "express";
import { api, audit, bodyOf, can, context, deviceInScope, deviceWhere } from "./auth";
import { asDate, bool, num, prisma, str } from "./db";
import { advanceDue } from "./equipment-routes";

export function registerWork(app: Express) {
  app.get("/api/ppm", api(async (req, res) => {
    const ctx = await context(req, res, "ppm.view");
    if (!ctx) return;
    const plans = await prisma.ppmPlan.findMany({
      where: { device: deviceWhere(ctx.user) },
      include: { device: { include: { unit: true } }, completions: { orderBy: { completedAt: "desc" }, take: 5 } },
      orderBy: { nextDue: "asc" },
    });
    res.json({ plans });
  }));

  app.get("/api/ppm/:id", api(async (req, res) => {
    const ctx = await context(req, res, "ppm.view");
    if (!ctx) return;
    const plan = await prisma.ppmPlan.findUnique({
      where: { id: req.params.id },
      include: { device: { include: { unit: true } }, completions: { orderBy: { completedAt: "desc" }, take: 12 } },
    });
    if (!plan) {
      res.status(404).json({ error: "missing" });
      return;
    }
    const visible = await deviceInScope(ctx, plan.deviceId, "ppm.view");
    if (!visible) {
      res.status(403).json({ error: "forbidden" });
      return;
    }
    res.json({ plan });
  }));

  app.post("/api/ppm", api(async (req, res) => {
    const ctx = await context(req, res, "ppm.complete");
    if (!ctx) return;
    const input = bodyOf(req);
    const device = await deviceInScope(ctx, str(input.deviceId), "ppm.complete");
    if (!device) {
      res.status(403).json({ error: "forbidden" });
      return;
    }
    const frequency = str(input.frequency) || "MONTHLY";
    const anchor = asDate(input.anchorDate) ?? new Date();
    const plan = await prisma.ppmPlan.create({
      data: {
        deviceId: device.id,
        frequency,
        responsible: str(input.responsible) || "IN_HOUSE",
        checklistJson: JSON.stringify(Array.isArray(input.checklist) ? input.checklist : []),
        anchorDate: anchor,
        nextDue: anchor,
      },
    });
    await audit(ctx, "add-ppm", "ppm", plan.id, `${device.id} ${frequency}`);
    res.json({ id: plan.id });
  }));

  app.post("/api/ppm/:id/complete", api(async (req, res) => {
    const ctx = await context(req, res);
    if (!ctx) return;
    const plan = await prisma.ppmPlan.findUnique({ where: { id: req.params.id } });
    if (!plan) {
      res.status(404).json({ error: "missing" });
      return;
    }
    const userMaint = plan.frequency === "DAILY" || plan.frequency === "WEEKLY";
    const permission = userMaint ? "ppm.checklist" : "ppm.complete";
    if (!ctx.perms.has(permission)) {
      res.status(403).json({ error: "forbidden" });
      return;
    }
    const device = await deviceInScope(ctx, plan.deviceId, permission);
    if (!device) {
      res.status(403).json({ error: "forbidden" });
      return;
    }
    const input = bodyOf(req);
    const checks = input.checks && typeof input.checks === "object" ? (input.checks as Record<string, unknown>) : {};
    const items = JSON.parse(plan.checklistJson || "[]") as { id: string }[];
    if (items.length > 0 && items.some((item) => checks[item.id] !== true)) {
      res.status(400).json({ error: "checklist_incomplete" });
      return;
    }
    const completedAt = asDate(input.completedAt) ?? new Date();
    const qcGate = userMaint && ctx.settings.qcMode === "approves" ? "PENDING" : "NA";
    const row = await prisma.ppmCompletion.create({
      data: {
        planId: plan.id,
        deviceId: plan.deviceId,
        completedAt,
        completedByName: ctx.user.nameEn,
        notes: str(input.notes),
        checklistJson: JSON.stringify(checks),
        qcGate,
      },
    });
    if (qcGate !== "PENDING") {
      await prisma.ppmPlan.update({
        where: { id: plan.id },
        data: { lastDone: completedAt, nextDue: advanceDue(plan.anchorDate, plan.frequency, completedAt) },
      });
    }
    await audit(ctx, "complete-ppm", "ppm", plan.id, plan.deviceId);
    res.json({ id: row.id, qcGate });
  }));

  app.post("/api/ppm/completions/:id/approve", api(async (req, res) => {
    const ctx = await context(req, res, "failure.qc");
    if (!ctx) return;
    const row = await prisma.ppmCompletion.findUnique({ where: { id: req.params.id }, include: { plan: true } });
    if (!row) {
      res.status(404).json({ error: "missing" });
      return;
    }
    await prisma.ppmCompletion.update({ where: { id: row.id }, data: { qcGate: "APPROVED" } });
    await prisma.ppmPlan.update({
      where: { id: row.planId },
      data: { lastDone: row.completedAt, nextDue: advanceDue(row.plan.anchorDate, row.plan.frequency, row.completedAt) },
    });
    await audit(ctx, "approve-ppm", "ppm", row.id, row.deviceId);
    res.json({ ok: true });
  }));

  app.get("/api/calibration", api(async (req, res) => {
    const ctx = await context(req, res, "calibration.view");
    if (!ctx) return;
    const plans = await prisma.calibrationPlan.findMany({
      where: { device: deviceWhere(ctx.user) },
      include: { device: { include: { unit: true } }, records: { orderBy: { performedAt: "desc" }, take: 3 } },
      orderBy: { nextDue: "asc" },
    });
    res.json({ plans });
  }));

  app.post("/api/calibration", api(async (req, res) => {
    const ctx = await context(req, res, "calibration.edit");
    if (!ctx) return;
    const input = bodyOf(req);
    const device = await deviceInScope(ctx, str(input.deviceId), "calibration.edit");
    if (!device) {
      res.status(403).json({ error: "forbidden" });
      return;
    }
    const anchor = asDate(input.anchorDate) ?? new Date();
    const plan = await prisma.calibrationPlan.create({
      data: { deviceId: device.id, intervalMonths: Math.max(1, num(input.intervalMonths, 12)), anchorDate: anchor, nextDue: anchor },
    });
    await audit(ctx, "add-calibration", "calibration", plan.id, device.id);
    res.json({ id: plan.id });
  }));

  app.post("/api/calibration/:id/record", api(async (req, res) => {
    const ctx = await context(req, res, "calibration.edit");
    if (!ctx) return;
    const plan = await prisma.calibrationPlan.findUnique({ where: { id: req.params.id } });
    if (!plan) {
      res.status(404).json({ error: "missing" });
      return;
    }
    const device = await deviceInScope(ctx, plan.deviceId, "calibration.edit");
    if (!device) {
      res.status(403).json({ error: "forbidden" });
      return;
    }
    const input = bodyOf(req);
    const performedAt = asDate(input.performedAt) ?? new Date();
    const certificatePath = str(input.certificatePath);
    const record = await prisma.calibrationRecord.create({
      data: {
        planId: plan.id,
        deviceId: plan.deviceId,
        performedAt,
        result: str(input.result) || "PASS",
        certificatePath,
        performedBy: ctx.user.nameEn,
        notes: str(input.notes),
      },
    });
    const next = new Date(performedAt);
    next.setUTCMonth(next.getUTCMonth() + plan.intervalMonths);
    await prisma.calibrationPlan.update({
      where: { id: plan.id },
      data: { lastDone: performedAt, nextDue: next, certificatePath: certificatePath || plan.certificatePath },
    });
    await audit(ctx, "record-calibration", "calibration", plan.id, plan.deviceId);
    res.json({ id: record.id });
  }));

  app.get("/api/manuals", api(async (req, res) => {
    const ctx = await context(req, res, "manuals.view");
    if (!ctx) return;
    const manuals = await prisma.manual.findMany({
      where: { device: deviceWhere(ctx.user) },
      include: { device: { include: { unit: true } } },
      orderBy: { titleEn: "asc" },
    });
    res.json({ manuals });
  }));

  app.get("/api/manuals/:id", api(async (req, res) => {
    const ctx = await context(req, res, "manuals.view");
    if (!ctx) return;
    const manual = await prisma.manual.findUnique({ where: { id: req.params.id }, include: { device: true } });
    if (!manual) {
      res.status(404).json({ error: "missing" });
      return;
    }
    const visible = await deviceInScope(ctx, manual.deviceId, "manuals.view");
    if (!visible) {
      res.status(403).json({ error: "forbidden" });
      return;
    }
    res.json({ manual });
  }));

  app.post("/api/manuals", api(async (req, res) => {
    const ctx = await context(req, res, "manuals.edit");
    if (!ctx) return;
    const input = bodyOf(req);
    const device = await deviceInScope(ctx, str(input.deviceId), "manuals.edit");
    if (!device || !str(input.titleEn)) {
      res.status(400).json({ error: "missing" });
      return;
    }
    const manual = await prisma.manual.create({
      data: {
        deviceId: device.id,
        titleEn: str(input.titleEn),
        titleAr: str(input.titleAr) || str(input.titleEn),
        kind: str(input.kind) || "MANUAL",
        summaryEn: str(input.summaryEn),
        summaryAr: str(input.summaryAr),
        bodyEn: str(input.bodyEn),
        bodyAr: str(input.bodyAr),
      },
    });
    await audit(ctx, "add-manual", "manual", manual.id, manual.titleEn);
    res.json({ id: manual.id });
  }));

  app.get("/api/training", api(async (req, res) => {
    const ctx = await context(req, res, "training.view");
    if (!ctx) return;
    const personId = ctx.user.role === "CHEMIST" ? ctx.user.id : str(req.query.person);
    const deviceId = str(req.query.device);
    const records = await prisma.trainingRecord.findMany({
      where: {
        ...(personId ? { personId } : {}),
        ...(deviceId ? { deviceId } : {}),
        device: ctx.user.role === "CHEMIST" ? undefined : deviceWhere(ctx.user),
      },
      include: { person: true, device: { include: { unit: true } } },
      orderBy: { trainedAt: "desc" },
    });
    const people = await prisma.person.findMany({ orderBy: { nameEn: "asc" } });
    const devices = await prisma.device.findMany({ where: deviceWhere(ctx.user), orderBy: { id: "asc" } });
    res.json({ records, people, devices });
  }));

  app.get("/api/training/check", api(async (req, res) => {
    const ctx = await context(req, res);
    if (!ctx) return;
    const deviceId = str(req.query.deviceId);
    const trained = await prisma.trainingRecord.findFirst({ where: { personId: ctx.user.id, deviceId } });
    res.json({ trained: Boolean(trained) });
  }));

  app.post("/api/training", api(async (req, res) => {
    const ctx = await context(req, res, "training.edit");
    if (!ctx) return;
    const input = bodyOf(req);
    if (!str(input.personId) || !str(input.deviceId)) {
      res.status(400).json({ error: "missing" });
      return;
    }
    const row = await prisma.trainingRecord.create({
      data: {
        personId: str(input.personId),
        deviceId: str(input.deviceId),
        trainedAt: asDate(input.trainedAt) ?? new Date(),
        trainerName: str(input.trainerName) || ctx.user.nameEn,
        evaluation: str(input.evaluation) || "Competent",
        score: Math.max(0, Math.min(100, num(input.score, 80))),
      },
    });
    await audit(ctx, "add-training", "training", row.id, `${row.personId} ${row.deviceId}`);
    res.json({ id: row.id });
  }));

  app.get("/api/inventory", api(async (req, res) => {
    const ctx = await context(req, res, "inventory.view");
    if (!ctx) return;
    const showCost = can(ctx, "inventory.itemcost") || can(ctx, "finance.view");
    const items = await prisma.inventoryItem.findMany({ include: { issues: true }, orderBy: { nameEn: "asc" } });
    const stored = await prisma.device.findMany({ where: { status: "STORED" }, include: { unit: true } });
    const devices = await prisma.device.findMany({
      where: { status: { notIn: ["RETIRED", "REPLACED"] } },
      select: { id: true, nameEn: true, nameAr: true },
      orderBy: { id: "asc" },
    });
    res.json({
      partsEnabled: ctx.settings.partsEnabled,
      showCost,
      stored,
      devices,
      items: items
        .filter((item) => ctx.settings.partsEnabled || item.kind === "STORED_EQUIPMENT")
        .map((item) => ({
          ...item,
          unitCost: showCost ? item.unitCost : undefined,
          issues: showCost ? item.issues : item.issues.map(({ totalCost: _t, unitCost: _u, ...rest }) => rest),
        })),
    });
  }));

  app.post("/api/inventory", api(async (req, res) => {
    const ctx = await context(req, res, "inventory.edit");
    if (!ctx) return;
    const input = bodyOf(req);
    const kind = str(input.kind) || "SPARE";
    if (!ctx.settings.partsEnabled && kind !== "STORED_EQUIPMENT") {
      res.status(400).json({ error: "parts_disabled" });
      return;
    }
    if (!str(input.nameEn)) {
      res.status(400).json({ error: "missing" });
      return;
    }
    const item = await prisma.inventoryItem.create({
      data: {
        sku: str(input.sku) || `SKU-${Date.now()}`,
        nameEn: str(input.nameEn),
        nameAr: str(input.nameAr) || str(input.nameEn),
        kind,
        lot: str(input.lot),
        expiry: asDate(input.expiry),
        quantity: num(input.quantity, 1),
        location: str(input.location) || "Main store",
        unitCost: num(input.unitCost),
        status: "AVAILABLE",
      },
    });
    await audit(ctx, "receive-stock", "inventory", item.id, item.nameEn);
    res.json({ id: item.id });
  }));

  app.post("/api/inventory/:id/issue", api(async (req, res) => {
    const ctx = await context(req, res, "inventory.edit");
    if (!ctx) return;
    const item = await prisma.inventoryItem.findUnique({ where: { id: req.params.id } });
    if (!item) {
      res.status(404).json({ error: "missing" });
      return;
    }
    if (!ctx.settings.partsEnabled && item.kind !== "STORED_EQUIPMENT") {
      res.status(400).json({ error: "parts_disabled" });
      return;
    }
    const input = bodyOf(req);
    const quantity = num(input.quantity, 1);
    const device = await prisma.device.findUnique({ where: { id: str(input.deviceId) } });
    if (!device || quantity <= 0 || quantity > item.quantity) {
      res.status(400).json({ error: "missing" });
      return;
    }
    const totalCost = quantity * item.unitCost;
    await prisma.$transaction([
      prisma.inventoryItem.update({ where: { id: item.id }, data: { quantity: item.quantity - quantity, status: item.quantity - quantity <= 0 ? "DEPLETED" : "AVAILABLE" } }),
      prisma.stockIssue.create({
        data: {
          itemId: item.id,
          deviceId: device.id,
          quantity,
          unitCost: item.unitCost,
          totalCost,
          issuedAt: new Date(),
          issuedById: ctx.user.id,
          note: str(input.note),
        },
      }),
    ]);
    await audit(ctx, "issue-stock", "inventory", item.id, `${quantity} to ${device.id}`);
    res.json({ ok: true, totalCost: can(ctx, "inventory.itemcost") || can(ctx, "finance.view") ? totalCost : undefined });
  }));

  app.get("/api/contracts", api(async (req, res) => {
    const ctx = await context(req, res, "contracts.view");
    if (!ctx) return;
    const contracts = await prisma.contract.findMany({ include: { devices: { include: { device: true } } }, orderBy: { endDate: "asc" } });
    const devices = await prisma.device.findMany({ select: { id: true, nameEn: true, nameAr: true }, orderBy: { id: "asc" } });
    res.json({ contracts, devices, currencyNote: "sample values (EGP)" });
  }));

  app.post("/api/contracts", api(async (req, res) => {
    const ctx = await context(req, res, "contracts.edit");
    if (!ctx) return;
    const input = bodyOf(req);
    const deviceIds = Array.isArray(input.deviceIds) ? input.deviceIds.map(String) : [];
    if (!str(input.company) || !asDate(input.startDate) || !asDate(input.endDate)) {
      res.status(400).json({ error: "missing" });
      return;
    }
    const contract = await prisma.contract.create({
      data: {
        company: str(input.company),
        startDate: asDate(input.startDate)!,
        endDate: asDate(input.endDate)!,
        coverage: str(input.coverage),
        calibrationIncluded: bool(input.calibrationIncluded),
        value: num(input.value),
        status: "ACTIVE",
        notes: str(input.notes),
        devices: { create: deviceIds.map((deviceId) => ({ deviceId })) },
      },
    });
    await audit(ctx, "add-contract", "contract", contract.id, contract.company);
    res.json({ id: contract.id });
  }));

  app.post("/api/contracts/:id/request-renewal", api(async (req, res) => {
    const ctx = await context(req, res, "contracts.edit");
    if (!ctx) return;
    await prisma.contract.update({ where: { id: req.params.id }, data: { renewalRequested: true, status: "PENDING_RENEWAL" } });
    await audit(ctx, "request-renewal", "contract", req.params.id, "renewal requested");
    res.json({ ok: true });
  }));

  app.post("/api/contracts/:id/approve-renewal", api(async (req, res) => {
    const ctx = await context(req, res, "contracts.approve");
    if (!ctx) return;
    const contract = await prisma.contract.findUnique({ where: { id: req.params.id } });
    if (!contract) {
      res.status(404).json({ error: "missing" });
      return;
    }
    const end = new Date(contract.endDate);
    end.setUTCFullYear(end.getUTCFullYear() + 1);
    await prisma.contract.update({
      where: { id: contract.id },
      data: { endDate: end, status: "ACTIVE", renewalRequested: false },
    });
    await audit(ctx, "approve-renewal", "contract", contract.id, `extended to ${end.toISOString().slice(0, 10)}`);
    res.json({ ok: true });
  }));
}
