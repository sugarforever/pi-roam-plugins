// What the plan and the sessions' states add up to: worked out here, never stored. Pure, for the page and tests.

import type { Feature, Issue, IssueStatus, Milestone, Requirement } from "./contract.ts";

/** What a session does now, as the things layer's lists say it. */
export type Activity = "none" | "working" | "needs-you" | "failed";

/**
 * Where an issue stands: its stored status, and while it is being done, its session's state. `waiting`: the session
 * stopped without handing in (it asked something, or was stopped); `lost`: its session is gone.
 */
export type IssueState = "todo" | "manual" | "running" | "waiting" | "failed" | "lost" | "review" | "done";

export function stateOf(
	issue: Pick<Issue, "status" | "session">,
	activityOf: (session: string) => Activity | undefined,
): IssueState {
	if (issue.status !== "doing") return issue.status;
	if (issue.session === "") return "manual";
	const activity = activityOf(issue.session);
	if (activity === undefined) return "lost";
	if (activity === "working") return "running";
	return activity === "failed" ? "failed" : "waiting";
}

/** Whether an issue waits for the person: to answer, check, retry or assign again. */
export function needsMe(state: IssueState): boolean {
	return state === "waiting" || state === "failed" || state === "lost" || state === "review";
}

/**
 * The board's columns: each status's issues, those that wait for the person first, then by number: the oldest first,
 * and the closed ones the newest first.
 */
export function columnsOf(
	issues: readonly Issue[],
	state: (issue: Issue) => IssueState,
): Readonly<Record<IssueStatus, readonly Issue[]>> {
	const column = (status: IssueStatus) =>
		issues
			.filter((issue) => issue.status === status)
			.sort(
				(a, b) =>
					Number(needsMe(state(b))) - Number(needsMe(state(a))) ||
					(status === "done" ? b.number - a.number : a.number - b.number),
			);
	return { todo: column("todo"), doing: column("doing"), review: column("review"), done: column("done") };
}

export type Progress = {
	readonly issues: number;
	readonly closed: number;
	readonly requirements: number;
	readonly confirmed: number;
	/** Everything there is closed and confirmed, and there is something. */
	readonly done: boolean;
};

export function progressOf(issues: readonly Issue[], requirements: readonly Requirement[]): Progress {
	const closed = issues.filter(({ status }) => status === "done").length;
	const confirmed = requirements.filter((each) => each.confirmed).length;
	const total = issues.length + requirements.length;
	return {
		issues: issues.length,
		closed,
		requirements: requirements.length,
		confirmed,
		done: total > 0 && closed + confirmed === total,
	};
}

/** The milestone an issue counts for: its feature's, or its own without a feature. */
export function milestoneOf(issue: Issue, features: ReadonlyMap<string, Feature>): string {
	return issue.feature === "" ? issue.milestone : (features.get(issue.feature)?.milestone ?? issue.milestone);
}

const STAGE_ORDER = { now: 0, next: 1, later: 2 } as const;

/** The roadmap's order: open before done, now before next before later, the oldest first. */
export function roadmap(milestones: readonly Milestone[]): readonly Milestone[] {
	return [...milestones].sort(
		(a, b) => Number(a.done) - Number(b.done) || STAGE_ORDER[a.stage] - STAGE_ORDER[b.stage] || a.at - b.at,
	);
}
