import type { Express, Request, Response } from "express";
import express from "express";
import fs from "fs";
import path from "path";
import QRCode from "qrcode";
import { CONFIGURABLE_ROLES, PERMISSIONS, type Role } from "../shared/permissions";
import { periodFromKey } from "../shared/time";
import { canSeeAlert, collectAlerts } from "./alerts";
import { api, audit, baseUrl, bodyOf, can, context, deviceWhere } from "./auth";
import { bool, num, prisma, readSettings, str } from "./db";
import { buildKpi } from "./kpi";
import { buildFinance } from "./money";
import { registerEquipment } from "./equipment-routes";
import { registerFailures } from "./failure-routes";
import { registerWork } from "./work-routes";

async function assignedIds(personId: string): Promise<Set<string>> {
  const rows = await prisma.deviceAssignment.findMany({ where: { personId }, select: { deviceId: true } });
  return new Set(rows.map((row) => row.deviceId));
}

export function registerRoutes(app: Express, root: string) {
  const uploadDir = path.join(root, "public", "uploads");
  fs.mkdirSync(uploadDir, { recursive: true });

  app.get("/api/health", api(async (_req, res) => {
    res.json({ ok: true });
  }));

  app.get("/api/directory", api(async (_req, res) => {
    const [people, branches, units, categories] = await Promise.all([
      prisma.person.findMany({ include: { unit: true }, orderBy: { nameEn: "asc" } }),
      prisma.branch.findMany({ orderBy: { nameEn: "asc" } }),
      prisma.unit.findMany({ orderBy: { code: "asc" } }),
      prisma.category.findMany({ include: { fields: true }, orderBy: { nameEn: "asc" } }),
    ]);
    res.json({
      people: people.map((person) => ({
        id: person.id,
        nameEn: person.nameEn,
        nameAr: person.nameAr,
        role: person.role,
        unitId: person.unitId,
        unitEn: person.unit?.nameEn ?? "",
        unitAr: person.unit?.nameAr ?? "",
        email: person.email,
        phone: person.phone,
      })),
      branches,
      units,
      categories,
    });
  }));

  app.post("/api/session", api(async (req, res) => {
    const person = await prisma.person.findUnique({ where: { id: str(bodyOf(req).personId) } });
    if (!person) {
      res.status(404).json({ error: "missing" });
      return;
    }
    res.cookie("ems_user", person.id, { httpOnly: true, sameSite: "lax", path: "/" });
    await prisma.auditLog.create({
      data: {
        actorId: person.id,
        actorName: person.nameEn,
        actorRole: person.role,
        action: "sign-in",
        entity: "session",
        entityId: person.id,
        detail: `${person.nameEn} signed in as ${person.role}`,
      },
    });
    res.json({ ok: true, id: person.id });
  }));

  app.delete("/api/session", api(async (req, res) => {
    const ctx = await context(req, res);
    if (!ctx) return;
    await audit(ctx, "sign-out", "session", ctx.user.id, `${ctx.user.nameEn} signed out`);
    res.clearCookie("ems_user", { path: "/" });
    res.json({ ok: true });
  }));

  app.get("/api/me", api(async (req, res) => {
    const ctx = await context(req, res);
    if (!ctx) return;
    res.json({
      person: {
        id: ctx.user.id,
        nameEn: ctx.user.nameEn,
        nameAr: ctx.user.nameAr,
        role: ctx.user.role,
        unitId: ctx.user.unitId,
        unitEn: ctx.user.unit?.nameEn ?? "",
        unitAr: ctx.user.unit?.nameAr ?? "",
        email: ctx.user.email,
        phone: ctx.user.phone,
      },
      permissions: [...ctx.perms],
      settings: ctx.settings,
    });
  }));

  app.post("/api/upload", express.raw({ type: () => true, limit: "8mb" }), api(async (req, res) => {
    const ctx = await context(req, res);
    if (!ctx) return;
    const original = String(req.header("x-filename") || "upload.bin").replace(/[^a-zA-Z0-9._-]/g, "_");
    const filename = `${Date.now()}-${original}`;
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      res.status(400).json({ error: "missing" });
      return;
    }
    await fs.promises.writeFile(path.join(uploadDir, filename), req.body);
    await audit(ctx, "upload", "file", filename, original);
    res.json({ path: `/uploads/${filename}` });
  }));

  app.get("/api/dashboard", api(async (req, res) => {
    const ctx = await context(req, res, "dashboard.view");
    if (!ctx) return;
    const now = new Date();
    const mine = await assignedIds(ctx.user.id);
    const alerts = (await collectAlerts(now, ctx.settings)).filter((alert) => canSeeAlert(ctx.user, ctx.perms, alert, mine));
    const count = (kind: string, severity?: string) =>
      alerts.filter((alert) => alert.kind === kind && (!severity || alert.severity === severity)).length;
    const tiles: { key: string; count: number; tone: string; href: string }[] = [
      { key: "down", count: count("down"), tone: "danger", href: "/equipment?status=DOWN" },
      { key: "openFailures", count: count("failure"), tone: "warn", href: "/failures" },
      { key: "escalated", count: alerts.filter((alert) => alert.kind === "failure" && alert.titleEn.includes("escalated")).length, tone: "danger", href: "/failures" },
    ];
    if (can(ctx, "ppm.view")) tiles.push({ key: "ppmOverdue", count: alerts.filter((a) => a.kind === "ppm" && a.severity === "HIGH").length, tone: "warn", href: "/ppm" });
    if (can(ctx, "calibration.view")) tiles.push({ key: "calOverdue", count: alerts.filter((a) => a.kind === "calibration" && a.severity === "HIGH").length, tone: "warn", href: "/calibration" });
    if (can(ctx, "contracts.view")) tiles.push({ key: "contracts", count: count("contract"), tone: "info", href: "/contracts" });
    if (can(ctx, "training.view")) tiles.push({ key: "training", count: count("training"), tone: "warn", href: "/training" });
    if (can(ctx, "inventory.view")) tiles.push({ key: "stock", count: count("stock"), tone: "info", href: "/inventory" });

    let kpis = null;
    if (can(ctx, "kpi.view")) {
      const period = periodFromKey(undefined, now);
      const devices = await prisma.device.findMany({ where: deviceWhere(ctx.user) });
      const ids = devices.map((device) => device.id);
      const [plans, completions, failures] = await Promise.all([
        prisma.ppmPlan.findMany({ where: { deviceId: { in: ids } } }),
        prisma.ppmCompletion.findMany({ where: { deviceId: { in: ids } } }),
        prisma.failureReport.findMany({ where: { deviceId: { in: ids } } }),
      ]);
      const report = buildKpi({ period, now, formula: ctx.settings.failureFormula, devices, plans, completions, failures });
      kpis = { period: period.key, ppm: report.ppm.overall, cm: report.cm.overall, failure: report.failure.overall, targets: { ppm: 90, cm: 90, failure: 20 } };
    }

    let costs = null;
    if (can(ctx, "finance.view")) {
      const finance = await financePayload(now);
      costs = {
        underContractPct: finance.underContractPct,
        bookValue: finance.bookValue,
        downtimeCost: finance.downtimeCost,
        currencyNote: finance.currencyNote,
      };
    }

    const approvals = {
      retirements: can(ctx, "equipment.retire.approve")
        ? await prisma.device.findMany({ where: { status: "RETIREMENT_REQUESTED" } })
        : [],
      replacements: can(ctx, "equipment.replace.approve")
        ? await prisma.device.findMany({ where: { status: "REPLACEMENT_REQUESTED" } })
        : [],
      renewals: can(ctx, "contracts.approve") ? await prisma.contract.findMany({ where: { renewalRequested: true } }) : [],
    };

    const failures = await prisma.failureReport.findMany({
      where: { device: deviceWhere(ctx.user) },
      include: { device: { include: { unit: true } } },
      orderBy: { startTime: "desc" },
      take: 6,
    });
    res.json({ tiles, kpis, costs, approvals, alerts: alerts.slice(0, 8), failures });
  }));

  app.get("/api/kpis", api(async (req, res) => {
    const ctx = await context(req, res, "kpi.view");
    if (!ctx) return;
    const now = new Date();
    const period = periodFromKey(typeof req.query.period === "string" ? req.query.period : undefined, now);
    const devices = await prisma.device.findMany({ where: deviceWhere(ctx.user), include: { unit: true } });
    const ids = devices.map((device) => device.id);
    const [plans, completions, failures] = await Promise.all([
      prisma.ppmPlan.findMany({ where: { deviceId: { in: ids } } }),
      prisma.ppmCompletion.findMany({ where: { deviceId: { in: ids } } }),
      prisma.failureReport.findMany({ where: { deviceId: { in: ids } } }),
    ]);
    const report = buildKpi({ period, now, formula: ctx.settings.failureFormula, devices, plans, completions, failures });
    res.json({
      ...report,
      devices: devices.map((device) => ({
        id: device.id,
        nameEn: device.nameEn,
        nameAr: device.nameAr,
        unitId: device.unitId,
        unitEn: device.unit.nameEn,
        unitAr: device.unit.nameAr,
      })),
      units: [...new Map(devices.map((device) => [device.unitId, { id: device.unitId, nameEn: device.unit.nameEn, nameAr: device.unit.nameAr }])).values()],
    });
  }));

  app.get("/api/finance", api(async (req, res) => {
    const ctx = await context(req, res, "finance.view");
    if (!ctx) return;
    const finance = await financePayload(new Date());
    const devices = await prisma.device.findMany({ include: { unit: true } });
    res.json({
      ...finance,
      devices: devices.map((device) => ({
        id: device.id,
        nameEn: device.nameEn,
        nameAr: device.nameAr,
        unitEn: device.unit.nameEn,
        unitAr: device.unit.nameAr,
        status: device.status,
      })),
    });
  }));

  app.get("/api/alerts", api(async (req, res) => {
    const ctx = await context(req, res, "alerts.view");
    if (!ctx) return;
    const mine = await assignedIds(ctx.user.id);
    const alerts = (await collectAlerts(new Date(), ctx.settings)).filter((alert) => canSeeAlert(ctx.user, ctx.perms, alert, mine));
    res.json({ alerts });
  }));

  app.get("/api/audit", api(async (req, res) => {
    const ctx = await context(req, res, "audit.view");
    if (!ctx) return;
    const entity = typeof req.query.entity === "string" ? req.query.entity : "";
    const rows = await prisma.auditLog.findMany({
      where: entity ? { entity } : undefined,
      orderBy: { createdAt: "desc" },
      take: 300,
    });
    res.json({ rows });
  }));

  app.get("/api/settings", api(async (req, res) => {
    const ctx = await context(req, res, "settings.manage");
    if (!ctx) return;
    const [categories, permissions] = await Promise.all([
      prisma.category.findMany({ include: { fields: { orderBy: { labelEn: "asc" } } }, orderBy: { nameEn: "asc" } }),
      prisma.rolePermission.findMany(),
    ]);
    res.json({ settings: ctx.settings, categories, permissions, configurableRoles: CONFIGURABLE_ROLES, allPermissions: PERMISSIONS });
  }));

  app.patch("/api/settings", api(async (req, res) => {
    const ctx = await context(req, res, "settings.manage");
    if (!ctx) return;
    const input = bodyOf(req);
    const next = {
      failureFormula: str(input.failureFormula) === "down_count" ? "down_count" : "downtime_days",
      qcMode: str(input.qcMode) === "approves" ? "approves" : "review_only",
      partsEnabled: bool(input.partsEnabled) ? "true" : "false",
      reminderDays: String(Math.max(1, num(input.reminderDays, 7))),
    };
    for (const [key, value] of Object.entries(next)) {
      await prisma.appSetting.upsert({ where: { key }, update: { value }, create: { key, value } });
    }
    await audit(ctx, "update-settings", "settings", "app", JSON.stringify(next));
    res.json({ settings: await readSettings() });
  }));

  app.put("/api/roles/:role", api(async (req, res) => {
    const ctx = await context(req, res, "settings.roles");
    if (!ctx) return;
    const role = req.params.role as Role;
    if (!CONFIGURABLE_ROLES.includes(role)) {
      res.status(400).json({ error: "fixed_role" });
      return;
    }
    const requested = new Set(Array.isArray(bodyOf(req).permissions) ? (bodyOf(req).permissions as unknown[]).map(String) : []);
    await prisma.rolePermission.deleteMany({ where: { role } });
    await prisma.rolePermission.createMany({
      data: PERMISSIONS.map((permission) => ({ role, permission, allowed: requested.has(permission) })),
    });
    await audit(ctx, "update-role", "role", role, [...requested].join(", "));
    res.json({ ok: true });
  }));

  app.post("/api/custom-fields", api(async (req, res) => {
    const ctx = await context(req, res, "settings.manage");
    if (!ctx) return;
    const input = bodyOf(req);
    const key = str(input.key).toLowerCase().replace(/[^a-z0-9_]/g, "");
    if (!str(input.categoryId) || !key || !str(input.labelEn)) {
      res.status(400).json({ error: "missing" });
      return;
    }
    const field = await prisma.customField.create({
      data: {
        categoryId: str(input.categoryId),
        key,
        labelEn: str(input.labelEn),
        labelAr: str(input.labelAr) || str(input.labelEn),
        fieldType: str(input.fieldType) || "text",
        options: str(input.options),
      },
    });
    await audit(ctx, "add-custom-field", "custom-field", field.id, field.labelEn);
    res.json({ field });
  }));

  app.delete("/api/custom-fields/:id", api(async (req, res) => {
    const ctx = await context(req, res, "settings.manage");
    if (!ctx) return;
    await prisma.customField.delete({ where: { id: req.params.id } });
    await audit(ctx, "delete-custom-field", "custom-field", req.params.id, "removed");
    res.json({ ok: true });
  }));

  app.get("/api/labels", api(async (req, res) => {
    const ctx = await context(req, res, "equipment.view");
    if (!ctx) return;
    const devices = await prisma.device.findMany({ where: deviceWhere(ctx.user), orderBy: { id: "asc" } });
    const origin = baseUrl(req);
    const labels = await Promise.all(
      devices.map(async (device) => {
        const url = `${origin}/d/${device.id}`;
        const dataUrl = await QRCode.toDataURL(url, { margin: 1, width: 280 });
        return { id: device.id, nameEn: device.nameEn, nameAr: device.nameAr, url, dataUrl };
      }),
    );
    res.json({ labels });
  }));

  registerEquipment(app);
  registerFailures(app);
  registerWork(app);
}

async function financePayload(now: Date) {
  const [devices, failures, issues, contracts] = await Promise.all([
    prisma.device.findMany(),
    prisma.failureReport.findMany(),
    prisma.stockIssue.findMany(),
    prisma.contract.findMany({ include: { devices: true } }),
  ]);
  return buildFinance({
    now,
    devices,
    failures,
    issues,
    contracts: contracts.map((contract) => ({
      id: contract.id,
      value: contract.value,
      status: contract.status,
      deviceIds: contract.devices.map((link) => link.deviceId),
    })),
  });
}

export async function qrPayload(req: Request, res: Response, deviceId: string) {
  const device = await prisma.device.findUnique({ where: { id: deviceId } });
  if (!device) {
    res.status(404).json({ error: "missing" });
    return;
  }
  const url = `${baseUrl(req)}/d/${device.id}`;
  const dataUrl = await QRCode.toDataURL(url, { margin: 1, width: 320 });
  res.json({ url, dataUrl, id: device.id, nameEn: device.nameEn, nameAr: device.nameAr });
}
