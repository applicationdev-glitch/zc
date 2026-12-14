import type { Prisma } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { UNIT_SCOPED_ROLES, type Permission, type Role } from "../shared/permissions";
import { prisma, readSettings, type Settings } from "./db";

export type SessionUser = Prisma.PersonGetPayload<{ include: { unit: true } }>;

export type Ctx = {
  req: Request;
  res: Response;
  user: SessionUser;
  perms: Set<string>;
  settings: Settings;
};

export function api(handler: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next);
  };
}

export function bodyOf(req: Request): Record<string, unknown> {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) return req.body as Record<string, unknown>;
  return {};
}

export async function context(req: Request, res: Response, permission?: Permission): Promise<Ctx | null> {
  const userId = req.cookies?.ems_user ?? "";
  const user = userId
    ? await prisma.person.findUnique({ where: { id: userId }, include: { unit: true } })
    : null;
  if (!user) {
    res.status(401).json({ error: "auth" });
    return null;
  }
  const rows = await prisma.rolePermission.findMany({ where: { role: user.role, allowed: true } });
  const perms = new Set(rows.map((row) => row.permission));
  if (permission && !perms.has(permission)) {
    res.status(403).json({ error: "forbidden" });
    return null;
  }
  const settings = await readSettings();
  return { req, res, user, perms, settings };
}

export function can(ctx: Ctx, permission: Permission): boolean {
  return ctx.perms.has(permission);
}

export function deviceWhere(user: SessionUser): Prisma.DeviceWhereInput {
  if (UNIT_SCOPED_ROLES.includes(user.role as Role) && user.unitId) return { unitId: user.unitId };
  if (user.role === "BIOMED") return { assignments: { some: { personId: user.id } } };
  return {};
}

export async function deviceInScope(ctx: Ctx, deviceId: string, permission: Permission) {
  if (!ctx.perms.has(permission)) return null;
  const device = await prisma.device.findFirst({
    where: { id: deviceId, ...deviceWhere(ctx.user) },
    include: { unit: true, category: true, branch: true, assignments: true },
  });
  return device;
}

export async function audit(ctx: Ctx, action: string, entity: string, entityId: string, detail: string) {
  await prisma.auditLog.create({
    data: {
      actorId: ctx.user.id,
      actorName: ctx.user.nameEn,
      actorRole: ctx.user.role,
      action,
      entity,
      entityId,
      detail,
    },
  });
}

export function baseUrl(req: Request): string {
  const configured = process.env.BASE_URL?.replace(/\/$/, "");
  if (configured) return configured;
  return `${req.protocol}://${req.get("host")}`;
}

export function deny(res: Response, status: number, error: string) {
  res.status(status).json({ error });
}
