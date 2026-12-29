// The agent tools through a real worker: an agent reads and builds the plan of its project, can't reach what stays
// with people, and starts an issue in a session of its own.
import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context, until } from "@earendil-works/pi-roam/v1";
import { OneThing, Things } from "@earendil-works/pi-roam/v1/server";
import {
	ids,
	TEST_MODEL_PROVIDER,
	type TestHarness,
	type TestServer,
	testHarness,
	testServer,
	within,
} from "@earendil-works/pi-roam/v1/testing";
import { fauxAssistantMessage, fauxText, fauxToolCall } from "@earendil-works/pi-roam/v1/worker";
import { PlanKind } from "../contract.ts";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const T = "tools.sugarforever__planbook__plan__";

let t: TestServer;
let h: TestHarness;
beforeEach(async () => {
	t = await testServer({ plugins: [ROOT, TEST_MODEL_PROVIDER] }, context);
	h = await testHarness(t, { plugins: [ROOT] }, context);
});
afterEach(async () => {
	try {
		await h?.close(context);
	} finally {
		await t?.close(context);
	}
});

/** What a script the agent runs answers, as text. */
async function script(code: string): Promise<string> {
	h.respond([
		fauxAssistantMessage([fauxToolCall("codemode", { code })], { stopReason: "toolUse" }),
		fauxAssistantMessage([fauxText("Done.")]),
	]);
	assert.equal((await h.ask("Go.", context)).status, "done");
	return h.results().at(-1)?.text ?? "";
}

it("plans, starts an issue in another session, and can't hand in what isn't its own", async () => {
	const planned = await script(
		`const m = await ${T}save_milestone({ name: "Launch", stage: "now" });
		const f = await ${T}save_feature({ name: "Checkout", milestone: m.id });
		await ${T}save_requirement({ feature: f.id, text: "Pays by card" });
		const i = await ${T}save_issue({ title: "Form", feature: f.id });
		const s = await ${T}start({ issue: i.id });
		const plan = await ${T}read({});
		return { counts: [plan.milestones.length, plan.features.length, plan.requirements.length, plan.issues.length],
			status: plan.issues[0].status, started: plan.issues[0].session === s.session, issue: i.id };`,
	);
	const made = JSON.parse(planned.slice(planned.indexOf("{"), planned.lastIndexOf("}") + 1));
	assert.deepEqual([made.counts, made.status, made.started], [[1, 1, 1, 1], "doing", true]);
	const refused = await script(
		`try { await ${T}submit({ issue: "${made.issue}", report: "mine" }); return "handed in"; }
		catch (error) { return String(error); }`,
	);
	assert.match(refused, /only the session working on an issue/);
	// Closing, confirming and deleting are no tools at all.
	const names = await script(`return Object.keys(tools).filter((name) => name.includes("planbook")).join(" ");`);
	assert.match(names, /plan__submit/);
	assert.doesNotMatch(names, /plan__(remove|delete|close|confirm|complete|set)/);
});

it("lets a session doing an issue hand it in, not change the plan above it or another issue", async () => {
	const made = await script(
		`const o = await ${T}save_issue({ title: "Other" });
		await ${T}save_issue({ id: o.id, title: "Theirs" });
		const i = await ${T}save_issue({ title: "Mine" });
		await ${T}start({ issue: i.id, session: "${h.workspace}" });
		return [i.id, o.id];`,
	);
	const [issue, other] = made.match(/[0-9a-f]{8}-[0-9a-f-]{27}/g) ?? [];
	assert.ok(issue !== undefined && other !== undefined, made);
	const said = await script(
		`let refusal = "";
		try { await ${T}save_milestone({ name: "Sneaky" }); } catch (error) { refusal = String(error); }
		let otherRefusal = "";
		try { await ${T}save_issue({ id: "${other}", title: "Sneaky" }); } catch (error) { otherRefusal = String(error); }
		await ${T}save_issue({ id: "${issue}", title: "Mine, clearer" });
		await ${T}save_issue({ title: "Found a bug", type: "bug" });
		const { status } = await ${T}submit({ issue: "${issue}", report: "All done" });
		const plan = await ${T}read({});
		return { refusal, otherRefusal, status, stored: plan.issues.find((each) => each.id === "${issue}").status,
			titles: plan.issues.map((each) => each.title).join("; ") };`,
	);
	assert.match(said, /can't change milestones/);
	assert.match(said, /"stored":\s*"review"/);
	assert.match(said, /can't change another/);
	assert.match(said, /"titles":\s*"Theirs; Mine, clearer; Found a bug"/);
});

it("reads the plan without the issues' long texts, and one issue of its project in full", async () => {
	const other = await t.host.root(async (ctx) => {
		const one = await ctx.get(OneThing, { kind: PlanKind.name });
		const thing = await until(one.thing, (id) => id !== "", within("the plan", ctx));
		const workspace = await (await ctx.get(Things, {})).pi({}, ctx);
		const plan = await ctx.get(PlanKind.contract, { workspace, thing: thing as never });
		return plan.saveIssue!({ project: ids.workspace("other"), title: "Theirs", body: "Secret" }, ctx);
	}, context);
	const said = await script(
		`const { id } = await ${T}save_issue({ title: "Form", body: "Add the pay form" });
		await ${T}start({ issue: id, session: "${h.workspace}" });
		await ${T}submit({ issue: id, report: "Added it" });
		const [{ activity, ...listed }] = (await ${T}read({})).issues;
		const { activity: now, body, report, ...rest } = await ${T}read_issue({ issue: id });
		const refusals = [];
		for (const issue of ["missing", "${other.id}"])
			try { refusals.push(await ${T}read_issue({ issue })); } catch (error) { refusals.push(String(error)); }
		return { listed, rest, body, report, activities: [activity, now], refusals };`,
	);
	assert.ok(said.includes("{"), said);
	const { listed, rest, body, report, activities, refusals } = JSON.parse(
		said.slice(said.indexOf("{"), said.lastIndexOf("}") + 1),
	);
	assert.deepEqual([listed.title, listed.status], ["Form", "review"]);
	// The same but for the long texts.
	assert.deepEqual(listed, rest);
	assert.deepEqual([body, report], ["Add the pay form", "Added it"]);
	// Its session may move on between the two reads, so they can differ.
	for (const activity of activities) assert.match(activity, /^(none|working|needs-you|failed)$/);
	assert.equal(refusals.length, 2);
	for (const refusal of refusals) assert.match(refusal, /no such issue/);
});
