import type { SlotDefinition, WindowContract } from "../runtime/clock.ts";

export type DispatchMode = "override" | "attachment" | "queued";
export type DispatchStatus = "queued" | "running" | "done" | "failed" | "cancelled";
export type DispatchTrigger = "on_demand" | string;
export type DispatchPriority = "critical" | "high" | "normal" | "low";

export interface DispatchActionDefinition {
  type?: string;
  action_type?: string;
  loadout: string;
  handler: string;
}

export interface DispatchActionRegistry {
  actions: Record<string, DispatchActionDefinition>;
}

export interface QueuePolicyModeRule {
  requires_target_slot_id?: boolean;
  preempts_scheduled_slot?: boolean;
  enqueue_if_busy?: boolean;
}

export interface QueuePolicyLimits {
  max_running_global?: number;
  max_running_per_agent?: number;
}

export interface QueuePolicy {
  default_trigger?: DispatchTrigger;
  default_mode?: DispatchMode;
  allowed_modes?: DispatchMode[];
  allowed_statuses?: DispatchStatus[];
  priorities?: DispatchPriority[];
  ordering?: string[];
  mode_rules?: Partial<Record<DispatchMode, QueuePolicyModeRule>>;
  limits?: QueuePolicyLimits;
}

export interface DispatchLifecycle {
  queued_at?: string | null;
  started_at?: string | null;
  finished_at?: string | null;
}

export interface DispatchInvocation {
  invocation_id: string;
  agent_id: string;
  trigger: DispatchTrigger;
  mode: DispatchMode;
  action_id: string;
  target_slot_id?: string | null;
  requested_by: string;
  requested_at: string;
  priority: DispatchPriority;
  status: DispatchStatus;
  loadout_id?: string | null;
  skills?: string[];
  execution_policy?: Record<string, unknown>;
  lifecycle?: DispatchLifecycle;
  result?: Record<string, unknown> | null;
  error?: string | null;
}

export interface DispatchQueueSnapshot {
  version: number;
  status?: string;
  queue_policy?: QueuePolicy;
  invocations: DispatchInvocation[];
}

export interface DispatchValidationResult {
  errors: string[];
  warnings: string[];
}

export interface DispatchOverrideExecution {
  invocation_id: string;
  slot_id: string;
  action_id: string;
  requested_by: string;
  status: DispatchStatus;
}

export interface DispatchAttachmentExecution {
  invocation_id: string;
  action_id: string;
  target_slot_id: string | null;
  requested_by: string;
  status: DispatchStatus;
}

export interface AgentDispatchResolution {
  overrides: Record<string, DispatchOverrideExecution>;
  attachments: DispatchAttachmentExecution[];
  queued: DispatchInvocation[];
  warnings: string[];
  errors: string[];
}

export interface ResolveAgentDispatchInput {
  queue: DispatchQueueSnapshot | null | undefined;
  agent_id: string;
  action_registry: DispatchActionRegistry;
  window_contract: WindowContract;
}

export interface DispatchTransition {
  invocation_id: string;
  agent_id: string;
  from_status: DispatchStatus;
  to_status: DispatchStatus;
  transitioned_at: string;
  reason: string;
}

export interface DispatchPromotionResult {
  queue: DispatchQueueSnapshot | null;
  transitions: DispatchTransition[];
  warnings: string[];
}

export interface InvocationExecutionResult {
  invocation_id: string;
  status: "done" | "failed" | "skipped";
  summary?: string;
  error?: string;
}

export interface DispatchSettlementResult {
  queue: DispatchQueueSnapshot | null;
  transitions: DispatchTransition[];
  warnings: string[];
}

export interface PromoteDispatchInput {
  queue: DispatchQueueSnapshot | null | undefined;
  agent_id: string;
  now_iso?: string;
}

export interface SettleDispatchInput {
  queue: DispatchQueueSnapshot | null | undefined;
  execution_results: InvocationExecutionResult[];
  now_iso?: string;
}

const PRIORITY_SCORE: Record<DispatchPriority, number> = {
  critical: 4,
  high: 3,
  normal: 2,
  low: 1,
};

function parseTimestamp(input: string): number {
  const ts = Date.parse(input);
  return Number.isFinite(ts) ? ts : 0;
}

function deepCloneQueue(queue: DispatchQueueSnapshot): DispatchQueueSnapshot {
  return JSON.parse(JSON.stringify(queue)) as DispatchQueueSnapshot;
}

function actionTypeFromDefinition(def: DispatchActionDefinition | undefined): string | null {
  if (!def) {
    return null;
  }
  return def.type ?? def.action_type ?? null;
}

function normalizeActionType(input: string | null): string | null {
  if (!input) {
    return null;
  }
  const lowered = input.toLowerCase();
  if (lowered === "cron") return "task";
  if (lowered === "pulse") return "communication";
  return lowered;
}

function isAllowedForSlot(actionType: string | null, slotDef: SlotDefinition): boolean {
  if (!actionType) {
    return false;
  }
  const normalized = normalizeActionType(actionType);
  const allowed = new Set(slotDef.allowed_action_types.map((value) => normalizeActionType(value) ?? value));
  return normalized ? allowed.has(normalized) : false;
}

function getFocusSlot(contract: WindowContract): SlotDefinition | null {
  const required = contract.slot_contract.slots.filter((slot) => slot.required);
  return required.find((slot) => slot.role === "focus") ?? required[0] ?? contract.slot_contract.slots[0] ?? null;
}

function orderInvocations(invocations: DispatchInvocation[]): DispatchInvocation[] {
  return [...invocations].sort((a, b) => {
    const byPriority = (PRIORITY_SCORE[b.priority] ?? 0) - (PRIORITY_SCORE[a.priority] ?? 0);
    if (byPriority !== 0) {
      return byPriority;
    }
    return parseTimestamp(a.requested_at) - parseTimestamp(b.requested_at);
  });
}

function allowedModesFromPolicy(policy: QueuePolicy | undefined): Set<string> {
  return new Set(policy?.allowed_modes ?? ["override", "attachment", "queued"]);
}

function allowedStatusesFromPolicy(policy: QueuePolicy | undefined): Set<string> {
  return new Set(policy?.allowed_statuses ?? ["queued", "running", "done", "failed", "cancelled"]);
}

function allowedPrioritiesFromPolicy(policy: QueuePolicy | undefined): Set<string> {
  return new Set(policy?.priorities ?? ["critical", "high", "normal", "low"]);
}

function maxRunningGlobal(policy: QueuePolicy | undefined): number {
  return policy?.limits?.max_running_global ?? Number.POSITIVE_INFINITY;
}

function maxRunningPerAgent(policy: QueuePolicy | undefined): number {
  return policy?.limits?.max_running_per_agent ?? Number.POSITIVE_INFINITY;
}

function promotedMode(invocation: DispatchInvocation): DispatchMode {
  if (invocation.mode !== "queued") return invocation.mode;
  return invocation.target_slot_id ? "override" : "attachment";
}

export function validateDispatchQueue(input: ResolveAgentDispatchInput): DispatchValidationResult {
  const queue = input.queue;
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!queue) {
    return { errors, warnings };
  }

  const modeRules = queue.queue_policy?.mode_rules ?? {};
  const allowedModes = allowedModesFromPolicy(queue.queue_policy);
  const allowedStatuses = allowedStatusesFromPolicy(queue.queue_policy);
  const allowedPriorities = allowedPrioritiesFromPolicy(queue.queue_policy);
  const slotsById = new Map(input.window_contract.slot_contract.slots.map((slot) => [slot.id, slot]));

  for (const invocation of queue.invocations) {
    if (!allowedModes.has(invocation.mode)) {
      errors.push(`Unsupported dispatch mode '${invocation.mode}' in ${invocation.invocation_id}`);
    }
    if (!allowedStatuses.has(invocation.status)) {
      errors.push(`Unsupported dispatch status '${invocation.status}' in ${invocation.invocation_id}`);
    }
    if (!allowedPriorities.has(invocation.priority)) {
      errors.push(`Unsupported dispatch priority '${invocation.priority}' in ${invocation.invocation_id}`);
    }

    if (!invocation.action_id.startsWith(`action.${invocation.agent_id}.`)) {
      errors.push(`Wrong action owner in ${invocation.invocation_id}`);
      continue;
    }
    if (!input.action_registry.actions[invocation.action_id]) {
      errors.push(`Unknown action_id '${invocation.action_id}' in ${invocation.invocation_id}`);
      continue;
    }

    const modeRule = modeRules[invocation.mode];
    if (modeRule?.requires_target_slot_id && !invocation.target_slot_id) {
      errors.push(`mode '${invocation.mode}' requires target_slot_id in ${invocation.invocation_id}`);
    }

    if (invocation.target_slot_id) {
      const slotDef = slotsById.get(invocation.target_slot_id);
      if (!slotDef) {
        errors.push(`Unknown target_slot_id '${invocation.target_slot_id}' in ${invocation.invocation_id}`);
      } else {
        const actionType = actionTypeFromDefinition(input.action_registry.actions[invocation.action_id]);
        if (!isAllowedForSlot(actionType, slotDef)) {
          errors.push(`action '${invocation.action_id}' not allowed in slot '${slotDef.id}' for ${invocation.invocation_id}`);
        }
      }
    }

    if (invocation.trigger !== "on_demand") {
      warnings.push(`invocation ${invocation.invocation_id} has trigger '${invocation.trigger}', expected on_demand`);
    }
  }

  return { errors, warnings };
}

export function resolveDispatchForAgentWindow(input: ResolveAgentDispatchInput): AgentDispatchResolution {
  const base: AgentDispatchResolution = {
    overrides: {},
    attachments: [],
    queued: [],
    warnings: [],
    errors: [],
  };

  if (!input.queue) {
    return base;
  }

  const validation = validateDispatchQueue(input);
  base.warnings.push(...validation.warnings);
  base.errors.push(...validation.errors);
  if (validation.errors.length > 0) {
    return base;
  }

  const focusSlot = getFocusSlot(input.window_contract);
  const byAgent = input.queue.invocations.filter((invocation) => invocation.agent_id === input.agent_id);
  const active = orderInvocations(byAgent.filter((invocation) => invocation.status === "running"));
  const queued = orderInvocations(byAgent.filter((invocation) => invocation.status === "queued"));
  base.queued.push(...queued);

  for (const invocation of active) {
    if (invocation.mode === "override") {
      const slotId = invocation.target_slot_id ?? focusSlot?.id ?? null;
      if (!slotId) {
        base.warnings.push(`override invocation ${invocation.invocation_id} has no target slot; skipped`);
        continue;
      }
      if (base.overrides[slotId]) {
        base.warnings.push(`multiple overrides for slot '${slotId}'; keeping higher-priority first invocation`);
        continue;
      }
      base.overrides[slotId] = {
        invocation_id: invocation.invocation_id,
        slot_id: slotId,
        action_id: invocation.action_id,
        requested_by: invocation.requested_by,
        status: invocation.status,
      };
      continue;
    }

    if (invocation.mode === "attachment") {
      base.attachments.push({
        invocation_id: invocation.invocation_id,
        action_id: invocation.action_id,
        target_slot_id: invocation.target_slot_id ?? null,
        requested_by: invocation.requested_by,
        status: invocation.status,
      });
      continue;
    }

    if (invocation.mode === "queued") {
      base.warnings.push(`invocation ${invocation.invocation_id} is running with mode=queued; treated as non-active`);
    }
  }

  return base;
}

export function promoteDispatchInvocationsForAgent(input: PromoteDispatchInput): DispatchPromotionResult {
  if (!input.queue) {
    return { queue: null, transitions: [], warnings: [] };
  }

  const nowIso = input.now_iso ?? new Date().toISOString();
  const queue = deepCloneQueue(input.queue);
  const warnings: string[] = [];
  const transitions: DispatchTransition[] = [];

  let runningGlobal = queue.invocations.filter((invocation) => invocation.status === "running").length;
  let runningForAgent = queue.invocations.filter(
    (invocation) => invocation.status === "running" && invocation.agent_id === input.agent_id,
  ).length;
  const globalLimit = maxRunningGlobal(queue.queue_policy);
  const perAgentLimit = maxRunningPerAgent(queue.queue_policy);

  const candidates = orderInvocations(
    queue.invocations.filter((invocation) => invocation.status === "queued" && invocation.agent_id === input.agent_id),
  );

  for (const candidate of candidates) {
    if (runningGlobal >= globalLimit) break;
    if (runningForAgent >= perAgentLimit) break;

    const invocation = queue.invocations.find((entry) => entry.invocation_id === candidate.invocation_id);
    if (!invocation) continue;

    const fromStatus = invocation.status;
    const nextMode = promotedMode(invocation);
    invocation.mode = nextMode;
    invocation.status = "running";
    invocation.trigger = invocation.trigger ?? "on_demand";
    invocation.lifecycle = invocation.lifecycle ?? {};
    invocation.lifecycle.started_at = nowIso;
    invocation.error = null;
    invocation.result = null;

    transitions.push({
      invocation_id: invocation.invocation_id,
      agent_id: invocation.agent_id,
      from_status: fromStatus,
      to_status: "running",
      transitioned_at: nowIso,
      reason: `promoted_for_window_execution(mode=${nextMode})`,
    });

    runningGlobal += 1;
    runningForAgent += 1;
  }

  if (candidates.length > 0 && transitions.length === 0) {
    warnings.push(`No queued invocation promoted for agent '${input.agent_id}' due to running limits.`);
  }

  return { queue, transitions, warnings };
}

export function settleDispatchInvocationsFromExecution(input: SettleDispatchInput): DispatchSettlementResult {
  if (!input.queue) {
    return { queue: null, transitions: [], warnings: [] };
  }

  const nowIso = input.now_iso ?? new Date().toISOString();
  const queue = deepCloneQueue(input.queue);
  const warnings: string[] = [];
  const transitions: DispatchTransition[] = [];
  const resultsByInvocation = new Map(input.execution_results.map((result) => [result.invocation_id, result]));

  for (const [invocationId, result] of resultsByInvocation) {
    const invocation = queue.invocations.find((entry) => entry.invocation_id === invocationId);
    if (!invocation) {
      warnings.push(`Execution result references unknown invocation '${invocationId}'.`);
      continue;
    }

    const targetStatus: DispatchStatus =
      result.status === "done" ? "done" : result.status === "failed" ? "failed" : "cancelled";
    if (invocation.status === targetStatus) continue;

    const previousStatus = invocation.status;
    invocation.status = targetStatus;
    invocation.lifecycle = invocation.lifecycle ?? {};
    invocation.lifecycle.finished_at = nowIso;
    invocation.result = result.summary ? { summary: result.summary } : invocation.result ?? null;
    invocation.error = result.status === "failed" ? result.error ?? "Execution failed." : null;

    transitions.push({
      invocation_id: invocation.invocation_id,
      agent_id: invocation.agent_id,
      from_status: previousStatus,
      to_status: targetStatus,
      transitioned_at: nowIso,
      reason: `execution_${result.status}`,
    });
  }

  return { queue, transitions, warnings };
}
