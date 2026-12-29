// The plan's board on page stand-ins (`/v1/testing/page`): what waits for the reader, a requirement confirmed, an issue
// added inside a feature, and nothing to change without Edit.

import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context, type EpochMs, sessionOf } from "@earendil-works/pi-roam/v1";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { type PageStandIns, pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { agoText } from "../ago.tsx";
import { Board } from "../board.tsx";
import type { Feature, Issue, Requirement } from "../contract.ts";
import { stateOf } from "../progress.ts";
import type { Edit, Places, ProjectPlan } from "../use-plan.ts";
import planbookWeb from "../web.tsx";

const pi = ids.workspace("pi");
const project = ids.workspace("shop");
const at = 1 as EpochMs;
const feature: Feature = { id: "f1", project, milestone: "", name: "Checkout", about: "", at };
const requirement: Requirement = { id: "r1", project, feature: "f1", text: "Shows a receipt", confirmed: false, at };
const issue = (number: number, change: Partial<Issue>): Issue => ({
	id: `i${number}`,
	project,
	number,
	type: "task",
	title: `Issue ${number}`,
	body: "",
	feature: "f1",
	milestone: "",
	status: "todo",
	session: "",
	report: "",
	at,
	...change,
});
const activity = { idle: "none", busy: "working" } as const;
const plan: ProjectPlan = {
	project,
	milestones: [],
	features: [feature],
	requirements: [requirement],
	issues: [
		issue(1, { status: "doing", session: "idle" }),
		issue(2, { status: "doing", session: "busy" }),
		issue(3, { status: "done" }),
	],
	assistant: undefined,
	state: (each) => stateOf(each, (session) => activity[session as keyof typeof activity]),
};

const places = { projects: [], sessions: new Map() } as Places;
const rest = { places, runs: [] };

let page: PageStandIns;
let calls: unknown[] = [];
// Only what the board calls here.
const edit = {
	confirm: async (args: unknown) => void calls.push(["confirm", args]),
	setStatus: async (args: unknown) => void calls.push(["setStatus", args]),
	saveIssue: async (args: unknown) => void calls.push(["saveIssue", args]),
} as unknown as Edit;

beforeEach(async () => {
	calls = [];
	page = await pageStandIns(
		{
			tree: { workspace: pi, kind: ids.kind("pi.things.pi"), name: "Root", things: [] },
			serve: [],
			builtIns: ["things", "coding", "preferences"],
			facets: [{ name: "sugarforever.planbook", facet: planbookWeb }],
			address: "/",
		},
		context,
	);
});
afterEach(() => page.close(context));

it("puts an issue whose session stopped under what waits for the reader", async () => {
	page.render(<Board {...rest} edit={edit} go={() => {}} plan={plan} tab="overview" />);
	const waiting = (await page.screen.findByRole("heading", { name: "Waiting for you" })).closest("section");
	assert.match(waiting?.textContent ?? "", /Issue 1/);
	assert.doesNotMatch(waiting?.textContent ?? "", /Issue 2|Issue 3/);
	const running = page.screen.getByRole("heading", { name: "Running" }).closest("section");
	assert.match(running?.textContent ?? "", /Issue 2/);
});

it("confirms a requirement and adds an issue in its feature", async () => {
	page.render(<Board {...rest} edit={edit} go={() => {}} plan={plan} tab="features" />);
	await page.user.click(await page.screen.findByRole("checkbox", { name: "Shows a receipt" }));
	await waitFor(() => assert.deepEqual(calls, [["confirm", { requirement: "r1", confirmed: true }]]));
	await page.user.click(page.screen.getByRole("button", { name: "Add issue" }));
	await page.user.type(await page.screen.findByRole("textbox", { name: "Title" }), "Refund");
	await page.user.click(page.screen.getByRole("button", { name: "Save" }));
	await waitFor(() => assert.equal(calls.length, 2));
	assert.deepEqual(calls[1], [
		"saveIssue",
		{ project, title: "Refund", body: "", type: "task", feature: "f1", milestone: "" },
	]);
	assert.deepEqual(page.errors, []);
});

it("offers no change without Edit", async () => {
	page.render(<Board {...rest} edit={undefined} go={() => {}} plan={plan} tab="features" />);
	await page.screen.findByText("Checkout");
	assert.equal(page.screen.queryByRole("button", { name: /Add|Delete|Edit/ }), null);
});

it("puts each issue in its status's column, and opens the session of one that waits", async () => {
	const went: unknown[] = [];
	page.render(<Board {...rest} edit={edit} go={(change) => went.push(change)} plan={plan} tab="board" />);
	const doing = await page.screen.findByRole("region", { name: "In progress" });
	assert.match(doing.textContent ?? "", /Issue 1.*Waiting for you.*Issue 2.*Running/);
	assert.match(page.screen.getByRole("region", { name: "Closed" }).textContent ?? "", /Issue 3/);
	await page.user.click(page.screen.getAllByRole("button", { name: "Open session" })[0] as HTMLElement);
	assert.deepEqual(went, [{ session: "idle" }]);
});

it("offers the project's sessions for an issue, without its assistant", async () => {
	const session = (workspace: string, name: string) => [workspace, { workspace, name, project }] as const;
	const sessions = new Map([session("a", "Planbook assistant"), session("b", "Old")]);
	page.render(
		<Board
			edit={edit}
			go={() => {}}
			places={{ projects: [], sessions } as unknown as Places}
			plan={{ ...plan, issues: [issue(7, {})], assistant: sessionOf(ids.workspace("a")) }}
			runs={[]}
			tab="board"
		/>,
	);
	await page.user.click(await page.screen.findByRole("button", { name: "Start" }));
	await page.user.selectOptions(await page.screen.findByRole("combobox", { name: "Assign" }), "existing");
	const picker = page.screen.getByRole("combobox", { name: "Pick a session" });
	assert.deepEqual(
		[...picker.querySelectorAll("option")].map((each) => each.textContent),
		["Pick a session", "Old"],
	);
});

it("closes everything handed in only after asking", async () => {
	const handedIn = {
		...plan,
		issues: [issue(4, { status: "review", report: "Built it" }), issue(5, { status: "review" }), issue(6, {})],
	};
	page.render(<Board {...rest} edit={edit} go={() => {}} plan={handedIn} tab="board" />);
	await page.user.click(await page.screen.findByRole("button", { name: "Close 2" }));
	const dialog = await page.screen.findByRole("dialog");
	assert.match(dialog.textContent ?? "", /#4 Issue 4.*#5 Issue 5/);
	assert.deepEqual(calls, []);
	const act = [...dialog.querySelectorAll("button")].find((each) => each.textContent === "Close 2");
	await page.user.click(act as HTMLElement);
	await waitFor(() =>
		assert.deepEqual(calls, [
			["setStatus", { issue: "i4", status: "done" }],
			["setStatus", { issue: "i5", status: "done" }],
		]),
	);
	assert.deepEqual(page.errors, []);
});

it("shows the board without acts to who can't edit", async () => {
	page.render(<Board {...rest} edit={undefined} go={() => {}} plan={plan} tab="board" />);
	await page.screen.findByText("Issue 1");
	assert.equal(page.screen.queryByRole("button", { name: /^(Start|Close|Add)/ }), null);
});

it("says how long ago in English, whatever the reader's language", () => {
	const minute = 60_000;
	const spans = [0, 5 * minute, 59 * minute, 60 * minute, 23 * 60 * minute, 49 * 60 * minute];
	assert.deepEqual(spans.map(agoText), ["now", "5m", "59m", "1h", "23h", "2d"]);
});
