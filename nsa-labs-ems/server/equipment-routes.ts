import type { Express } from "express";
import QRCode from "qrcode";
import { addFrequency } from "../shared/time";
import { api, audit, baseUrl, bodyOf, can, context, deviceInScope, deviceWhere } from "./auth";
import { asDate, num, prisma, str } from "./db";

const ACTIVE_HIDE = ["STORED", "RETIRED", "REPLACED"];

export function registerEquipment(app: Express) {
  app.get("/api/public/devices/:id", api(async (req, res) => {
    const device = await prisma.device.findUnique({
      where: { id: req.params.id },
      include: {
        unit: true,
        category: true,
        branch: true,
        manuals: true,
        ppmPlans: { orderBy: { nextDue: "asc" } },
        calibrations: { orderBy: { nextDue: "asc" } },
        failures: { where: { status: { not: "CLOSED" } }, orderBy: { startTime: "desc" } },
      },
    });
    if (!device) {
      res.status(404).json({ error: "missing" });
      return;
    }
    const url = `${baseUrl(req)}/d/${device.id}`;
    const dataUrl = await QRCode.toDataURL(url, { margin: 1, width: 280 });
    res.json({
      device: {
        id: device.id,
        nameEn: device.nameEn,
        nameAr: device.nameAr,
        model: device.model,
        serialNumber: device.serialNumber,
        manufacturer: device.manufacturer,
        status: device.status,
        criticality: device.criticality,
        functionality: device.functionality,
        location: device.location,
        unitId: device.unitId,
        agent: device.agent,
        agentPhone: device.agentPhone,
        engineerName: device.engineerName,
        engineerPhone: device.engineerPhone,
        unit: device.unit,
        category: { id: device.category.id, nameEn: device.category.nameEn, nameAr: device.category.nameAr },
        branch: device.branch,
        manuals: device.manuals.map((manual) => ({ id: manual.id, titleEn: manual.titleEn, titleAr: manual.titleAr, kind: manual.kind })),
        ppmPlans: device.ppmPlans.map((plan) => ({ id: plan.id, frequency: plan.frequency, responsible: plan.responsible, nextDue: plan.nextDue, lastDone: plan.lastDone })),
        calibrations: device.calibrations.map((plan) => ({ id: plan.id, nextDue: plan.nextDue, lastDone: plan.lastDone, intervalMonths: plan.intervalMonths })),
        openFailures: device.failures.map((failure) => ({ id: failure.id, number: failure.number, priority: failure.priority, status: failure.status, description: failure.description })),
      },
      qr: { url, dataUrl },
    });
  }));

  app.get("/api/devices", api(async (req, res) => {
    const ctx = await context(req, res, "equipment.view");
    if (!ctx) return;
    const q = str(req.query.q).toLowerCase();
    const status = str(req.query.status);
    const unitId = str(req.query.unitId);
    const devices = await prisma.device.findMany({
      where: {
        ...deviceWhere(ctx.user),
        ...(status ? { status } : {}),
        ...(unitId ? { unitId } : {}),
      },
      include: {
        unit: true,
        category: true,
        branch: true,
        failures: { where: { status: { not: "CLOSED" } }, select: { id: true } },
        ppmPlans: { select: { nextDue: true }, orderBy: { nextDue: "asc" }, take: 1 },
        calibrations: { select: { nextDue: true }, orderBy: { nextDue: "asc" }, take: 1 },
      },
      orderBy: { id: "asc" },
    });
    const showMoney = can(ctx, "finance.view");
    const filtered = devices.filter((device) => {
      if (!q) return true;
      return [device.id, device.nameEn, device.nameAr, device.model, device.serialNumber, device.manufacturer].join(" ").toLowerCase().includes(q);
    });
    res.json({
      devices: filtered.map((device) => ({
        id: device.id,
        nameEn: device.nameEn,
        nameAr: device.nameAr,
        model: device.model,
        serialNumber: device.serialNumber,
        manufacturer: device.manufacturer,
        status: device.status,
        criticality: device.criticality,
        functionality: device.functionality,
        location: device.location,
        unit: device.unit,
        category: device.category,
        branch: device.branch,
        openFailures: device.failures.length,
        nextPpm: device.ppmPlans[0]?.nextDue ?? null,
        nextCalibration: device.calibrations[0]?.nextDue ?? null,
        purchasePrice: showMoney ? device.purchasePrice : undefined,
      })),
    });
  }));

  app.get("/api/devices/:id", api(async (req, res) => {
    const ctx = await context(req, res, "equipment.view");
    if (!ctx) return;
    const device = await deviceInScope(ctx, req.params.id, "equipment.view");
    if (!device) {
      res.status(404).json({ error: "missing" });
      return;
    }
    const full = await prisma.device.findUnique({
      where: { id: device.id },
      include: {
        unit: true,
        category: { include: { fields: true } },
        branch: true,
        customValues: true,
        lifecycle: { orderBy: { date: "asc" } },
        manuals: true,
        failures: { orderBy: { startTime: "desc" } },
        ppmPlans: { orderBy: { nextDue: "asc" } },
        calibrations: { orderBy: { nextDue: "asc" } },
        trainings: { include: { person: true }, orderBy: { trainedAt: "desc" } },
        assignments: { include: { person: true } },
      },
    });
    if (!full) {
      res.status(404).json({ error: "missing" });
      return;
    }
    const trained = await prisma.trainingRecord.findFirst({ where: { deviceId: full.id, personId: ctx.user.id } });
    const showMoney = can(ctx, "finance.view");
    const url = `${baseUrl(req)}/d/${full.id}`;
    const dataUrl = await QRCode.toDataURL(url, { margin: 1, width: 280 });
    res.json({
      device: {
        ...full,
        purchasePrice: showMoney ? full.purchasePrice : undefined,
        inHouseCostPerTest: showMoney ? full.inHouseCostPerTest : undefined,
        sendOutPrice: showMoney ? full.sendOutPrice : undefined,
        failures: full.failures.map((failure) => {
          if (showMoney || can(ctx, "failure.cost")) return failure;
          const { repairCost: _hidden, ...rest } = failure;
          return rest;
        }),
      },
      viewerTrained: Boolean(trained),
      qr: { url, dataUrl },
      activeForKpi: !ACTIVE_HIDE.includes(full.status),
    });
  }));

  app.post("/api/devices", api(async (req, res) => {
    const ctx = await context(req, res, "equipment.edit");
    if (!ctx) return;
    const input = bodyOf(req);
    const id = str(input.id);
    if (!/^[0-9A-Za-z-]+$/.test(id) || !str(input.nameEn) || !str(input.categoryId) || !str(input.unitId)) {
      res.status(400).json({ error: "missing" });
      return;
    }
    const existing = await prisma.device.findUnique({ where: { id } });
    if (existing) {
      res.status(409).json({ error: "duplicate" });
      return;
    }
    const unit = await prisma.unit.findUnique({ where: { id: str(input.unitId) } });
    if (!unit) {
      res.status(400).json({ error: "missing" });
      return;
    }
    const now = new Date();
    await prisma.device.create({
      data: {
        id,
        nameEn: str(input.nameEn),
        nameAr: str(input.nameAr) || str(input.nameEn),
        categoryId: str(input.categoryId),
        unitId: unit.id,
        branchId: unit.branchId,
        model: str(input.model),
        serialNumber: str(input.serialNumber),
        manufacturer: str(input.manufacturer),
        agent: str(input.agent),
        agentPhone: str(input.agentPhone),
        engineerName: str(input.engineerName) || ctx.user.nameEn,
        engineerPhone: str(input.engineerPhone),
        receivingDate: asDate(input.receivingDate) ?? now,
        inServiceDate: asDate(input.inServiceDate) ?? now,
        conditionOnReceipt: str(input.conditionOnReceipt) || "New",
        status: "IN_SERVICE",
        criticality: str(input.criticality) || "MEDIUM",
        functionality: "WORKING",
        location: str(input.location) || "Bench",
        purchasePrice: 0,
        purchaseDate: asDate(input.purchaseDate) ?? now,
        usefulLifeYears: 8,
        notes: str(input.notes),
      },
    });
    await prisma.deviceAssignment.create({ data: { deviceId: id, personId: ctx.user.role === "BIOMED" ? ctx.user.id : "biomed" } });
    await audit(ctx, "create-device", "device", id, str(input.nameEn));
    res.json({ id });
  }));

  app.patch("/api/devices/:id", api(async (req, res) => {
    const ctx = await context(req, res, "equipment.edit");
    if (!ctx) return;
    const device = await deviceInScope(ctx, req.params.id, "equipment.edit");
    if (!device) {
      res.status(404).json({ error: "missing" });
      return;
    }
    const input = bodyOf(req);
    const status = str(input.status);
    const allowed = ["IN_SERVICE", "DOWN", "OUT_OF_SERVICE"];
    await prisma.device.update({
      where: { id: device.id },
      data: {
        nameEn: str(input.nameEn) || device.nameEn,
        nameAr: str(input.nameAr) || device.nameAr,
        model: str(input.model),
        serialNumber: str(input.serialNumber),
        manufacturer: str(input.manufacturer),
        agent: str(input.agent),
        agentPhone: str(input.agentPhone),
        engineerName: str(input.engineerName),
        engineerPhone: str(input.engineerPhone),
        conditionOnReceipt: str(input.conditionOnReceipt) || device.conditionOnReceipt,
        location: str(input.location) || device.location,
        criticality: str(input.criticality) || device.criticality,
        functionality: str(input.functionality) || device.functionality,
        notes: str(input.notes),
        ...(allowed.includes(status) ? { status } : {}),
        ...(asDate(input.receivingDate) ? { receivingDate: asDate(input.receivingDate)! } : {}),
        ...(asDate(input.inServiceDate) ? { inServiceDate: asDate(input.inServiceDate)! } : {}),
      },
    });
    await audit(ctx, "update-device", "device", device.id, "technical fields");
    res.json({ ok: true });
  }));

  app.patch("/api/devices/:id/money", api(async (req, res) => {
    const ctx = await context(req, res, "finance.edit");
    if (!ctx) return;
    const device = await prisma.device.findUnique({ where: { id: req.params.id } });
    if (!device) {
      res.status(404).json({ error: "missing" });
      return;
    }
    const input = bodyOf(req);
    await prisma.device.update({
      where: { id: device.id },
      data: {
        purchasePrice: num(input.purchasePrice, device.purchasePrice),
        usefulLifeYears: Math.max(1, num(input.usefulLifeYears, device.usefulLifeYears)),
        inHouseCostPerTest: input.inHouseCostPerTest === "" || input.inHouseCostPerTest === null ? null : num(input.inHouseCostPerTest),
        sendOutPrice: input.sendOutPrice === "" || input.sendOutPrice === null ? null : num(input.sendOutPrice),
        testsPerMonth: input.testsPerMonth === "" || input.testsPerMonth === null ? null : num(input.testsPerMonth),
        ...(asDate(input.purchaseDate) ? { purchaseDate: asDate(input.purchaseDate)! } : {}),
        warrantyStart: asDate(input.warrantyStart),
        warrantyEnd: asDate(input.warrantyEnd),
      },
    });
    await audit(ctx, "update-cost", "device", device.id, "sample values (EGP)");
    res.json({ ok: true });
  }));

  app.post("/api/devices/:id/custom", api(async (req, res) => {
    const ctx = await context(req, res, "equipment.edit");
    if (!ctx) return;
    const device = await deviceInScope(ctx, req.params.id, "equipment.edit");
    if (!device) {
      res.status(404).json({ error: "missing" });
      return;
    }
    const values = bodyOf(req).values;
    if (!values || typeof values !== "object") {
      res.status(400).json({ error: "missing" });
      return;
    }
    for (const [fieldId, value] of Object.entries(values as Record<string, unknown>)) {
      await prisma.deviceCustomValue.upsert({
        where: { deviceId_fieldId: { deviceId: device.id, fieldId } },
        update: { value: str(value) },
        create: { deviceId: device.id, fieldId, value: str(value) },
      });
    }
    await audit(ctx, "update-custom-fields", "device", device.id, "custom values");
    res.json({ ok: true });
  }));

  app.post("/api/devices/:id/lifecycle", api(async (req, res) => {
    const ctx = await context(req, res, "equipment.edit");
    if (!ctx) return;
    const device = await deviceInScope(ctx, req.params.id, "equipment.edit");
    if (!device) {
      res.status(404).json({ error: "missing" });
      return;
    }
    const input = bodyOf(req);
    const kind = str(input.kind);
    if (!["RECEPTION", "INSTALLATION", "ACCEPTANCE"].includes(kind)) {
      res.status(400).json({ error: "missing" });
      return;
    }
    const row = await prisma.lifecycleRecord.create({
      data: {
        deviceId: device.id,
        kind,
        date: asDate(input.date) ?? new Date(),
        notes: str(input.notes),
        attachment: str(input.attachment),
        recordedBy: ctx.user.nameEn,
      },
    });
    await audit(ctx, "add-lifecycle", "device", device.id, kind);
    res.json({ row });
  }));

  app.post("/api/devices/:id/retirement", api(async (req, res) => {
    const ctx = await context(req, res, "equipment.retire.request");
    if (!ctx) return;
    const device = await deviceInScope(ctx, req.params.id, "equipment.retire.request");
    if (!device) {
      res.status(404).json({ error: "missing" });
      return;
    }
    const reason = str(bodyOf(req).reason);
    if (!reason) {
      res.status(400).json({ error: "missing" });
      return;
    }
    await prisma.device.update({
      where: { id: device.id },
      data: { status: "RETIREMENT_REQUESTED", retirementReason: reason, retirementRequestedAt: new Date(), retirementRequestedBy: ctx.user.nameEn },
    });
    await audit(ctx, "request-retirement", "device", device.id, reason);
    res.json({ ok: true });
  }));

  app.post("/api/devices/:id/retirement/decision", api(async (req, res) => {
    const ctx = await context(req, res, "equipment.retire.approve");
    if (!ctx) return;
    const device = await prisma.device.findUnique({ where: { id: req.params.id } });
    if (!device || device.status !== "RETIREMENT_REQUESTED") {
      res.status(404).json({ error: "missing" });
      return;
    }
    const approve = bodyOf(req).approve !== false;
    await prisma.device.update({
      where: { id: device.id },
      data: approve
        ? { status: "RETIRED", retiredAt: new Date(), retirementApprovedBy: ctx.user.nameEn, functionality: "NOT_WORKING" }
        : { status: "IN_SERVICE", retirementReason: null, retirementRequestedAt: null, retirementRequestedBy: null },
    });
    await audit(ctx, approve ? "approve-retirement" : "reject-retirement", "device", device.id, device.retirementReason ?? "");
    res.json({ ok: true });
  }));

  app.post("/api/devices/:id/replacement", api(async (req, res) => {
    const ctx = await context(req, res, "equipment.replace.request");
    if (!ctx) return;
    const device = await deviceInScope(ctx, req.params.id, "equipment.replace.request");
    if (!device) {
      res.status(404).json({ error: "missing" });
      return;
    }
    const reason = str(bodyOf(req).reason);
    if (!reason) {
      res.status(400).json({ error: "missing" });
      return;
    }
    await prisma.device.update({
      where: { id: device.id },
      data: {
        status: "REPLACEMENT_REQUESTED",
        replacementReason: reason,
        replacementRequestedAt: new Date(),
        replacedByDeviceId: str(bodyOf(req).replacedByDeviceId) || null,
      },
    });
    await audit(ctx, "request-replacement", "device", device.id, reason);
    res.json({ ok: true });
  }));

  app.post("/api/devices/:id/replacement/decision", api(async (req, res) => {
    const ctx = await context(req, res, "equipment.replace.approve");
    if (!ctx) return;
    const device = await prisma.device.findUnique({ where: { id: req.params.id } });
    if (!device || device.status !== "REPLACEMENT_REQUESTED") {
      res.status(404).json({ error: "missing" });
      return;
    }
    const approve = bodyOf(req).approve !== false;
    await prisma.device.update({
      where: { id: device.id },
      data: approve
        ? { status: "REPLACED", replacedAt: new Date(), replacementApprovedBy: ctx.user.nameEn, functionality: "NOT_WORKING" }
        : { status: "IN_SERVICE", replacementReason: null, replacementRequestedAt: null },
    });
    await audit(ctx, approve ? "approve-replacement" : "reject-replacement", "device", device.id, device.replacementReason ?? "");
    res.json({ ok: true });
  }));

  app.post("/api/devices/:id/deploy", api(async (req, res) => {
    const ctx = await context(req, res, "inventory.edit");
    if (!ctx) return;
    const device = await prisma.device.findUnique({ where: { id: req.params.id } });
    if (!device || device.status !== "STORED") {
      res.status(404).json({ error: "missing" });
      return;
    }
    const input = bodyOf(req);
    await prisma.device.update({
      where: { id: device.id },
      data: {
        status: "IN_SERVICE",
        functionality: "WORKING",
        location: str(input.location) || "Bench",
        ...(str(input.unitId) ? { unitId: str(input.unitId) } : {}),
      },
    });
    await audit(ctx, "deploy-stored", "device", device.id, str(input.location) || "Bench");
    res.json({ ok: true });
  }));
}

export function advanceDue(anchor: Date, frequency: string, after: Date): Date {
  let cursor = new Date(anchor.getTime());
  let guard = 0;
  while (cursor <= after && guard < 5000) {
    cursor = addFrequency(cursor, frequency);
    guard += 1;
  }
  return cursor;
}
