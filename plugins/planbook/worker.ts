// The plan's tools for a session's agents, always on the session's own project: read it, make and change milestones,
// features, requirements and issues, start an issue, hand one in. Nothing here closes, confirms or deletes.

import {
	agentTool,
	type Ctx,
	defineFacet,
	idOf,
	lit,
	obj,
	opt,
	type PiRoamPrincipal,
	SessionId,
	ThingsList,
	until,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import { chord } from "@earendil-works/pi-roam/v1/worker";
import {
	answered,
	defineTool,
	getThingWith,
	type SessionObjects,
	thingTools,
} from "@earendil-works/pi-roam/v1/worker/harness";
import {
	Body,
	FeatureChange,
	FullIssue,
	Id,
	IssueChange,
	MilestoneChange,
	PlanKind,
	RequirementChange,
	Snapshot,
} from "./contract.ts";

const READ = agentTool(PlanKind.name, "read");
const READ_ISSUE = agentTool(PlanKind.name, "read-issue");
const Made = obj({ id: Id });

export default defineFacet((_host, self) => {
	thingTools(self, PlanKind, {
		description:
			"Planbook: your project's plan (milestones, features with requirements, issues and who works on them). Use it " +
			"when someone talks about the plan, the roadmap, a milestone, a feature, a requirement, an issue or progress.",
		instructions:
			"A milestone holds features; a feature has requirements (each something a person can check) and one or more " +
			"issues; an issue is one piece of work for one session, and a bug may stand alone. Read the plan before you " +
			"change it, and don't make what is there already; read an issue in full before you change its `body` or when " +
			"its details or report matter. When asked to plan or break down something larger, show " +
			"your draft and wait for a yes before you write it; a single clear request you just do. Start an issue only " +
			"when asked to. You can't close issues, confirm requirements, complete milestones or delete: the person does " +
			"that in Planbook. Write names and texts in the person's language.",
		tools: ({ here, agent }) => [
			read(here),
			readIssue(here),
			save(
				here,
				"save-milestone",
				"milestone",
				"`stage` is now, next (the default) or later",
				MilestoneChange,
				(plan) => plan.saveMilestone,
			),
			save(
				here,
				"save-feature",
				"feature",
				'`milestone` is a milestone\'s id or ""',
				FeatureChange,
				(plan) => plan.saveFeature,
			),
			save(
				here,
				"save-requirement",
				"requirement",
				"a new one needs `feature` and `text`",
				RequirementChange,
				(plan) => plan.saveRequirement,
			),
			save(
				here,
				"save-issue",
				"issue",
				"a new one needs `title`; `body` is what a session with no other context needs to do it, and a change replaces " +
					`all of it, so read it first with ${READ_ISSUE}; ` +
					"`type` is task, bug or chore; `feature` is its feature's id, `milestone` one only without a feature",
				IssueChange,
				(plan) => plan.saveIssue,
			),
			start(here, agent),
			submit(here),
		],
	});
});

type Call = Ctx<PiRoamPrincipal>;

/** The plan and the session's project, for one call. */
async function openPlan(here: SessionObjects["here"], ctx: Call) {
	const info = await until(here.info, () => true, ctx);
	const list = await ctx.get(ThingsList, { workspace: info.workspace, kind: PlanKind.name, from: "" });
	const { rows } = await until(list.list, () => true, ctx);
	const row = rows.at(-1);
	const thing = row === undefined ? undefined : idOf(PlanKind, row);
	if (thing === undefined || info.parent === null)
		throw new Error("planbook: this session has no Planbook to work with");
	const plan = await getThingWith(PlanKind, thing, "assist", ctx);
	return { plan, project: info.parent as WorkspaceId };
}
type Plan = Awaited<ReturnType<typeof openPlan>>["plan"];

function read(here: SessionObjects["here"]) {
	return defineTool({
		name: "read",
		description:
			"Reads your project's whole plan, its issues without `body` and `report`. An issue's `status` is todo, doing, " +
			"review (handed in, for a person to check) or done; `activity` is what its session does now.",
		parameters: obj({}),
		structuredOutputSchema: Snapshot,
		replay: "safe",
		execute: async (_args, _api, context) =>
			answered(
				await chord(async (ctx) => {
					const { plan, project } = await openPlan(here, ctx);
					return plan.snapshot({ project }, ctx);
				}, context),
			),
	});
}

function readIssue(here: SessionObjects["here"]) {
	return defineTool({
		name: "read-issue",
		description:
			`Reads issue \`issue\` (its id, from ${READ}) in full, with its \`body\` and \`report\`: before you change its ` +
			"`body`, or when its details or report matter.",
		parameters: obj({ issue: Id }),
		structuredOutputSchema: FullIssue,
		replay: "safe",
		execute: async ({ issue }, _api, context) =>
			answered(
				await chord(async (ctx) => {
					const { plan, project } = await openPlan(here, ctx);
					return plan.readIssue({ project, issue }, ctx);
				}, context),
			),
	});
}

type Changes = typeof MilestoneChange | typeof FeatureChange | typeof RequirementChange | typeof IssueChange;

function save<S extends Changes>(
	here: SessionObjects["here"],
	name: string,
	noun: string,
	note: string,
	fields: S,
	methodOf: (plan: Plan) => (args: never, ctx: Call) => Promise<{ readonly id: string }>,
) {
	return defineTool({
		name,
		description:
			`Makes a ${noun}, or changes the one with \`id\` (from ${READ}), keeping the fields you leave out; ${note}. ` +
			"Answers `{ id }`.",
		parameters: obj(fields),
		structuredOutputSchema: Made,
		execute: async (args, _api, context) =>
			answered(
				await chord(async (ctx) => {
					const { plan, project } = await openPlan(here, ctx);
					return methodOf(plan)({ ...(args as object), project } as never, ctx);
				}, context),
			),
	});
}

function start(here: SessionObjects["here"], agent: SessionObjects["agent"]) {
	return defineTool({
		name: "start",
		description:
			`Starts issue \`issue\` (its id, from ${READ}): a new session in your project gets it and starts working at once. ` +
			"Only when the person asked for it. Give `session` to hand it to one there already. Answers `{ session }`.",
		parameters: obj({ issue: Id, session: opt(SessionId) }),
		structuredOutputSchema: obj({ session: SessionId }),
		execute: async (args, _api, context) =>
			answered(
				await chord(async (ctx) => {
					const { plan, project } = await openPlan(here, ctx);
					// The new session starts with this one's model, so it can work where no default is set.
					const model = await until(agent.model, () => true, ctx);
					return plan.startIssue({ ...args, project, model }, ctx);
				}, context),
			),
	});
}

function submit(here: SessionObjects["here"]) {
	return defineTool({
		name: "submit",
		description:
			"Hands in the issue you were given, for a person to check: `report` says what changed, how you checked it and " +
			"what is left.",
		parameters: obj({ issue: Id, report: Body }),
		structuredOutputSchema: obj({ status: lit("review") }),
		execute: async ({ issue, report }, _api, context) =>
			answered(
				await chord(async (ctx) => {
					const { plan } = await openPlan(here, ctx);
					await plan.submitIssue({ issue, report }, ctx);
					return { status: "review" } as const;
				}, context),
			),
	});
}
