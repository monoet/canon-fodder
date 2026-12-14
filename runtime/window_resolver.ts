import type { ClockContext, SlotDefinition, WindowContract } from "./clock.ts";
import { getActiveWindows } from "./clock.ts";
import {
  resolveDispatchForAgentWindow,
  type DispatchAttachmentExecution,
  type DispatchQueueSnapshot,
} from "../dispatch/dispatcher.ts";

export type MissingCoverageStrategy = "fail_hard" | "skip_window" | "degrade_minimal_pulse";

export interface MatrixSlotAssignment {
  action_id: string | null;
  source: "scheduled_cron" | "pulse" | "unscheduled" | "manual_override" | string;
  fallback_action_id?: string | null;
  mode?: string;
}

export interface MatrixWindowPlan {
  slots: Record<string, MatrixSlotAssignment>;
  comms_policy: string;
}

export interface WeeklyMatrix {
  version: number;
  status: "incomplete" | "complete" | string;
  agents: Record<string, Record<string, Record<string, MatrixWindowPlan>>>;
}

export interface ActionDefinition {
  type?: string;
  action_type?: string;
  handler: string;
  loadout: string;
  policy?: Record<string, unknown>;
}

export interface ActionRegistry {
  version: number;
  actions: Record<string, ActionDefinition>;
}

export interface LoadoutRegistry {
  version: number;
  loadouts: Record<string, { skills: string[] }>;
}

export interface RuntimeSlotState {
  action_id?: string | null;
  planned_source?: string;
  resolved_source?: string;
  status?: "pending" | "done" | "skipped" | string;
}

export interface AgentRuntimeState {
  agent_id: string;
  clock?: { current_day?: string; current_window?: string | null };
  window_state?: { slots?: Record<string, RuntimeSlotState> };
  history?: Record<string, unknown>;
}

export interface ResolverPolicy {
  missing_coverage: MissingCoverageStrategy;
  minimal_pulse_actions?: Record<string, string | null>;
}

export interface BootValidationInput {
  window_contract: WindowContract;
  weekly_matrix: WeeklyMatrix;
  action_registry: ActionRegistry;
  loadout_registry: LoadoutRegistry;
  dispatch_queue?: DispatchQueueSnapshot | null;
}

export interface BootValidationResult {
  errors: string[];
  warnings: string[];
}

export interface SlotGatingPolicy {
  gate: "prior_valid_closure";
  /** Focus slot IDs that must have completed (status "done") before this slot may execute. */
  required_prior_slots: string[];
}

export interface SlotResolution {
  slot_id: string;
  role: string;
  action_id: string | null;
  invocation_id: string | null;
  mode?: string;
  fallback_action_id?: string | null;
  planned_source: string;
  resolved_source: string;
  status: string;
  should_execute: boolean;
  /** Present when the slot has a runtime gating policy that the executor must evaluate. */
  gating_policy?: SlotGatingPolicy;
}

export interface AttachmentResolution {
  invocation_id: string;
  action_id: string;
  target_slot_id: string | null;
  resolved_source: "on_demand_attachment";
  status: string;
  should_execute: boolean;
}

export interface ResolutionResult {
  day: string;
  window: string | null;
  skipped: boolean;
  reason?: string;
  degraded: boolean;
  slots: SlotResolution[];
  attachments: AttachmentResolution[];
  dispatch_warnings: string[];
  comms_policy?: string;
}

function failIfErrors(result: BootValidationResult): void {
  if (result.errors.length > 0) {
    throw new Error(`Boot validation failed:\n- ${result.errors.join("\n- ")}`);
  }
}

function actionTypeFromDefinition(def: ActionDefinition | undefined): string | null {
  if (!def) return null;
  return def.type ?? def.action_type ?? null;
}

function normalizeActionType(input: string | null): string | null {
  if (!input) return null;
  const lowered = input.toLowerCase();
  if (lowered === "cron") return "task";
  if (lowered === "pulse") return "communication";
  return lowered;
}

function matchesAllowedActionType(actionType: string | null, allowedActionTypes: string[]): boolean {
  if (!actionType) return false;
  const normalizedAction = normalizeActionType(actionType);
  const allowed = new Set(allowedActionTypes.map((entry) => normalizeActionType(entry) ?? entry));
  return normalizedAction ? allowed.has(normalizedAction) : false;
}

function actionExists(actionRegistry: ActionRegistry, actionId: string | null): boolean {
  return actionId !== null && actionRegistry.actions[actionId] !== undefined;
}

function actionType(actionRegistry: ActionRegistry, actionId: string | null): string | null {
  if (actionId === null) return null;
  return actionTypeFromDefinition(actionRegistry.actions[actionId]);
}

function getAgentCommunicationActions(actionRegistry: ActionRegistry, agentId: string): string[] {
  const prefix = `action.${agentId}.`;
  return Object.entries(actionRegistry.actions)
    .filter(([actionId, def]) => {
      if (!actionId.startsWith(prefix)) return false;
      const t = normalizeActionType(actionTypeFromDefinition(def));
      return t === "communication";
    })
    .map(([actionId]) => actionId);
}

function fallbackCommunicationAction(
  actionRegistry: ActionRegistry,
  agentId: string,
  slotId: string,
  policy: ResolverPolicy,
  communicationPool: string[],
  poolIndex: number,
): { actionId: string | null; nextIndex: number } {
  const policyAction = policy.minimal_pulse_actions?.[slotId];
  if (policyAction) {
    const t = normalizeActionType(actionType(actionRegistry, policyAction));
    if (t === "communication") {
      return { actionId: policyAction, nextIndex: poolIndex };
    }
  }

  if (poolIndex < communicationPool.length) {
    return { actionId: communicationPool[poolIndex], nextIndex: poolIndex + 1 };
  }

  const defaultCheckComms = `action.${agentId}.check_comms`;
  if (normalizeActionType(actionType(actionRegistry, defaultCheckComms)) === "communication") {
    return { actionId: defaultCheckComms, nextIndex: poolIndex };
  }

  return { actionId: null, nextIndex: poolIndex };
}

function degradeWindowPlan(
  windowContract: WindowContract,
  actionRegistry: ActionRegistry,
  agentId: string,
  policy: ResolverPolicy,
): MatrixWindowPlan {
  const slots: Record<string, MatrixSlotAssignment> = {};
  const communicationPool = getAgentCommunicationActions(actionRegistry, agentId);
  let poolIndex = 0;

  for (const slotDef of windowContract.slot_contract.slots) {
    if (slotDef.role === "support") {
      const fallback = fallbackCommunicationAction(
        actionRegistry,
        agentId,
        slotDef.id,
        policy,
        communicationPool,
        poolIndex,
      );
      poolIndex = fallback.nextIndex;
      slots[slotDef.id] = { action_id: fallback.actionId, source: "pulse" };
      continue;
    }
    slots[slotDef.id] = { action_id: null, source: "unscheduled" };
  }

  return {
    slots,
    comms_policy: "light",
  };
}

function legacyAliasForSlot(contract: WindowContract, slotId: string): string | null {
  const aliases = contract.slot_contract.legacy_slot_aliases ?? {};
  for (const [legacyName, canonicalName] of Object.entries(aliases)) {
    if (canonicalName === slotId) return legacyName;
  }
  return null;
}

function getSlotStatus(runtimeState: AgentRuntimeState | null, slotId: string, contract: WindowContract): string {
  const direct = runtimeState?.window_state?.slots?.[slotId]?.status;
  if (direct !== undefined) return direct;

  const legacy = legacyAliasForSlot(contract, slotId);
  if (legacy) {
    const legacyStatus = runtimeState?.window_state?.slots?.[legacy]?.status;
    if (legacyStatus !== undefined) return legacyStatus;
  }

  return "pending";
}

function getRequiredSlotDefs(contract: WindowContract): SlotDefinition[] {
  return contract.slot_contract.slots.filter((slot) => slot.required);
}

function validateSlotAssignment(
  errors: string[],
  actionRegistry: ActionRegistry,
  loadoutRegistry: LoadoutRegistry,
  agentId: string,
  day: string,
  windowId: string,
  slotDef: SlotDefinition,
  actionId: string | null,
): void {
  if (actionId === null) return;

  if (!actionId.startsWith(`action.${agentId}.`)) {
    errors.push(`Action ${actionId} does not belong to ${agentId}`);
    return;
  }
  if (!actionExists(actionRegistry, actionId)) {
    errors.push(`Missing action definition for ${agentId}.${day}.${windowId}.${slotDef.id}: ${actionId}`);
    return;
  }

  const action = actionRegistry.actions[actionId];
  if (!loadoutRegistry.loadouts[action.loadout]) {
    errors.push(`Missing loadout '${action.loadout}' for action '${actionId}'`);
  }

  const t = actionTypeFromDefinition(action);
  if (!matchesAllowedActionType(t, slotDef.allowed_action_types)) {
    errors.push(
      `Invalid action type '${t}' in slot '${slotDef.id}' for ${agentId}.${day}.${windowId}; allowed: ${slotDef.allowed_action_types.join(", ")}`,
    );
  }
}

export function validateBootContracts(input: BootValidationInput): BootValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const { window_contract, weekly_matrix, action_registry, loadout_registry } = input;

  if (weekly_matrix.status === "incomplete") {
    warnings.push("weekly_matrix.status is incomplete; resolver must use missing coverage policy.");
  }

  const slotDefs = window_contract.slot_contract.slots;
  const requiredSlotDefs = slotDefs.filter((slot) => slot.required);
  const slotDefsById = new Map(slotDefs.map((slot) => [slot.id, slot]));
  const allowedCommsPolicies = new Set(window_contract.comms_policy_contract?.allowed_values ?? []);

  for (const [agentId, days] of Object.entries(weekly_matrix.agents)) {
    for (const [day, windows] of Object.entries(days)) {
      for (const [windowId, plan] of Object.entries(windows)) {
        for (const requiredSlot of requiredSlotDefs) {
          if (plan.slots?.[requiredSlot.id] === undefined) {
            errors.push(`Missing required slot '${requiredSlot.id}' for ${agentId}.${day}.${windowId}`);
          }
        }

        for (const [slotId, assignment] of Object.entries(plan.slots ?? {})) {
          const slotDef = slotDefsById.get(slotId);
          if (!slotDef) {
            errors.push(`Unknown slot '${slotId}' in ${agentId}.${day}.${windowId}`);
            continue;
          }

          validateSlotAssignment(
            errors,
            action_registry,
            loadout_registry,
            agentId,
            day,
            windowId,
            slotDef,
            assignment.action_id,
          );

          if (assignment.fallback_action_id !== null && assignment.fallback_action_id !== undefined) {
            validateSlotAssignment(
              errors,
              action_registry,
              loadout_registry,
              agentId,
              day,
              windowId,
              slotDef,
              assignment.fallback_action_id,
            );
            const fallbackType = actionType(action_registry, assignment.fallback_action_id);
            if (slotDef.fallback_action_type && !matchesAllowedActionType(fallbackType, [slotDef.fallback_action_type])) {
              errors.push(
                `fallback_action_id must be '${slotDef.fallback_action_type}' for slot '${slotId}' in ${agentId}.${day}.${windowId}; got ${fallbackType}`,
              );
            }
          }
        }

        if (allowedCommsPolicies.size > 0 && !allowedCommsPolicies.has(plan.comms_policy)) {
          errors.push(
            `Invalid comms_policy '${plan.comms_policy}' for ${agentId}.${day}.${windowId}; allowed: ${Array.from(
              allowedCommsPolicies,
            ).join(", ")}`,
          );
        }
      }
    }
  }

  if (input.dispatch_queue) {
    const dispatchResolution = resolveDispatchForAgentWindow({
      queue: input.dispatch_queue,
      agent_id: "__boot_validation__",
      action_registry: { actions: action_registry.actions },
      window_contract,
    });
    warnings.push(...dispatchResolution.warnings);
    errors.push(...dispatchResolution.errors);
  }

  return { errors, warnings };
}

export interface ResolveWindowInput extends BootValidationInput {
  agent_id: string;
  runtime_state: AgentRuntimeState | null;
  clock_context: ClockContext;
  policy: ResolverPolicy;
}

function applyFallbacks(resolvedSlots: Record<string, MatrixSlotAssignment>): void {
  for (const assignment of Object.values(resolvedSlots)) {
    if (assignment.action_id === null && assignment.fallback_action_id) {
      assignment.action_id = assignment.fallback_action_id;
      assignment.source = "fallback_action";
    }
  }
}

/**
 * Derives the SlotGatingPolicy for a slot from the window contract definition.
 * Returns undefined if no gating policy is configured for this slot.
 * Gating is intentionally NOT evaluated here — evaluation happens in the executor
 * after preceding slots have run, so the gate has real completion evidence.
 */
function deriveGatingPolicy(contract: WindowContract, slotId: string): SlotGatingPolicy | undefined {
  const slotDef = contract.slot_contract.slots.find((s) => s.id === slotId);
  if (!slotDef) return undefined;

  const raw = (slotDef as unknown as Record<string, unknown>).gating_policy as
    | { gate?: string }
    | undefined;
  if (raw?.gate !== "prior_valid_closure") return undefined;

  const focusSlotIds = contract.slot_contract.slots
    .filter((s) => s.role === "focus")
    .map((s) => s.id);

  return { gate: "prior_valid_closure", required_prior_slots: focusSlotIds };
}

function toAttachmentResolution(attachment: DispatchAttachmentExecution): AttachmentResolution {
  return {
    invocation_id: attachment.invocation_id,
    action_id: attachment.action_id,
    target_slot_id: attachment.target_slot_id,
    resolved_source: "on_demand_attachment",
    status: attachment.status,
    should_execute: attachment.status === "running",
  };
}

/**
 * Resolves the matrix key for a given window ID.
 * In high-density mode, windows declare a matrix_key pointing to a 4-window matrix entry.
 * In standard mode (or if no matrix_key declared), the window ID is its own matrix key.
 */
function resolveMatrixKey(contract: WindowContract, windowId: string | null): string | null {
  if (!windowId) return null;
  const activeWindows = getActiveWindows(contract);
  const windowDef = activeWindows.find((w) => w.id === windowId);
  return windowDef?.matrix_key ?? windowId;
}

/**
 * Applies slot profile overrides for a high-density sub-window.
 * If the window has a slot_profile, actions whose type does not match the profile's
 * slot_type_restrictions are nulled out (treated as unscheduled for this sub-window).
 * comms_policy is overridden if the profile specifies one.
 */
function applySlotProfile(
  plan: MatrixWindowPlan,
  contract: WindowContract,
  windowId: string,
  actionRegistry: ActionRegistry,
): MatrixWindowPlan {
  const activeWindows = getActiveWindows(contract);
  const windowDef = activeWindows.find((w) => w.id === windowId);
  if (!windowDef?.slot_profile) return plan;

  const profiles = contract.window_density?.slot_profiles;
  if (!profiles) return plan;

  const profile = profiles[windowDef.slot_profile];
  if (!profile) return plan;

  const newSlots: Record<string, MatrixSlotAssignment> = {};
  for (const [slotId, assignment] of Object.entries(plan.slots)) {
    newSlots[slotId] = { ...assignment };
  }

  if (profile.slot_type_restrictions) {
    for (const [slotId, allowedTypes] of Object.entries(profile.slot_type_restrictions)) {
      const assignment = newSlots[slotId];
      if (!assignment) continue;
      const actionType = actionRegistry.actions[assignment.action_id ?? ""]?.type ??
                         actionRegistry.actions[assignment.action_id ?? ""]?.action_type ?? null;
      if (actionType && !allowedTypes.includes(actionType)) {
        newSlots[slotId] = { action_id: null, source: "unscheduled" };
      }
    }
  }

  return {
    ...plan,
    slots: newSlots,
    comms_policy: profile.comms_policy ?? plan.comms_policy,
  };
}

export function resolveAgentWindow(input: ResolveWindowInput): ResolutionResult {
  const validation = validateBootContracts(input);
  failIfErrors(validation);

  const { agent_id, weekly_matrix, action_registry, runtime_state, clock_context, policy, window_contract, dispatch_queue } =
    input;
  const dayPlan = weekly_matrix.agents[agent_id]?.[clock_context.day];
  const requestedWindow = clock_context.window;

  if (!requestedWindow) {
    if (policy.missing_coverage === "skip_window" || clock_context.is_uncovered_gap) {
      return {
        day: clock_context.day,
        window: null,
        skipped: true,
        degraded: false,
        reason: "No active window resolved by clock.",
        slots: [],
        attachments: [],
        dispatch_warnings: [],
      };
    }
    if (policy.missing_coverage === "fail_hard") {
      throw new Error(`No active window for day=${clock_context.day}; fail_hard policy enabled.`);
    }
  }

  const matrixWindowKey = resolveMatrixKey(window_contract, requestedWindow);
  let plan: MatrixWindowPlan | null = matrixWindowKey ? dayPlan?.[matrixWindowKey] ?? null : null;
  let degraded = false;

  // Apply slot profile overrides for high-density sub-windows
  if (plan && requestedWindow) {
    plan = applySlotProfile(plan, window_contract, requestedWindow, action_registry);
  }

  if (!plan) {
    if (policy.missing_coverage === "fail_hard") {
      throw new Error(
        `Missing matrix coverage for agent=${agent_id}, day=${clock_context.day}, window=${requestedWindow ?? "null"}`,
      );
    }
    if (policy.missing_coverage === "skip_window") {
      return {
        day: clock_context.day,
        window: requestedWindow,
        skipped: true,
        degraded: false,
        reason: "Missing matrix coverage and skip_window policy enabled.",
        slots: [],
        attachments: [],
        dispatch_warnings: [],
      };
    }

    plan = degradeWindowPlan(window_contract, action_registry, agent_id, policy);
    degraded = true;
  }

  const resolvedSlots: Record<string, MatrixSlotAssignment> = {};
  const overrideInvocationBySlot: Record<string, string> = {};
  for (const [slotId, assignment] of Object.entries(plan.slots)) {
    resolvedSlots[slotId] = { ...assignment };
  }

  applyFallbacks(resolvedSlots);

  const dispatchResolution = resolveDispatchForAgentWindow({
    queue: dispatch_queue ?? null,
    agent_id,
    action_registry: { actions: action_registry.actions },
    window_contract,
  });
  if (dispatchResolution.errors.length > 0) {
    throw new Error(`Dispatch validation failed:\n- ${dispatchResolution.errors.join("\n- ")}`);
  }

  for (const override of Object.values(dispatchResolution.overrides)) {
    if (!actionExists(action_registry, override.action_id)) {
      throw new Error(`Dispatch override references unknown action '${override.action_id}'`);
    }
    const slotDef = window_contract.slot_contract.slots.find((slot) => slot.id === override.slot_id);
    if (!slotDef) {
      throw new Error(`Dispatch override target slot '${override.slot_id}' is not defined in slot contract`);
    }
    const overrideType = actionType(action_registry, override.action_id);
    if (!matchesAllowedActionType(overrideType, slotDef.allowed_action_types)) {
      throw new Error(
        `Dispatch override action '${override.action_id}' not allowed in slot '${override.slot_id}' by slot contract`,
      );
    }

    resolvedSlots[override.slot_id] = {
      action_id: override.action_id,
      source: "on_demand_override",
    };
    overrideInvocationBySlot[override.slot_id] = override.invocation_id;
  }

  const slotResolutions: SlotResolution[] = window_contract.slot_contract.slots.map((slotDef) => {
    const planSlot = plan.slots[slotDef.id] ?? { action_id: null, source: "unscheduled" };
    const resolvedSlot = resolvedSlots[slotDef.id] ?? planSlot;
    const status = getSlotStatus(runtime_state, slotDef.id, window_contract);
    const gatingPolicy = deriveGatingPolicy(window_contract, slotDef.id);
    return {
      slot_id: slotDef.id,
      role: slotDef.role,
      action_id: resolvedSlot.action_id,
      invocation_id: overrideInvocationBySlot[slotDef.id] ?? null,
      mode: resolvedSlot.mode,
      fallback_action_id: resolvedSlot.fallback_action_id,
      planned_source: planSlot.source,
      resolved_source: resolvedSlot.source,
      status,
      should_execute: resolvedSlot.action_id !== null && status !== "done",
      ...(gatingPolicy ? { gating_policy: gatingPolicy } : {}),
    };
  });

  return {
    day: clock_context.day,
    window: requestedWindow,
    skipped: false,
    degraded,
    slots: slotResolutions,
    attachments: dispatchResolution.attachments.map(toAttachmentResolution),
    dispatch_warnings: dispatchResolution.warnings,
    comms_policy: plan.comms_policy,
  };
}
