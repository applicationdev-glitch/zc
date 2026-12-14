import type { Person } from "@prisma/client";
import { UNIT_SCOPED_ROLES, type Permission, type Role, slaHours } from "../shared/permissions";
import { prisma, type Settings } from "./db";

export type AlertDto = {
  id: string;
  kind: string;
  severity: "HIGH" | "MEDIUM" | "LOW" | "INFO";
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  href: string;
  unitId: string | null;
  deviceId: string | null;
  personId: string | null;
  emailTo: string;
};

function mail(kind: string): string {
  if (kind === "contract" || kind === "warranty") return "finance@nsa-labs.example";
  if (kind === "stock") return "stores@nsa-labs.example";
  if (kind === "training") return "quality@nsa-labs.example";
  return "biomed@nsa-labs.example";
}

export async function collectAlerts(now: Date, settings: Settings): Promise<AlertDto[]> {
  const soon = new Date(now.getTime() + settings.reminderDays * 86400000);
  const monthAhead = new Date(now.getTime() + 30 * 86400000);
  const alerts: AlertDto[] = [];
  const devices = await prisma.device.findMany({ include: { unit: true, assignments: true } });
  const deviceName = new Map(devices.map((device) => [device.id, device]));

  for (const device of devices) {
    if (device.functionality === "NOT_WORKING" || device.status === "DOWN") {
      alerts.push({
        id: `down-${device.id}`,
        kind: "down",
        severity: "HIGH",
        titleEn: `${device.nameEn} is down`,
        titleAr: `${device.nameAr} متوقف`,
        bodyEn: `${device.id} at ${device.unit.nameEn} is not working.`,
        bodyAr: `${device.id} في ${device.unit.nameAr} لا يعمل.`,
        href: `/d/${device.id}`,
        unitId: device.unitId,
        deviceId: device.id,
        personId: null,
        emailTo: mail("down"),
      });
    }
    if (device.warrantyEnd && device.warrantyEnd <= monthAhead && device.warrantyEnd.getTime() > now.getTime() - 14 * 86400000) {
      alerts.push({
        id: `warranty-${device.id}`,
        kind: "warranty",
        severity: device.warrantyEnd < now ? "HIGH" : "MEDIUM",
        titleEn: `Warranty for ${device.nameEn}`,
        titleAr: `ضمان ${device.nameAr}`,
        bodyEn: `Warranty ends ${device.warrantyEnd.toISOString().slice(0, 10)} for ${device.id}.`,
        bodyAr: `ينتهي الضمان في ${device.warrantyEnd.toISOString().slice(0, 10)} للجهاز ${device.id}.`,
        href: `/equipment/${device.id}`,
        unitId: device.unitId,
        deviceId: device.id,
        personId: null,
        emailTo: mail("warranty"),
      });
    }
    if (device.status === "RETIREMENT_REQUESTED" || device.status === "REPLACEMENT_REQUESTED") {
      alerts.push({
        id: `approval-${device.id}`,
        kind: "approval",
        severity: "MEDIUM",
        titleEn: `${device.status === "RETIREMENT_REQUESTED" ? "Retirement" : "Replacement"} waiting for the CEO`,
        titleAr: device.status === "RETIREMENT_REQUESTED" ? "طلب تكهين بانتظار الرئيس التنفيذي" : "طلب استبدال بانتظار الرئيس التنفيذي",
        bodyEn: `${device.nameEn} (${device.id}): ${device.retirementReason || device.replacementReason || ""}`,
        bodyAr: `${device.nameAr} (${device.id}): ${device.retirementReason || device.replacementReason || ""}`,
        href: `/equipment/${device.id}`,
        unitId: device.unitId,
        deviceId: device.id,
        personId: null,
        emailTo: "ceo@nsa-labs.example",
      });
    }
  }

  const failures = await prisma.failureReport.findMany({ where: { status: { not: "CLOSED" }, qcGate: { not: "PENDING" } } });
  for (const failure of failures) {
    const device = deviceName.get(failure.deviceId);
    if (!device) continue;
    const overdue = now.getTime() > failure.startTime.getTime() + slaHours(failure.priority) * 3600000;
    alerts.push({
      id: `failure-${failure.id}`,
      kind: "failure",
      severity: overdue ? "HIGH" : failure.priority === "HIGH" ? "HIGH" : "MEDIUM",
      titleEn: overdue ? `${failure.number} escalated` : `${failure.number} is open`,
      titleAr: overdue ? `${failure.number} تم تصعيده` : `${failure.number} ما زال مفتوحاً`,
      bodyEn: `${device.nameEn}: ${failure.description.slice(0, 180)}`,
      bodyAr: `${device.nameAr}: ${failure.description.slice(0, 180)}`,
      href: `/failures/${failure.id}`,
      unitId: device.unitId,
      deviceId: device.id,
      personId: null,
      emailTo: mail("failure"),
    });
  }

  const plans = await prisma.ppmPlan.findMany();
  for (const plan of plans) {
    const device = deviceName.get(plan.deviceId);
    if (!device) continue;
    if (plan.nextDue >= soon) continue;
    const overdue = plan.nextDue < now;
    const userMaint = plan.frequency === "DAILY" || plan.frequency === "WEEKLY";
    alerts.push({
      id: `ppm-${plan.id}`,
      kind: "ppm",
      severity: overdue ? "HIGH" : "MEDIUM",
      titleEn: overdue ? `PPM overdue · ${device.nameEn}` : `PPM due soon · ${device.nameEn}`,
      titleAr: overdue ? `صيانة متأخرة · ${device.nameAr}` : `صيانة اقترب موعدها · ${device.nameAr}`,
      bodyEn: `${plan.frequency} plan for ${device.id} was due ${plan.nextDue.toISOString().slice(0, 10)}.`,
      bodyAr: `خطة ${plan.frequency} للجهاز ${device.id} استحقّت في ${plan.nextDue.toISOString().slice(0, 10)}.`,
      href: userMaint ? `/ppm/${plan.id}` : "/ppm",
      unitId: device.unitId,
      deviceId: device.id,
      personId: null,
      emailTo: mail("ppm"),
    });
  }

  const calibrations = await prisma.calibrationPlan.findMany();
  for (const plan of calibrations) {
    const device = deviceName.get(plan.deviceId);
    if (!device || plan.nextDue >= soon) continue;
    const overdue = plan.nextDue < now;
    alerts.push({
      id: `cal-${plan.id}`,
      kind: "calibration",
      severity: overdue ? "HIGH" : "MEDIUM",
      titleEn: overdue ? `Calibration overdue · ${device.nameEn}` : `Calibration due soon · ${device.nameEn}`,
      titleAr: overdue ? `معايرة متأخرة · ${device.nameAr}` : `معايرة اقترب موعدها · ${device.nameAr}`,
      bodyEn: `${device.id} next calibration ${plan.nextDue.toISOString().slice(0, 10)}.`,
      bodyAr: `المعايرة القادمة للجهاز ${device.id} في ${plan.nextDue.toISOString().slice(0, 10)}.`,
      href: "/calibration",
      unitId: device.unitId,
      deviceId: device.id,
      personId: null,
      emailTo: "quality@nsa-labs.example",
    });
  }

  const contracts = await prisma.contract.findMany();
  for (const contract of contracts) {
    if (contract.renewalRequested || (contract.endDate <= monthAhead && contract.endDate.getTime() > now.getTime() - 86400000)) {
      alerts.push({
        id: `contract-${contract.id}`,
        kind: "contract",
        severity: contract.endDate < now ? "HIGH" : "MEDIUM",
        titleEn: contract.renewalRequested ? `Renewal requested · ${contract.company}` : `Contract expiring · ${contract.company}`,
        titleAr: contract.renewalRequested ? `طلب تجديد · ${contract.company}` : `عقد يقترب من الانتهاء · ${contract.company}`,
        bodyEn: `${contract.company} ends ${contract.endDate.toISOString().slice(0, 10)}. Sample value ${contract.value} EGP.`,
        bodyAr: `${contract.company} ينتهي في ${contract.endDate.toISOString().slice(0, 10)}. قيمة تجريبية ${contract.value} جنيه.`,
        href: "/contracts",
        unitId: null,
        deviceId: null,
        personId: null,
        emailTo: mail("contract"),
      });
    }
  }

  const items = await prisma.inventoryItem.findMany();
  for (const item of items) {
    if (item.quantity <= 1) {
      alerts.push({
        id: `low-${item.id}`,
        kind: "stock",
        severity: "MEDIUM",
        titleEn: `Low stock · ${item.nameEn}`,
        titleAr: `مخزون منخفض · ${item.nameAr}`,
        bodyEn: `${item.sku} lot ${item.lot} has ${item.quantity} left at ${item.location}.`,
        bodyAr: `${item.sku} تشغيلة ${item.lot} المتبقي ${item.quantity} في ${item.location}.`,
        href: "/inventory",
        unitId: null,
        deviceId: null,
        personId: null,
        emailTo: mail("stock"),
      });
    }
    if (item.expiry && item.expiry < now) {
      alerts.push({
        id: `exp-${item.id}`,
        kind: "stock",
        severity: "HIGH",
        titleEn: `Expired lot · ${item.nameEn}`,
        titleAr: `تشغيلة منتهية · ${item.nameAr}`,
        bodyEn: `Lot ${item.lot} expired ${item.expiry.toISOString().slice(0, 10)}.`,
        bodyAr: `التشغيلة ${item.lot} انتهت في ${item.expiry.toISOString().slice(0, 10)}.`,
        href: "/inventory",
        unitId: null,
        deviceId: null,
        personId: null,
        emailTo: mail("stock"),
      });
    } else if (item.expiry && item.expiry <= soon) {
      alerts.push({
        id: `expsoon-${item.id}`,
        kind: "stock",
        severity: "LOW",
        titleEn: `Lot expiring · ${item.nameEn}`,
        titleAr: `تشغيلة قاربت على الانتهاء · ${item.nameAr}`,
        bodyEn: `Lot ${item.lot} expires ${item.expiry.toISOString().slice(0, 10)}.`,
        bodyAr: `التشغيلة ${item.lot} تنتهي في ${item.expiry.toISOString().slice(0, 10)}.`,
        href: "/inventory",
        unitId: null,
        deviceId: null,
        personId: null,
        emailTo: mail("stock"),
      });
    }
  }

  const stored = await prisma.alert.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
  for (const row of stored) {
    const params = new URLSearchParams(row.href.split("?")[1] ?? "");
    const deviceId = params.get("device");
    const device = deviceId ? deviceName.get(deviceId) : undefined;
    alerts.push({
      id: row.id,
      kind: "training",
      severity: row.severity === "HIGH" ? "HIGH" : "MEDIUM",
      titleEn: row.titleEn,
      titleAr: row.titleAr,
      bodyEn: row.bodyEn,
      bodyAr: row.bodyAr,
      href: row.href,
      unitId: device?.unitId ?? null,
      deviceId: deviceId,
      personId: params.get("person"),
      emailTo: mail("training"),
    });
  }

  return alerts;
}

export function canSeeAlert(
  user: Person,
  perms: Set<string>,
  alert: AlertDto,
  assigned: Set<string>,
): boolean {
  if (user.role === "BIOMED" && alert.deviceId && !assigned.has(alert.deviceId)) return false;
  if (UNIT_SCOPED_ROLES.includes(user.role as Role) && alert.unitId && alert.unitId !== user.unitId) return false;
  const can = (permission: Permission) => perms.has(permission);
  switch (alert.kind) {
    case "contract":
      return can("contracts.view") || can("finance.view");
    case "stock":
      return can("inventory.view");
    case "approval":
      return can("equipment.retire.approve") || can("equipment.replace.approve") || can("contracts.approve") || can("equipment.retire.request") || user.role === "QC";
    case "calibration":
      return can("calibration.view");
    case "ppm":
      return can("ppm.view");
    case "warranty":
      return can("finance.view") || user.role === "CEO" || user.role === "QC" || user.role === "BIOMED";
    case "training":
      if (can("training.edit") || user.role === "CEO" || user.role === "QC" || user.role === "MEDICAL_DIRECTOR") return true;
      if (alert.personId === user.id) return true;
      return user.role === "BIOMED" || user.role === "UNIT_MANAGER";
    case "down":
    case "failure":
      if (user.role === "FINANCE") return alert.kind === "down";
      if (user.role === "INVENTORY") return false;
      return can("alerts.view");
    default:
      return can("alerts.view");
  }
}
