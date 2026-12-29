// The plan on a real server with the test model provider: people change it over a link; an issue started gets a real
// session with its brief; agents plan and hand in through the tools, and can't do what stays with people.
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	type Ctx,
	BACKGROUND_CONTEXT as context,
	idOf,
	type PiRoamPrincipal,
	type SessionId,
	sessionOf,
	ThingsList,
	until,
	Workspace,
	type WorkspaceId,
	withTicks,
} from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { makeWorkspace, OneThing, Things } from "@earendil-works/pi-roam/v1/server";
import { AgentConversation, AgentKind, SessionControl, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	callAnswer,
	ids,
	owner as machineOwner,
	type PagePerson,
	TEST_MODEL_PROVIDER,
	type TestServer,
	testModelProvider,
	testServer,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import type { ConversationView } from "@earendil-works/pi-roam/v1/web";
import { PlanKind } from "../contract.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));

let t: TestServer;
let folder: string;
let owner: PagePerson;
let project: WorkspaceId;
let pi: WorkspaceId;

const asServer = <T>(fn: (ctx: Ctx<PiRoamPrincipal>) => Promise<T>): Promise<T> => t.host.root(fn, context);

beforeEach(async () => {
	folder = await mkdtemp(join(tmpdir(), "planbook-"));
	t = await testServer({ plugins: [ROOT, TEST_MODEL_PROVIDER] }, context);
	owner = await machineOwner(t, context);
	await asServer(async (ctx) => {
		const things = await ctx.get(Things, {});
		pi = await things.pi({}, ctx);
		const by = { kind: "person", person: owner.person } as const;
		({ workspace: project } = await makeWorkspace(
			things,
			Project,
			{ workspace: pi, name: "Shop", input: { folder: ids.folder(folder) }, by },
			ctx,
		));
	});
});
afterEach(async () => {
	await t?.close(context);
	await rm(folder, { recursive: true, force: true });
});

async function planId() {
	return asServer(async (ctx) => {
		const one = await ctx.get(OneThing, { kind: PlanKind.name });
		return until(one.thing, (thing) => thing !== "", within("the plan", ctx));
	});
}

/** Runs `fn` with the plan as the owner's page holds it. */
async function asOwner<T>(fn: (plan: Awaited<ReturnType<typeof open>>, ctx: Ctx<PiRoamPrincipal>) => Promise<T>) {
	const thing = await planId();
	return (await t.client(owner, context)).root(async (ctx) => fn(await open(thing, ctx), ctx), context);
}
async function open(thing: string, ctx: Ctx<PiRoamPrincipal>) {
	return ctx.get(PlanKind.contract, { workspace: pi, thing: thing as NonNullable<ReturnType<typeof idOf>> });
}

/** The text of the first message in `session`'s chat that holds `words`, once it is there. */
async function messageWith(words: string, session: SessionId, ctx: Ctx<PiRoamPrincipal>): Promise<string> {
	const things = await ctx.get(ThingsList, { workspace: session, kind: AgentKind.name, from: "" });
	const [row] = (await until(things.list, (list) => list.rows.length > 0, within("the agent", ctx))).rows;
	const agent = await ctx.get(AgentKind.contract, { workspace: session, thing: idOf(AgentKind, row!)! });
	const conversation = (await until(agent.main, (key) => key !== null, within("its conversation", ctx)))!;
	const feed = withTicks(await ctx.get(AgentConversation, { session, conversation }), "read")!;
	const find = (view: unknown) =>
		(view as ConversationView | null)?.entries
			.flatMap(({ model }) => model ?? [])
			.filter(({ role }) => role === "user")
			.map(({ content }) =>
				typeof content === "string"
					? content
					: content.map((part) => (part.type === "text" ? part.text : "")).join(""),
			)
			.find((text) => text.includes(words));
	return find(await until(feed.view, (view) => find(view) !== undefined, within("the message", ctx)))!;
}

describe("a person's plan", () => {
	it("rolls up from milestones to requirements, and keeps issues when a feature goes", async () => {
		await asOwner(async (plan, ctx) => {
			const milestone = await plan.saveMilestone!({ project, name: "Launch", stage: "now" }, ctx);
			const feature = await plan.saveFeature!({ project, name: "Checkout", milestone: milestone.id }, ctx);
			const requirement = await plan.saveRequirement!({ project, feature: feature.id, text: "Pays by card" }, ctx);
			const first = await plan.saveIssue!({ project, title: "Form", feature: feature.id }, ctx);
			await plan.saveIssue!({ project, title: "Crash", type: "bug" }, ctx);
			await until(plan.issues!, (rows) => rows.length === 2, within("two issues", ctx));
			assert.deepEqual(plan.issues!.value!.map(({ number }) => number).sort(), [1, 2]);
			// A change keeps what it leaves out.
			await plan.saveIssue!({ project, id: first.id, body: "With a total" }, ctx);
			await until(plan.issues!, (rows) => rows.some(({ body }) => body !== ""), within("the change", ctx));
			assert.equal(plan.issues!.value!.find(({ id }) => id === first.id)?.title, "Form");
			await plan.confirm!({ requirement: requirement.id, confirmed: true }, ctx);
			await until(plan.requirements!, (rows) => rows[0]?.confirmed === true, within("confirmed", ctx));
			// New words are a new requirement.
			await plan.saveRequirement!({ project, id: requirement.id, text: "Pays by card or bank" }, ctx);
			await until(plan.requirements!, (rows) => rows[0]?.confirmed === false, within("unconfirmed", ctx));

			await plan.remove!({ sort: "feature", id: feature.id }, ctx);
			await until(plan.features!, (rows) => rows.length === 0, within("no feature", ctx));
			await until(plan.requirements!, (rows) => rows.length === 0, within("no requirement", ctx));
			await until(
				plan.issues!,
				(rows) => rows.find(({ id }) => id === first.id)?.milestone === milestone.id,
				within("the issue kept in the milestone", ctx),
			);
		});
	});

	it("refuses rows of another project", async () => {
		await asOwner(async (plan, ctx) => {
			const { id } = await plan.saveFeature!({ project, name: "Checkout" }, ctx);
			await assert.rejects(plan.saveIssue!({ project: pi, title: "Stray", feature: id }, ctx), { code: "invalid" });
			await assert.rejects(plan.saveFeature!({ project: pi, id, name: "Mine" }, ctx), { code: "invalid" });
		});
	});
});

describe("an issue and its sessions", () => {
	it("starts a new session with the brief, refuses a hand-in by a person, and can move to an existing session", async () => {
		const provider = await testModelProvider(
			t,
			{ workspace: project, by: owner, script: ["Working on it.", "More.", "Again."] },
			context,
		);
		const model = { provider, model: ids.model("faux-1"), thinking: "off" } as const;
		await asOwner(async (plan, ctx) => {
			const { id } = await plan.saveIssue!({ project, title: "Form", body: "Add the pay form" }, ctx);
			const { session } = await plan.startIssue!({ project, issue: id, model }, ctx);
			await until(plan.issues!, (rows) => rows[0]?.session === session, within("the session", ctx));
			assert.equal(plan.issues!.value![0]?.status, "doing");
			assert.equal(plan.submitIssue, undefined);
			assert.equal(plan.snapshot, undefined);
			const answered = async () =>
				asServer(async (root) => (await root.get(SessionControl, { session })).answer({}, root));
			let answer = await answered();
			for (let tries = 0; answer.answers.length === 0 && tries < 100; tries++) {
				await new Promise((done) => setTimeout(done, 100));
				answer = await answered();
			}
			assert.equal(answer.answers[0]?.text, "Working on it.");
			assert.equal(answer.answers[0]?.author?.kind, "person");

			// Sent back with a note, then given to a session that is there already: both stay in its history.
			await plan.sendBack!({ issue: id, note: "Add a total too" }, ctx);
			const message = await messageWith("Add a total too", session, ctx);
			assert.match(message, /issue #1\b.*Form/);
			assert.match(message, /plan__submit/);
			assert.ok(message.includes(`issue: "${id}"`), message);
			const other = await asServer(async (root) =>
				makeWorkspace(
					await root.get(Things, {}),
					SessionWorkspace,
					{ workspace: project, name: "Old", input: { model }, by: { kind: "person", person: owner.person } },
					root,
				),
			);
			await plan.stopSession!({ issue: id }, ctx);
			for (let tries = 0; ; tries++) {
				try {
					await plan.startIssue!({ project, issue: id, session: sessionOf(other.workspace) }, ctx);
					break;
				} catch (error) {
					if (tries > 50) throw error; // still settling
					await new Promise((done) => setTimeout(done, 100));
				}
			}
			await until(plan.runs!, (rows) => rows.length === 2, within("two sessions", ctx));
			assert.equal(plan.issues!.value!.find((each) => each.id === id)?.session, sessionOf(other.workspace));
			await plan.setStatus!({ issue: id, status: "done" }, ctx);
			await assert.rejects(plan.startIssue!({ project, issue: id }, ctx), { code: "invalid" });
		});
	});

	it("starts one session for simultaneous starts, and can start after a refused one", async () => {
		const provider = await testModelProvider(
			t,
			{ workspace: project, by: owner, script: ["Working on it."] },
			context,
		);
		const model = { provider, model: ids.model("faux-1"), thinking: "off" } as const;
		await asOwner(async (plan, ctx) => {
			const { id } = await plan.saveIssue!({ project, title: "Form" }, ctx);
			// Refused for its state, then for a session that isn't there: neither keeps the issue from starting.
			await plan.setStatus!({ issue: id, status: "done" }, ctx);
			await assert.rejects(plan.startIssue!({ project, issue: id, model }, ctx), { code: "invalid" });
			await plan.setStatus!({ issue: id, status: "todo" }, ctx);
			const missing = sessionOf(ids.workspace("missing"));
			await assert.rejects(plan.startIssue!({ project, issue: id, session: missing }, ctx), { code: "forbidden" });

			const starts = await Promise.allSettled(
				[1, 2, 3].map(() => plan.startIssue!({ project, issue: id, model }, ctx)),
			);
			assert.equal(starts.filter(({ status }) => status === "fulfilled").length, 1);
			for (const start of starts)
				if (start.status === "rejected") assert.match(String(start.reason), /working on this issue already/);
			await until(plan.runs!, (rows) => rows.length > 0, within("the session", ctx));
			assert.equal(plan.runs!.value!.length, 1);
		});
	});

	it("refuses the project's assistant, and gives the issue to another session", async () => {
		const provider = await testModelProvider(
			t,
			{ workspace: project, by: owner, script: ["Working on it."] },
			context,
		);
		const model = { provider, model: ids.model("faux-1"), thinking: "off" } as const;
		const make = (name: string) =>
			asServer(async (root) => {
				const by = { kind: "person", person: owner.person } as const;
				const things = await root.get(Things, {});
				const made = { workspace: project, name, input: { model }, by };
				return sessionOf((await makeWorkspace(things, SessionWorkspace, made, root)).workspace);
			});
		const assistant = await make("Planbook assistant");
		const other = await make("Other");
		await asOwner(async (plan, ctx) => {
			await plan.setAssistant!({ project, session: assistant }, ctx);
			const { id } = await plan.saveIssue!({ project, title: "Form" }, ctx);
			await until(plan.issues!, (rows) => rows.length === 1, within("the issue", ctx));
			const before = plan.issues!.value![0];
			await assert.rejects(plan.startIssue!({ project, issue: id, session: assistant }, ctx), { code: "invalid" });
			assert.deepEqual(plan.issues!.value, [before]);

			await plan.startIssue!({ project, issue: id, session: other }, ctx);
			await until(plan.issues!, (rows) => rows[0]?.session === other, within("the other session", ctx));
			// The refused start left nothing in the issue's history.
			await until(plan.runs!, (rows) => rows.length > 0, within("the session", ctx));
			assert.deepEqual(
				plan.runs!.value!.map(({ session }) => session),
				[other],
			);
		});
	});

	describe("closed or deleted in progress", () => {
		const stateOf = (session: SessionId) =>
			asServer(async (root) => (await (await root.get(SessionControl, { session })).answer({}, root)).state);

		/** A model whose run goes on until it is stopped: its command outlasts every test. */
		async function longRunning() {
			const script = [callAnswer("bash", { command: "sleep 600" })];
			const provider = await testModelProvider(t, { workspace: project, by: owner, script }, context);
			return { provider, model: ids.model("faux-1"), thinking: "off" } as const;
		}

		it("stops its session's run, and keeps the session", async () => {
			const model = await longRunning();
			await asOwner(async (plan, ctx) => {
				const closed = await plan.saveIssue!({ project, title: "Form" }, ctx);
				const deleted = await plan.saveIssue!({ project, title: "Total" }, ctx);
				const first = (await plan.startIssue!({ project, issue: closed.id, model }, ctx)).session;
				const second = (await plan.startIssue!({ project, issue: deleted.id, model }, ctx)).session;
				assert.deepEqual([await stateOf(first), await stateOf(second)], ["working", "working"]);

				await plan.setStatus!({ issue: closed.id, status: "done" }, ctx);
				assert.deepEqual([await stateOf(first), await stateOf(second)], ["idle", "working"]);
				await plan.remove!({ sort: "issue", id: deleted.id }, ctx);
				assert.equal(await stateOf(second), "idle");
				await until(plan.issues!, (rows) => rows.length === 1, within("the issue deleted", ctx));
				assert.equal(plan.issues!.value![0]?.status, "done");
			});
		});

		it("stops a run whose issue was closed while it was being started", async () => {
			const model = await longRunning();
			await asOwner(async (plan, ctx) => {
				const { id } = await plan.saveIssue!({ project, title: "Form" }, ctx);
				const started = plan.startIssue!({ project, issue: id, model }, ctx);
				await until(plan.issues!, (rows) => rows[0]?.status === "doing", within("the issue given", ctx));
				await plan.setStatus!({ issue: id, status: "done" }, ctx);
				assert.equal(await stateOf((await started).session), "idle");
			});
		});

		it("leaves a session running that has another issue in progress", async () => {
			const model = await longRunning();
			await asOwner(async (plan, ctx) => {
				const issues: string[] = [];
				for (const title of ["Form", "Total", "Receipt"])
					issues.push((await plan.saveIssue!({ project, title }, ctx)).id);
				const [first, second, third] = issues as [string, string, string];
				const { session } = await plan.startIssue!({ project, issue: first, model }, ctx);
				await plan.startIssue!({ project, issue: second, session }, ctx);
				await plan.startIssue!({ project, issue: third, session }, ctx);

				await plan.setStatus!({ issue: first, status: "done" }, ctx);
				assert.equal(await stateOf(session), "working");
				await plan.remove!({ sort: "issue", id: second }, ctx);
				assert.equal(await stateOf(session), "working");
				// The last one in progress takes the run with it.
				await plan.setStatus!({ issue: third, status: "done" }, ctx);
				assert.equal(await stateOf(session), "idle");
			});
		});

		it("works for an issue without a session", async () => {
			await asOwner(async (plan, ctx) => {
				const { id } = await plan.saveIssue!({ project, title: "Form" }, ctx);
				await plan.setStatus!({ issue: id, status: "doing" }, ctx);
				await plan.setStatus!({ issue: id, status: "done" }, ctx);
				await until(plan.issues!, (rows) => rows[0]?.status === "done", within("the issue closed", ctx));
			});
		});

		it("doesn't stop a run for an issue already handed in", async () => {
			const model = await longRunning();
			await asOwner(async (plan, ctx) => {
				const { id } = await plan.saveIssue!({ project, title: "Form" }, ctx);
				const { session } = await plan.startIssue!({ project, issue: id, model }, ctx);
				await plan.setStatus!({ issue: id, status: "review" }, ctx);
				await plan.setStatus!({ issue: id, status: "done" }, ctx);
				assert.equal(await stateOf(session), "working");
			});
		});

		it("works when its session is archived or deleted", async () => {
			const model = await longRunning();
			await asOwner(async (plan, ctx) => {
				const place = await ctx.get(Workspace, { workspace: project });
				const closed = await plan.saveIssue!({ project, title: "Form" }, ctx);
				const deleted = await plan.saveIssue!({ project, title: "Total" }, ctx);
				const first = (await plan.startIssue!({ project, issue: closed.id, model }, ctx)).session;
				const second = (await plan.startIssue!({ project, issue: deleted.id, model }, ctx)).session;
				await place.archiveWorkspace!({ workspace: first, archived: true }, ctx);
				await place.removeWorkspace!({ workspace: second }, ctx);

				await plan.setStatus!({ issue: closed.id, status: "done" }, ctx);
				await plan.remove!({ sort: "issue", id: deleted.id }, ctx);
				await until(plan.issues!, (rows) => rows.length === 1, within("the issue deleted", ctx));
				assert.equal(plan.issues!.value![0]?.status, "done");
			});
		});
	});
});
