// The plan (`sugarforever.planbook.plan`): one at Global, made with the plugin, holding every project's milestones,
// features, requirements and issues, and the sessions that did each issue. People at Editor read and change it. A
// session's agents add to it, start issues and hand their own in; closing, confirming and deleting stay with people.
// Data only: every facet imports it.

import {
	arr,
	bool,
	EpochMs,
	editor,
	type IdOf,
	int,
	method,
	nul,
	obj,
	oneOf,
	opt,
	participant,
	SessionId,
	type Static,
	str,
	union,
	WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { messages } from "./messages.ts";
import { planbookPlugin } from "./plugin.ts";

/** The most rows of each sort the plan holds, over all projects. */
export const ROWS_MAX = 2000;

export const STAGES = ["now", "next", "later"] as const;
export const TYPES = ["task", "bug", "chore"] as const;
export const STATUSES = ["todo", "doing", "review", "done"] as const;

const Name = str({ min: 1, max: 200 });
export const Body = str({ max: 20_000 });
/** An id, or `""` for none. */
export const Id = str({ max: 100 });

/** A milestone: a goal and where it stands on the roadmap. */
export const MilestoneFields = {
	id: Id,
	project: WorkspaceId,
	name: Name,
	goal: Body,
	stage: oneOf(...STAGES),
	done: bool(),
	at: EpochMs,
} as const;
export const Milestone = obj(MilestoneFields);
export type Milestone = Static<typeof Milestone>;

/** A feature, in a milestone or none (`""`). Whether it is done is worked out, never stored (`progress.ts`). */
export const FeatureFields = {
	id: Id,
	project: WorkspaceId,
	milestone: Id,
	name: Name,
	about: Body,
	at: EpochMs,
} as const;
export const Feature = obj(FeatureFields);
export type Feature = Static<typeof Feature>;

/** A requirement of a feature: something a person checks and confirms. */
export const RequirementFields = {
	id: Id,
	project: WorkspaceId,
	feature: Id,
	text: str({ min: 1, max: 2000 }),
	confirmed: bool(),
	at: EpochMs,
} as const;
export const Requirement = obj(RequirementFields);
export type Requirement = Static<typeof Requirement>;

/**
 * An issue: one piece of work for one session. In a feature or standing alone; `milestone` counts only without a
 * feature. `session` is the one working on it now (`""`: none); `report` is what that session said when it handed in.
 */
export const IssueFields = {
	id: Id,
	project: WorkspaceId,
	number: int({ min: 1 }),
	type: oneOf(...TYPES),
	title: Name,
	body: Body,
	feature: Id,
	milestone: Id,
	status: oneOf(...STATUSES),
	session: str({ max: 200 }),
	report: Body,
	at: EpochMs,
} as const;
export const Issue = obj(IssueFields);
export type Issue = Static<typeof Issue>;

/** A session that worked on an issue, now or before. */
export const RunFields = { issue: Id, session: SessionId, project: WorkspaceId, at: EpochMs } as const;
export const Run = obj(RunFields);
export type Run = Static<typeof Run>;

/** A project's assistant: the session people manage its plan with by talking. */
export const Assistant = obj({ project: WorkspaceId, session: SessionId });
export type Assistant = Static<typeof Assistant>;

/** An issue in full, as an agent reads it, with what its session does now (`none`: no session, or it is idle). */
const FullIssueFields = { ...IssueFields, activity: oneOf("none", "working", "needs-you", "failed") } as const;
export const FullIssue = obj(FullIssueFields);

const { body: _body, report: _report, ...ListedIssueFields } = FullIssueFields;

/** One project's plan, as an agent reads it. */
export const Snapshot = obj({
	milestones: arr(Milestone),
	features: arr(Feature),
	requirements: arr(Requirement),
	/** Without their long texts: `FullIssue` has them. */
	issues: arr(obj(ListedIssueFields)),
});
export type Snapshot = Static<typeof Snapshot>;

/** What a save takes: with `id` it changes that row and keeps what is left out; without it, it makes one. */
const Saved = obj({ id: Id });
export const MilestoneChange = {
	id: opt(Id),
	name: opt(Name),
	goal: opt(Body),
	stage: opt(oneOf(...STAGES)),
} as const;
export const FeatureChange = { id: opt(Id), name: opt(Name), about: opt(Body), milestone: opt(Id) } as const;
export const RequirementChange = {
	id: opt(Id),
	feature: opt(Id),
	text: opt(str({ min: 1, max: 2000 })),
} as const;
export const IssueChange = {
	id: opt(Id),
	title: opt(Name),
	body: opt(Body),
	type: opt(oneOf(...TYPES)),
	feature: opt(Id),
	milestone: opt(Id),
} as const;
export const SaveMilestone = obj({ project: WorkspaceId, ...MilestoneChange });
export const SaveFeature = obj({ project: WorkspaceId, ...FeatureChange });
export const SaveRequirement = obj({ project: WorkspaceId, ...RequirementChange });
export const SaveIssue = obj({ project: WorkspaceId, ...IssueChange });
/**
 * Starts an issue: in `session` (one there already, or one just made for it), or, for an agent, in a new session of
 * the issue's project with `model`.
 */
export const StartIssue = obj({
	project: WorkspaceId,
	issue: Id,
	session: opt(SessionId),
	model: opt(union([ModelChoice, nul()])),
});
export type Stage = (typeof STAGES)[number];
export type IssueType = (typeof TYPES)[number];
export type IssueStatus = (typeof STATUSES)[number];
export const SORTS = ["milestone", "feature", "requirement", "issue"] as const;

export const PlanKind = planbookPlugin.thing("plan", {
	version: 1,
	seed: { name: "Planbook", input: {} },
	input: obj({}),
	state: {
		milestones: arr(Milestone),
		features: arr(Feature),
		requirements: arr(Requirement),
		issues: arr(Issue),
		runs: arr(Run),
		assistants: arr(Assistant),
	},
	methods: {
		snapshot: method(obj({ project: WorkspaceId }), Snapshot),
		readIssue: method(obj({ project: WorkspaceId, issue: Id }), FullIssue),
		saveMilestone: method(SaveMilestone, Saved),
		saveFeature: method(SaveFeature, Saved),
		saveRequirement: method(SaveRequirement, Saved),
		saveIssue: method(SaveIssue, Saved),
		startIssue: method(StartIssue, obj({ session: SessionId })),
		/** The session working on an issue hands it in for a person to check. */
		submitIssue: method(obj({ issue: Id, report: Body })),
		/** A person sends an issue back to its session with what is missing. */
		sendBack: method(obj({ issue: Id, note: str({ min: 1, max: 20_000 }) })),
		setStatus: method(obj({ issue: Id, status: oneOf(...STATUSES) })),
		confirm: method(obj({ requirement: Id, confirmed: bool() })),
		completeMilestone: method(obj({ milestone: Id, done: bool() })),
		/** Deletes a row: a feature's requirements go with it, its issues stay on their own; a milestone's features stay. */
		remove: method(obj({ sort: oneOf(...SORTS), id: Id })),
		stopSession: method(obj({ issue: Id })),
		setAssistant: method(Assistant),
	},
	ticks: {
		read: {
			label: messages.message("tickRead"),
			for: "people",
			gives: ["milestones", "features", "requirements", "issues", "runs", "assistants"],
			atLeast: editor,
		},
		edit: {
			label: messages.message("tickEdit"),
			for: "people",
			gives: [
				"read",
				"saveMilestone",
				"saveFeature",
				"saveRequirement",
				"saveIssue",
				"startIssue",
				"sendBack",
				"setStatus",
				"confirm",
				"completeMilestone",
				"remove",
				"stopSession",
				"setAssistant",
			],
			atLeast: editor,
		},
		assist: {
			label: messages.message("tickAssist"),
			for: "agents",
			gives: [
				"snapshot",
				"readIssue",
				"saveMilestone",
				"saveFeature",
				"saveRequirement",
				"saveIssue",
				"startIssue",
				"submitIssue",
			],
			atLeast: participant,
		},
	},
});
export type PlanId = IdOf<typeof PlanKind>;

/** The full-page app: projects, plan and sessions side by side. */
export const PlanbookApp = planbookPlugin.app("app");
