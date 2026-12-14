import { occurrencesInRange, overlapDays, type Period } from "../shared/time";

type DeviceRef = { id: string; unitId: string; status: string };
type PlanRef = { id: string; deviceId: string; frequency: string; anchorDate: Date };
type DoneRef = { planId: string; completedAt: Date; qcGate: string };
type FailureRef = {
  deviceId: string;
  startTime: Date;
  confirmedWorkingAt: Date | null;
  status: string;
  qcGate: string;
};

export type UnitScore = {
  unitId: string;
  value: number | null;
  completed: number;
  total: number;
};

export type DeviceScore = {
  deviceId: string;
  unitId: string;
  value: number | null;
  completed: number;
  total: number;
  downtimeDays: number;
};

function active(devices: DeviceRef[]): DeviceRef[] {
  return devices.filter((device) => !["STORED", "RETIRED", "REPLACED"].includes(device.status));
}

export function buildKpi(input: {
  period: Period;
  now: Date;
  formula: "downtime_days" | "down_count";
  devices: DeviceRef[];
  plans: PlanRef[];
  completions: DoneRef[];
  failures: FailureRef[];
}) {
  const devices = active(input.devices);
  const deviceIds = new Set(devices.map((device) => device.id));
  const byUnit = new Map<string, DeviceRef[]>();
  for (const device of devices) {
    const list = byUnit.get(device.unitId) ?? [];
    list.push(device);
    byUnit.set(device.unitId, list);
  }

  const ppmByDevice = new Map<string, { completed: number; total: number }>();
  for (const device of devices) ppmByDevice.set(device.id, { completed: 0, total: 0 });
  for (const plan of input.plans) {
    if (!deviceIds.has(plan.deviceId)) continue;
    const due = occurrencesInRange(plan.anchorDate, plan.frequency, input.period.start, input.period.end, input.now);
    if (due.length === 0) continue;
    const done = input.completions.filter(
      (row) =>
        row.planId === plan.id &&
        row.qcGate !== "PENDING" &&
        row.completedAt >= input.period.start &&
        row.completedAt < input.period.end,
    ).length;
    const bucket = ppmByDevice.get(plan.deviceId)!;
    bucket.total += due.length;
    bucket.completed += Math.min(due.length, done);
  }

  const cmByDevice = new Map<string, { completed: number; total: number }>();
  for (const device of devices) cmByDevice.set(device.id, { completed: 0, total: 0 });
  for (const failure of input.failures) {
    if (!deviceIds.has(failure.deviceId) || failure.qcGate === "PENDING") continue;
    if (failure.startTime < input.period.start || failure.startTime >= input.period.end) continue;
    const bucket = cmByDevice.get(failure.deviceId)!;
    bucket.total += 1;
    if (failure.status === "CLOSED") bucket.completed += 1;
  }

  const downByDevice = new Map<string, number>();
  for (const device of devices) downByDevice.set(device.id, 0);
  for (const failure of input.failures) {
    if (!deviceIds.has(failure.deviceId) || failure.qcGate === "PENDING") continue;
    const end = failure.confirmedWorkingAt ?? input.now;
    const days = overlapDays(failure.startTime, end, input.period.start, input.period.end);
    downByDevice.set(failure.deviceId, (downByDevice.get(failure.deviceId) ?? 0) + days);
  }

  const ratio = (completed: number, total: number): number | null => (total === 0 ? null : (completed / total) * 100);

  const ppmDevices: DeviceScore[] = devices.map((device) => {
    const bucket = ppmByDevice.get(device.id)!;
    return {
      deviceId: device.id,
      unitId: device.unitId,
      value: ratio(bucket.completed, bucket.total),
      completed: bucket.completed,
      total: bucket.total,
      downtimeDays: 0,
    };
  });
  const cmDevices: DeviceScore[] = devices.map((device) => {
    const bucket = cmByDevice.get(device.id)!;
    return {
      deviceId: device.id,
      unitId: device.unitId,
      value: ratio(bucket.completed, bucket.total),
      completed: bucket.completed,
      total: bucket.total,
      downtimeDays: 0,
    };
  });
  const failureDevices: DeviceScore[] = devices.map((device) => {
    const downtimeDays = downByDevice.get(device.id) ?? 0;
    if (input.formula === "down_count") {
      const down = downtimeDays > 0 ? 1 : 0;
      return { deviceId: device.id, unitId: device.unitId, value: down * 100, completed: down, total: 1, downtimeDays };
    }
    return {
      deviceId: device.id,
      unitId: device.unitId,
      value: input.period.days === 0 ? null : (downtimeDays / input.period.days) * 100,
      completed: downtimeDays,
      total: input.period.days,
      downtimeDays,
    };
  });

  function unitsFor(rows: DeviceScore[], mode: "ppm" | "cm" | "failure"): UnitScore[] {
    return [...byUnit.entries()].map(([unitId, unitDevices]) => {
      const mine = rows.filter((row) => row.unitId === unitId);
      if (mode === "failure") {
        const downtime = mine.reduce((sum, row) => sum + row.downtimeDays, 0);
        if (input.formula === "down_count") {
          const down = mine.filter((row) => row.downtimeDays > 0).length;
          return { unitId, value: unitDevices.length ? (down / unitDevices.length) * 100 : null, completed: down, total: unitDevices.length };
        }
        const total = unitDevices.length * input.period.days;
        return { unitId, value: total ? (downtime / total) * 100 : null, completed: downtime, total };
      }
      const completed = mine.reduce((sum, row) => sum + row.completed, 0);
      const total = mine.reduce((sum, row) => sum + row.total, 0);
      return { unitId, value: ratio(completed, total), completed, total };
    });
  }

  const overall = (units: UnitScore[]) => {
    const completed = units.reduce((sum, unit) => sum + unit.completed, 0);
    const total = units.reduce((sum, unit) => sum + unit.total, 0);
    return total === 0 ? null : (completed / total) * 100;
  };

  const ppmUnits = unitsFor(ppmDevices, "ppm");
  const cmUnits = unitsFor(cmDevices, "cm");
  const failureUnits = unitsFor(failureDevices, "failure");

  return {
    period: {
      key: input.period.key,
      days: input.period.days,
      start: input.period.start.toISOString(),
      end: input.period.end.toISOString(),
    },
    formula: input.formula,
    ppm: { target: 90, overall: overall(ppmUnits), units: ppmUnits, devices: ppmDevices },
    cm: { target: 90, overall: overall(cmUnits), units: cmUnits, devices: cmDevices },
    failure: {
      target: 20,
      overall: overall(failureUnits),
      units: failureUnits,
      devices: failureDevices,
    },
  };
}
