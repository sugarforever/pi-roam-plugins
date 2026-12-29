// The plan's rows and every write. Server only: the things layer admits who calls, `server.ts` says which project an
// agent may touch.

import {
	arr,
	bool,
	EpochMs,
	epochNow,
	eq,
	type FacetHost,
	int,
	invalid,
	method,
	nul,
	obj,
	oneOf,
	type PiRoamPrincipal,
	queries,
	query,
	SessionId,
	type Static,
	str,
	union,
	WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import {
	Assistant,
	Body,
	Feature,
	Issue,
	IssueFields,
	type IssueStatus,
	type IssueType,
	Milestone,
	Requirement,
	ROWS_MAX,
	Run,
	SaveFeature,
	SaveIssue,
	SaveMilestone,
	SaveRequirement,
	SORTS,
	type Stage,
} from "./contract.ts";
import { messages } from "./messages.ts";
import { planbookPlugin } from "./plugin.ts";

// Columns take no bounds: the thing's methods check every text's length before it gets here.
const ROW = { id: str(), project: WorkspaceId, at: EpochMs } as const;

const BY = { by_at: ["at"], by_project: ["project", "at"] } as const;

const Milestones = planbookPlugin.table("milestones", {
	version: 1,
	columns: { ...ROW, name: str(), goal: str(), stage: str<Stage>(), done: bool() },
	key: ["id"],
	indexes: BY,
});
const Features = planbookPlugin.table("features", {
	version: 1,
	columns: { ...ROW, milestone: str(), name: str(), about: str() },
	key: ["id"],
	indexes: BY,
});
const Requirements = planbookPlugin.table("requirements", {
	version: 1,
	columns: { ...ROW, feature: str(), text: str(), confirmed: bool() },
	key: ["id"],
	indexes: { ...BY, by_feature: ["feature", "at"] },
});
const Issues = planbookPlugin.table("issues", {
	version: 1,
	// A column holds an enum as its text.
	columns: {
		...ROW,
		number: int(),
		type: str<IssueType>(),
		title: str(),
		body: str(),
		feature: str(),
		milestone: str(),
		status: str<IssueStatus>(),
		session: str(),
		report: str(),
	},
	key: ["id"],
	indexes: { ...BY, by_session: ["session"] },
});
const Runs = planbookPlugin.table("runs", {
	version: 1,
	columns: { issue: str(), session: SessionId, project: WorkspaceId, at: EpochMs },
	key: ["issue", "session"],
	indexes: { by_at: ["at"] },
});
const Assistants = planbookPlugin.table("assistants", {
	version: 1,
	columns: { project: WorkspaceId, session: SessionId },
	key: ["project"],
	indexes: {},
});

const Saved = obj({ id: str() });
const All = obj({});
/** A query of everything takes nothing. */
type None = Static<typeof All>;
const IdArg = obj({ id: str() });

export const PlanStore = planbookPlugin.local("store", {
	version: 1,
	params: {},
	members: {
		milestones: queries(Milestone, { all: All }),
		features: queries(Feature, { all: All }),
		requirements: queries(Requirement, { all: All }),
		issues: queries(Issue, { all: All }),
		runs: queries(Run, { all: All }),
		assistants: queries(Assistant, { all: All }),
		/** One project's rows, once. */
		read: method(
			obj({ project: WorkspaceId }),
			obj({
				milestones: arr(Milestone),
				features: arr(Feature),
				requirements: arr(Requirement),
				issues: arr(Issue),
			}),
		),
		issue: method(IdArg, union([Issue, nul()])),
		/** The issues a session works on now. */
		ofSession: method(obj({ session: SessionId }), arr(Issue)),
		assistantOf: method(obj({ project: WorkspaceId }), union([SessionId, nul()])),
		saveMilestone: method(SaveMilestone, Saved),
		saveFeature: method(SaveFeature, Saved),
		saveRequirement: method(SaveRequirement, Saved),
		saveIssue: method(SaveIssue, Saved),
		/** Gives an issue to a session: it is being done, that session is its current one and joins its history. */
		assign: method(obj({ id: str(), session: SessionId })),
		setStatus: method(obj({ id: str(), status: IssueFields.status, report: Body })),
		confirm: method(obj({ id: str(), confirmed: bool() })),
		completeMilestone: method(obj({ id: str(), done: bool() })),
		remove: method(obj({ sort: oneOf(...SORTS), id: str() })),
		setAssistant: method(Assistant),
	},
});

const gone = () => invalid("args", "planbook: no such row in this project", { message: messages.message("gone") });
const missing = (field: string) =>
	invalid("args", `planbook: \`${field}\` is needed to make one`, { message: messages.message("needsName") });

/** The fields given: those left out are absent, so a spread keeps the row's own. */
function given<T extends object>(fields: T): { [K in keyof T]?: Exclude<T[K], undefined> } {
	return Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)) as never;
}

export function serveStore(host: FacetHost<PiRoamPrincipal>): void {
	host.serve(PlanStore, (_params, self) => {
		const milestones = self.table(Milestones);
		const features = self.table(Features);
		const requirements = self.table(Requirements);
		const issues = self.table(Issues);
		const runs = self.table(Runs);
		const assistants = self.table(Assistants);

		type Tx = Parameters<Parameters<typeof self.tx>[0]>[0];
		async function all<T>(rows: AsyncIterable<T>): Promise<T[]> {
			const found: T[] = [];
			for await (const row of rows) found.push(row);
			return found;
		}
		/** A new row's place: after the newest, refused when the plan is full. */
		function next(rows: readonly { readonly at: EpochMs }[]): EpochMs {
			if (rows.length >= ROWS_MAX)
				throw invalid("args", "planbook: the plan is full", { message: messages.message("full") });
			return epochNow();
		}
		/** Refuses a milestone or feature that isn't this project's (`""`: none, always fine). */
		async function checkMilestone(tx: Tx, project: WorkspaceId, id: string): Promise<void> {
			if (id !== "" && (await tx.get(milestones, { id }))?.project !== project) throw gone();
		}
		async function checkFeature(tx: Tx, project: WorkspaceId, id: string): Promise<void> {
			if (id !== "" && (await tx.get(features, { id }))?.project !== project) throw gone();
		}

		return {
			milestones: self.queries(
				milestones,
				{ map: (row) => ({ ...row }) },
				{ all: (_: None) => query(Milestones).orderBy((row) => row.at) },
			),
			features: self.queries(
				features,
				{ map: (row) => ({ ...row }) },
				{ all: (_: None) => query(Features).orderBy((row) => row.at) },
			),
			requirements: self.queries(
				requirements,
				{ map: (row) => ({ ...row }) },
				{ all: (_: None) => query(Requirements).orderBy((row) => row.at) },
			),
			issues: self.queries(
				issues,
				{ map: (row) => ({ ...row }) },
				{ all: (_: None) => query(Issues).orderBy((row) => row.at) },
			),
			runs: self.queries(
				runs,
				{ map: (row) => ({ ...row }) },
				{ all: (_: None) => query(Runs).orderBy((row) => row.at) },
			),
			assistants: self.queries(
				assistants,
				{ map: (row) => ({ ...row }) },
				{ all: (_: None) => query(Assistants).orderBy((row) => row.project) },
			),
			read: ({ project }, ctx) =>
				self.tx(
					async (tx) => ({
						milestones: await all(
							tx.rows(
								milestones,
								query(Milestones)
									.where((row) => eq(row.project, project))
									.orderBy((row) => row.at),
							),
						),
						features: await all(
							tx.rows(
								features,
								query(Features)
									.where((row) => eq(row.project, project))
									.orderBy((row) => row.at),
							),
						),
						requirements: await all(
							tx.rows(
								requirements,
								query(Requirements)
									.where((row) => eq(row.project, project))
									.orderBy((row) => row.at),
							),
						),
						issues: await all(
							tx.rows(
								issues,
								query(Issues)
									.where((row) => eq(row.project, project))
									.orderBy((row) => row.at),
							),
						),
					}),
					ctx,
				),
			issue: ({ id }, ctx) => self.tx(async (tx) => (await tx.get(issues, { id })) ?? null, ctx),
			assistantOf: ({ project }, ctx) =>
				self.tx(async (tx) => (await tx.get(assistants, { project }))?.session ?? null, ctx),
			ofSession: ({ session }, ctx) =>
				self.tx(
					(tx) =>
						all(
							tx.rows(
								issues,
								query(Issues).where((row) => eq(row.session, session as string)),
							),
						),
					ctx,
				),
			saveMilestone: ({ project, id, ...fields }, ctx) =>
				self.tx(async (tx) => {
					if (id !== undefined) {
						const row = await tx.get(milestones, { id });
						if (row?.project !== project) throw gone();
						tx.put(milestones, { ...row, ...given(fields) });
						return { id };
					}
					const { name, goal = "", stage = "next" } = fields;
					if (name === undefined) throw missing("name");
					const at = next(await all(tx.rows(milestones, query(Milestones))));
					const made = crypto.randomUUID();
					tx.put(milestones, { id: made, project, name, goal, stage, done: false, at });
					return { id: made };
				}, ctx),
			saveFeature: ({ project, id, ...fields }, ctx) =>
				self.tx(async (tx) => {
					if (fields.milestone !== undefined) await checkMilestone(tx, project, fields.milestone);
					if (id !== undefined) {
						const row = await tx.get(features, { id });
						if (row?.project !== project) throw gone();
						tx.put(features, { ...row, ...given(fields) });
						return { id };
					}
					const { name, about = "", milestone = "" } = fields;
					if (name === undefined) throw missing("name");
					const at = next(await all(tx.rows(features, query(Features))));
					const made = crypto.randomUUID();
					tx.put(features, { id: made, project, name, about, milestone, at });
					return { id: made };
				}, ctx),
			saveRequirement: ({ project, id, ...fields }, ctx) =>
				self.tx(async (tx) => {
					if (fields.feature !== undefined) await checkFeature(tx, project, fields.feature);
					if (id !== undefined) {
						const row = await tx.get(requirements, { id });
						if (row?.project !== project) throw gone();
						// Other words are another requirement: what was confirmed no longer is.
						const confirmed = row.confirmed && (fields.text === undefined || fields.text === row.text);
						tx.put(requirements, { ...row, ...given(fields), confirmed });
						return { id };
					}
					const { text, feature = "" } = fields;
					if (text === undefined) throw missing("text");
					if (feature === "") throw missing("feature");
					const at = next(await all(tx.rows(requirements, query(Requirements))));
					const made = crypto.randomUUID();
					tx.put(requirements, { id: made, project, feature, text, confirmed: false, at });
					return { id: made };
				}, ctx),
			saveIssue: ({ project, id, ...fields }, ctx) =>
				self.tx(async (tx) => {
					if (fields.feature !== undefined) await checkFeature(tx, project, fields.feature);
					if (fields.milestone !== undefined) await checkMilestone(tx, project, fields.milestone);
					if (id !== undefined) {
						const row = await tx.get(issues, { id });
						if (row?.project !== project) throw gone();
						tx.put(issues, { ...row, ...given(fields) });
						return { id };
					}
					const { title, body = "", type = "task", feature = "", milestone = "" } = fields;
					if (title === undefined) throw missing("title");
					const rows = await all(tx.rows(issues, query(Issues)));
					const at = next(rows);
					const number =
						rows.reduce((most, row) => (row.project === project ? Math.max(most, row.number) : most), 0) + 1;
					const made = crypto.randomUUID();
					tx.put(issues, {
						id: made,
						project,
						number,
						type,
						title,
						body,
						feature,
						milestone,
						status: "todo",
						session: "",
						report: "",
						at,
					});
					return { id: made };
				}, ctx),
			assign: ({ id, session }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(issues, { id });
					if (row === undefined) throw gone();
					tx.put(issues, { ...row, session, status: "doing", report: "" });
					tx.put(runs, { issue: id, session, project: row.project, at: epochNow() });
					return null;
				}, ctx),
			setStatus: ({ id, status, report }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(issues, { id });
					if (row === undefined) throw gone();
					tx.put(issues, { ...row, status, report });
					return null;
				}, ctx),
			confirm: ({ id, confirmed }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(requirements, { id });
					if (row === undefined) throw gone();
					tx.put(requirements, { ...row, confirmed });
					return null;
				}, ctx),
			completeMilestone: ({ id, done }, ctx) =>
				self.tx(async (tx) => {
					const row = await tx.get(milestones, { id });
					if (row === undefined) throw gone();
					tx.put(milestones, { ...row, done });
					return null;
				}, ctx),
			remove: ({ sort, id }, ctx) =>
				self.tx(async (tx) => {
					if (sort === "milestone") {
						for (const row of await all(tx.rows(features, query(Features))))
							if (row.milestone === id) tx.put(features, { ...row, milestone: "" });
						for (const row of await all(tx.rows(issues, query(Issues))))
							if (row.milestone === id) tx.put(issues, { ...row, milestone: "" });
						tx.delete(milestones, { id });
					} else if (sort === "feature") {
						const milestone = (await tx.get(features, { id }))?.milestone ?? "";
						for (const row of await all(tx.rows(issues, query(Issues))))
							if (row.feature === id) tx.put(issues, { ...row, feature: "", milestone });
						for (const row of await all(tx.rows(requirements, query(Requirements))))
							if (row.feature === id) tx.delete(requirements, { id: row.id });
						tx.delete(features, { id });
					} else if (sort === "requirement") tx.delete(requirements, { id });
					else {
						for (const row of await all(tx.rows(runs, query(Runs))))
							if (row.issue === id) tx.delete(runs, { issue: id, session: row.session });
						tx.delete(issues, { id });
					}
					return null;
				}, ctx),
			setAssistant: ({ project, session }, ctx) =>
				self.tx(async (tx) => {
					tx.put(assistants, { project, session });
					return null;
				}, ctx),
		};
	});
}
