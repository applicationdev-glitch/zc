import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();

export type Settings = {
  failureFormula: "downtime_days" | "down_count";
  qcMode: "approves" | "review_only";
  partsEnabled: boolean;
  reminderDays: number;
};

export async function readSettings(): Promise<Settings> {
  const rows = await prisma.appSetting.findMany();
  const map = new Map(rows.map((row) => [row.key, row.value]));
  const reminder = Number(map.get("reminderDays") || 7);
  return {
    failureFormula: map.get("failureFormula") === "down_count" ? "down_count" : "downtime_days",
    qcMode: map.get("qcMode") === "approves" ? "approves" : "review_only",
    partsEnabled: map.get("partsEnabled") !== "false",
    reminderDays: Number.isFinite(reminder) ? Math.max(1, reminder) : 7,
  };
}

export function str(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.trim() : fallback;
}

export function num(value: unknown, fallback = 0): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function bool(value: unknown): boolean {
  return value === true || value === "true" || value === "on" || value === 1;
}

export function asDate(value: unknown): Date | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function money(value: number): number {
  return Math.round(value * 100) / 100;
}
