export type SchedulingMode = "abstract_windows" | "clock_driven";
export type WindowDensityMode = "standard" | "high";

export interface WindowDensitySlotProfile {
  comms_policy?: string;
  /** slot_id → allowed action types; actions that don't match are nulled at resolution time */
  slot_type_restrictions?: Record<string, string[]>;
}

export interface WindowDensityConfig {
  mode: WindowDensityMode;
  high_density_windows?: WindowDefinition[];
  slot_profiles?: Record<string, WindowDensitySlotProfile>;
}

export interface UncoveredHoursRule {
  start: string;
  end: string;
  behavior: "no_slot_execution" | "carry_forward_previous_window";
}

export interface ClockPolicy {
  timezone: string;
  uncovered_hours_policy: "explicit_gap" | "best_effort";
  uncovered_hours?: UncoveredHoursRule[];
}

export interface WindowDefinition {
  id: string;
  duration_hours: number;
  start: string;
  end: string;
  wraps_next_day: boolean;
  /** High-density mode: which 4-window matrix key this sub-window maps to */
  matrix_key?: string;
  /** High-density mode: slot profile name from window_density.slot_profiles */
  slot_profile?: string;
}

export interface SlotContract {
  slots: SlotDefinition[];
  legacy_slot_aliases?: Record<string, string>;
}

export interface CommsPolicyContract {
  allowed_values: string[];
}

export interface SlotDefinition {
  id: string;
  role: string;
  required: boolean;
  allowed_action_types: string[];
  preferred_action_type?: string;
  fallback_action_type?: string;
}

export interface WindowContract {
  version: number;
  scheduling_mode: SchedulingMode;
  clock_policy?: ClockPolicy;
  windows: WindowDefinition[];
  window_density?: WindowDensityConfig;
  slot_contract: SlotContract;
  comms_policy_contract?: CommsPolicyContract;
}

/**
 * Returns the effective window list based on the active density strategy.
 * In high-density mode, uses the sub-windows from window_density.high_density_windows.
 * In standard mode (or if high_density_windows is absent), falls back to contract.windows.
 */
export function getActiveWindows(contract: WindowContract): WindowDefinition[] {
  if (
    contract.window_density?.mode === "high" &&
    contract.window_density.high_density_windows?.length
  ) {
    return contract.window_density.high_density_windows;
  }
  return contract.windows;
}

export interface ClockContext {
  date: string;
  day: string;
  window: string | null;
  is_uncovered_gap: boolean;
  timezone: string;
  now_iso: string;
}

export interface ResolveClockOptions {
  now?: Date;
  logical_window_id?: string;
}

interface ZonedParts {
  date: string;
  weekday: string;
  hour: number;
  minute: number;
}

function parseHHMM(value: string): number {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) {
    throw new Error(`Invalid HH:MM value: ${value}`);
  }
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour * 60 + minute;
}

function inWindow(minuteOfDay: number, window: WindowDefinition): boolean {
  const start = parseHHMM(window.start);
  const end = parseHHMM(window.end);

  if (!window.wraps_next_day) {
    return minuteOfDay >= start && minuteOfDay < end;
  }

  return minuteOfDay >= start || minuteOfDay < end;
}

function getZonedParts(now: Date, timezone: string): ZonedParts {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "long",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(now);
  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "";
  const hourRaw = parts.find((p) => p.type === "hour")?.value ?? "00";
  const minuteRaw = parts.find((p) => p.type === "minute")?.value ?? "00";

  const date = ["year", "month", "day"].map(key => parts.find(p => p.type === key)?.value).join("-");
  return {
    date,
    weekday: weekday.toLowerCase(),
    hour: Number(hourRaw),
    minute: Number(minuteRaw),
  };
}

export function resolveWindowForMinute(
  minuteOfDay: number,
  windows: WindowDefinition[],
): string | null {
  for (const window of windows) {
    if (inWindow(minuteOfDay, window)) {
      return window.id;
    }
  }
  return null;
}

export function resolveClockContext(
  contract: WindowContract,
  options: ResolveClockOptions = {},
): ClockContext {
  const now = options.now ?? new Date();
  const timezone = contract.clock_policy?.timezone ?? "UTC";
  const zoned = getZonedParts(now, timezone);
  const minuteOfDay = zoned.hour * 60 + zoned.minute;

  if (contract.scheduling_mode === "abstract_windows" && options.logical_window_id) {
    return {
      date: zoned.date,
      day: zoned.weekday,
      window: options.logical_window_id,
      is_uncovered_gap: false,
      timezone,
      now_iso: now.toISOString(),
    };
  }

  const active = getActiveWindows(contract);
  const resolvedWindow = resolveWindowForMinute(minuteOfDay, active);
  const isGap = resolvedWindow === null;
  const slot = active.find(w => w.id === resolvedWindow);
  const parent = contract.windows.find(w => w.id === (slot?.matrix_key ?? resolvedWindow));
  let date = zoned.date;
  let day = zoned.weekday;
  // A shift and all its sub-windows belong to the local date on which it opened.
  if (parent?.wraps_next_day && minuteOfDay < parseHHMM(parent.end)) {
    const previous = new Date(Date.parse(date) - 86400000);
    date = previous.toISOString().slice(0, 10);
    day = previous.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" }).toLowerCase();
  }

  return {
    date,
    day,
    window: resolvedWindow,
    is_uncovered_gap: isGap,
    timezone,
    now_iso: now.toISOString(),
  };
}
