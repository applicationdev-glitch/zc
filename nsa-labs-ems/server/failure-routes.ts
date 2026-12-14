import type { FailureReport } from "@prisma/client";
import type { Express } from "express";
import { slaHours } from "../shared/permissions";
import { api, audit, bodyOf, can, context, deviceInScope, deviceWhere } from "./auth";
import { asDate, bool, num, prisma, str } from "./db";

function present(failure: FailureReport, showCost: boolean) {
  const downtimeDays = failure.confirmedWorkingAt
    ? Math.max(0, (failure.confirmedWorkingAt.getTime() - failure.startTime.getTime()) / 86400000)
    : null;
  const escalated = failure.status !== "CLOSED" && Date.now() > failure.startTime.getTime() + slaHours(failure.priority) * 3600000;
  if (showCost) return { ...failure, downtimeDays, escalated };
  const { repairCost: _cost, ...rest } = failure;
  return { ...rest, downtimeDays, escalated };
}

function nextStatus(failure: {
  qcGate: string;
  correctiveAction: string;
  confirmedWorkingAt: Date | null;
  chemistSignAt: Date | null;
  biomedSignAt: Date | null;
  doctorSignAt: Date | null;
}) {
  if (failure.qcGate === "PENDING") return "OPEN";
  const signs = [failure.chemistSignAt, failure.biomedSignAt, failure.doctorSignAt].filter(Boolean).length;
  if (failure.confirmedWorkingAt && signs === 3) return "CLOSED";
  if (failure.confirmedWorkingAt) return "AWAITING_SIGNOFF";
  if (failure.correctiveAction || failure.biomedSignAt) return "IN_PROGRESS";
  return "OPEN";
}

async function syncDevice(deviceId: string) {
  const openHigh = await prisma.failureReport.count({
    where: { deviceId, status: { not: "CLOSED" }, qcGate: { not: "PENDING" }, priority: "HIGH" },
  });
  const device = await prisma.device.findUnique({ where: { id: deviceId } });
  if (!device || ["RETIRED", "REPLACED", "STORED", "RETIREMENT_REQUESTED", "REPLACEMENT_REQUESTED"].includes(device.status)) return;
  if (openHigh > 0) {
    await prisma.device.update({ where: { id: deviceId }, data: { status: "DOWN", functionality: "NOT_WORKING" } });
    return;
  }
  const openAny = await prisma.failureReport.count({
    where: { deviceId, status: { not: "CLOSED" }, qcGate: { not: "PENDING" } },
  });
  if (openAny === 0 && device.status === "DOWN") {
    await prisma.device.update({ where: { id: deviceId }, data: { status: "IN_SERVICE", functionality: "WORKING" } });
  }
}

async function trainingGap(personId: string, personName: string, deviceId: string, deviceName: string) {
  const trained = await prisma.trainingRecord.findFirst({ where: { personId, deviceId } });
  if (trained) return false;
  const href = `/training?person=${personId}&device=${deviceId}`;
  const existing = await prisma.alert.findFirst({ where: { type: "TRAINING", href } });
  if (!existing) {
    await prisma.alert.create({
      data: {
        type: "TRAINING",
        severity: "HIGH",
        titleEn: "Failure reported without training",
        titleAr: "بلاغ عطل بدون سجل تدريب",
        bodyEn: `${personName} reported a failure on ${deviceName} (${deviceId}) and has no training record for that device.`,
        bodyAr: `${personName} أبلغ عن عطل في ${deviceName} (${deviceId}) ولا يوجد سجل تدريب على هذا الجهاز.`,
        href,
      },
    });
  }
  return true;
}

export function registerFailures(app: Express) {
  app.get("/api/failures", api(async (req, res) => {
    const ctx = await context(req, res, "failure.view");
    if (!ctx) return;
    const rows = await prisma.failureReport.findMany({
      where: { device: deviceWhere(ctx.user) },
      include: { device: { include: { unit: true } }, reportedBy: true },
      orderBy: { startTime: "desc" },
    });
    const showCost = can(ctx, "failure.cost") || can(ctx, "finance.view");
    res.json({ failures: rows.map((row) => ({ ...present(row, showCost), device: row.device, reportedBy: row.reportedBy })) });
  }));

  app.get("/api/failures/:id", api(async (req, res) => {
    const ctx = await context(req, res, "failure.view");
    if (!ctx) return;
    const row = await prisma.failureReport.findUnique({
      where: { id: req.params.id },
      include: { device: { include: { unit: true, branch: true } }, reportedBy: true },
    });
    if (!row) {
      res.status(404).json({ error: "missing" });
      return;
    }
    const visible = await deviceInScope(ctx, row.deviceId, "failure.view");
    if (!visible) {
      res.status(403).json({ error: "forbidden" });
      return;
    }
    const showCost = can(ctx, "failure.cost") || can(ctx, "finance.view");
    res.json({ failure: { ...present(row, showCost), device: row.device, reportedBy: row.reportedBy } });
  }));

  app.post("/api/failures", api(async (req, res) => {
    const ctx = await context(req, res, "failure.report");
    if (!ctx) return;
    const input = bodyOf(req);
    const device = await deviceInScope(ctx, str(input.deviceId), "failure.report");
    if (!device) {
      res.status(403).json({ error: "forbidden" });
      return;
    }
    const description = str(input.description);
    if (!description) {
      res.status(400).json({ error: "missing" });
      return;
    }
    const priority = ["HIGH", "MEDIUM", "LOW"].includes(str(input.priority)) ? str(input.priority) : "MEDIUM";
    const qcGate = ctx.settings.qcMode === "approves" ? "PENDING" : "NA";
    const count = await prisma.failureReport.count();
    const year = new Date().getFullYear();
    const sign = bool(input.signChemist);
    const created = await prisma.failureReport.create({
      data: {
        number: `F-${year}-${String(count + 1).padStart(3, "0")}`,
        deviceId: device.id,
        reportedById: ctx.user.id,
        description,
        startTime: asDate(input.startTime) ?? new Date(),
        operatorName: str(input.operatorName) || ctx.user.nameEn,
        priority,
        immediateAction: str(input.immediateAction),
        backupAvailable: bool(input.backupAvailable),
        photoPath: str(input.photoPath),
        status: "OPEN",
        qcGate,
        chemistSignName: sign ? ctx.user.nameEn : null,
        chemistSignAt: sign ? new Date() : null,
      },
    });
    const trainingAlert = await trainingGap(ctx.user.id, ctx.user.nameEn, device.id, device.nameEn);
    if (qcGate !== "PENDING") await syncDevice(device.id);
    await audit(ctx, "report-failure", "failure", created.id, created.number);
    res.json({ id: created.id, number: created.number, trainingAlert, qcGate });
  }));

  app.post("/api/failures/:id/engineer", api(async (req, res) => {
    const ctx = await context(req, res, "failure.engineer");
    if (!ctx) return;
    const current = await prisma.failureReport.findUnique({ where: { id: req.params.id } });
    if (!current) {
      res.status(404).json({ error: "missing" });
      return;
    }
    const device = await deviceInScope(ctx, current.deviceId, "failure.engineer");
    if (!device) {
      res.status(403).json({ error: "forbidden" });
      return;
    }
    if (current.qcGate === "PENDING") {
      res.status(409).json({ error: "qc_pending" });
      return;
    }
    const input = bodyOf(req);
    const confirmedRaw = asDate(input.confirmedWorkingAt);
    const confirmed = confirmedRaw && confirmedRaw < current.startTime ? current.startTime : confirmedRaw;
    const sign = bool(input.signBiomed);
    const data = {
      reportedToManufacturer: bool(input.reportedToManufacturer),
      reportedToManufacturerAt: asDate(input.reportedToManufacturerAt),
      effectOnPatientResults: str(input.effectOnPatientResults),
      patientResultsAction: str(input.patientResultsAction),
      operatorsTrained: input.operatorsTrained === undefined ? current.operatorsTrained : bool(input.operatorsTrained),
      ncrNeeded: input.ncrNeeded === undefined ? current.ncrNeeded : bool(input.ncrNeeded),
      staffInjured: input.staffInjured === undefined ? current.staffInjured : bool(input.staffInjured),
      correctiveAction: str(input.correctiveAction),
      outOfServiceLabel: bool(input.outOfServiceLabel),
      serviceReportPath: str(input.serviceReportPath),
      delayedResultsReport: str(input.delayedResultsReport),
      confirmedWorkingAt: confirmed,
      biomedSignName: sign ? ctx.user.nameEn : current.biomedSignName,
      biomedSignAt: sign ? new Date() : current.biomedSignAt,
    };
    const status = nextStatus({ ...current, ...data, qcGate: current.qcGate });
    await prisma.failureReport.update({ where: { id: current.id }, data: { ...data, status } });
    await syncDevice(current.deviceId);
    await audit(ctx, "engineer-failure", "failure", current.id, status);
    res.json({ ok: true, status });
  }));

  app.post("/api/failures/:id/patient", api(async (req, res) => {
    const ctx = await context(req, res, "failure.patient");
    if (!ctx) return;
    const current = await prisma.failureReport.findUnique({ where: { id: req.params.id } });
    if (!current) {
      res.status(404).json({ error: "missing" });
      return;
    }
    const device = await deviceInScope(ctx, current.deviceId, "failure.patient");
    if (!device) {
      res.status(403).json({ error: "forbidden" });
      return;
    }
    const input = bodyOf(req);
    await prisma.failureReport.update({
      where: { id: current.id },
      data: {
        effectOnPatientResults: str(input.effectOnPatientResults),
        patientResultsAction: str(input.patientResultsAction),
      },
    });
    await audit(ctx, "patient-effect", "failure", current.id, "reviewed effect on patient results");
    res.json({ ok: true });
  }));

  app.post("/api/failures/:id/sign", api(async (req, res) => {
    const ctx = await context(req, res);
    if (!ctx) return;
    const current = await prisma.failureReport.findUnique({ where: { id: req.params.id } });
    if (!current) {
      res.status(404).json({ error: "missing" });
      return;
    }
    const which = str(bodyOf(req).role);
    const needed =
      which === "chemist" ? "failure.sign.chemist" : which === "biomed" ? "failure.sign.biomed" : which === "doctor" ? "failure.sign.doctor" : "";
    if (!needed || !ctx.perms.has(needed)) {
      res.status(403).json({ error: "forbidden" });
      return;
    }
    const device = await deviceInScope(ctx, current.deviceId, needed as "failure.sign.chemist");
    if (!device) {
      res.status(403).json({ error: "forbidden" });
      return;
    }
    const data =
      which === "chemist"
        ? { chemistSignName: ctx.user.nameEn, chemistSignAt: new Date() }
        : which === "biomed"
          ? { biomedSignName: ctx.user.nameEn, biomedSignAt: new Date() }
          : { doctorSignName: ctx.user.nameEn, doctorSignAt: new Date() };
    const merged = { ...current, ...data };
    const status = nextStatus(merged);
    await prisma.failureReport.update({ where: { id: current.id }, data: { ...data, status } });
    await syncDevice(current.deviceId);
    await audit(ctx, `sign-${which}`, "failure", current.id, status);
    res.json({ ok: true, status });
  }));

  app.post("/api/failures/:id/qc", api(async (req, res) => {
    const ctx = await context(req, res, "failure.qc");
    if (!ctx) return;
    const current = await prisma.failureReport.findUnique({ where: { id: req.params.id } });
    if (!current) {
      res.status(404).json({ error: "missing" });
      return;
    }
    const input = bodyOf(req);
    const approve = str(input.decision) !== "note";
    const qcGate = ctx.settings.qcMode === "approves" && approve ? "APPROVED" : current.qcGate === "PENDING" && !approve ? "PENDING" : "NA";
    await prisma.failureReport.update({
      where: { id: current.id },
      data: {
        qcGate: ctx.settings.qcMode === "approves" ? (approve ? "APPROVED" : "PENDING") : "NA",
        qcNote: str(input.note),
        qcBy: ctx.user.nameEn,
        qcAt: new Date(),
      },
    });
    if (qcGate === "APPROVED" || ctx.settings.qcMode !== "approves") await syncDevice(current.deviceId);
    await audit(ctx, "qc-failure", "failure", current.id, str(input.note) || qcGate);
    res.json({ ok: true });
  }));

  app.post("/api/failures/:id/cost", api(async (req, res) => {
    const ctx = await context(req, res, "failure.cost");
    if (!ctx) return;
    const current = await prisma.failureReport.findUnique({ where: { id: req.params.id } });
    if (!current) {
      res.status(404).json({ error: "missing" });
      return;
    }
    const repairCost = num(bodyOf(req).repairCost);
    await prisma.failureReport.update({ where: { id: current.id }, data: { repairCost } });
    await audit(ctx, "repair-cost", "failure", current.id, `${repairCost} EGP sample`);
    res.json({ ok: true });
  }));
}
