// What the app holds: the plan, the projects and every session with what it does now.

import {
	type Context,
	idOf,
	PI_WORKSPACE,
	type RolePlaceRow,
	RolePlaces,
	type SessionId,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { useHeld, useThing, useThings, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { useMemo } from "react";
import { type Feature, type Issue, type Milestone, PlanKind, type Requirement } from "./contract.ts";
import { type Activity, type IssueState, stateOf } from "./progress.ts";

const INFO = ["info"] as const;
const LIST = ["list"] as const;
const PLAN = ["milestones", "features", "requirements", "issues", "runs", "assistants"] as const;

/** Pi's id, and the plan's thing there; `undefined` until known, and for who may not read it. */
export function usePlanThing() {
	const pi = useWorkspace(PI_WORKSPACE, INFO);
	const info = pi.kind === "ready" ? pi.held.data.info : undefined;
	const workspace = info?.present === true ? info.workspace : undefined;
	const list = useThings(workspace ?? PI_WORKSPACE, { kind: PlanKind });
	const row = list.kind === "ready" ? list.rows[0] : undefined;
	return {
		workspace,
		thing: row === undefined ? undefined : idOf(PlanKind, row),
		/** The list is in and has no plan for this reader. */
		none: (list.kind === "ready" && row === undefined) || list.kind === "failed" || list.kind === "unavailable",
	};
}

/** The plan, held with what the page reads of it. */
export function usePlan(workspace: WorkspaceId | undefined, thing: ReturnType<typeof usePlanThing>["thing"]) {
	return useThing(PlanKind, workspace ?? PI_WORKSPACE, workspace === undefined ? undefined : thing, PLAN);
}
type Ready = Extract<ReturnType<typeof usePlan>, { readonly kind: "ready" }>["held"];
export type Plan = Ready["data"];
export type Edit = NonNullable<Ready["can"]["edit"]>;

export type SessionRow = RolePlaceRow & { readonly now: Activity; readonly project: string };

/** The projects and the sessions a reader sees, live; `undefined` while they load. */
export function usePlaces(workspace: WorkspaceId | undefined) {
	const params = useMemo(
		() =>
			workspace === undefined
				? undefined
				: { under: workspace, kind: "" as RolePlaceRow["kind"], containers: false, makes: "", activity: true },
		[workspace],
	);
	const hold = useHeld(RolePlaces, params, LIST);
	const rows = hold.kind === "ready" ? hold.held.data.list.rows : undefined;
	return useMemo(() => {
		if (rows === undefined) return undefined;
		const projects = rows.filter(({ kind }) => kind === Project.name).sort((a, b) => a.name.localeCompare(b.name));
		const ids = new Set<string>(projects.map((each) => each.workspace));
		const sessions = new Map<string, SessionRow>();
		for (const row of rows) {
			if (row.kind !== SessionWorkspace.name) continue;
			// The nearest project above it (a project may hold others).
			const project = row.path.findLast((step) => ids.has(step.workspace))?.workspace ?? "";
			sessions.set(row.workspace, { ...row, project, now: row.activity?.attention ?? "none" });
		}
		return { projects, sessions };
	}, [rows]);
}
export type Places = NonNullable<ReturnType<typeof usePlaces>>;

/** One project's plan, with each issue's state. */
export type ProjectPlan = {
	readonly project: WorkspaceId;
	readonly milestones: readonly Milestone[];
	readonly features: readonly Feature[];
	readonly requirements: readonly Requirement[];
	readonly issues: readonly Issue[];
	readonly assistant: SessionId | undefined;
	readonly state: (issue: Issue) => IssueState;
};

export function planOf(plan: Plan, places: Places, project: WorkspaceId): ProjectPlan {
	const here = <T extends { readonly project: string }>(rows: readonly T[]) =>
		rows.filter((row) => row.project === project);
	return {
		project,
		milestones: here(plan.milestones),
		features: here(plan.features),
		requirements: here(plan.requirements),
		issues: here(plan.issues),
		assistant: here(plan.assistants)[0]?.session,
		state: (issue) => stateOf(issue, (session) => places.sessions.get(session)?.now),
	};
}

export type Run = (call: (ctx: Context) => Promise<unknown>) => void;
