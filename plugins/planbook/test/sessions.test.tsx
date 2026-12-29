// The session list on page stand-ins: how many finished sessions it shows, and the one timer behind its times.

import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context, type EpochMs } from "@earendil-works/pi-roam/v1";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { type PageStandIns, pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { Ago } from "../ago.tsx";
import type { Issue } from "../contract.ts";
import { Sessions } from "../sessions.tsx";
import type { Places, Plan } from "../use-plan.ts";
import planbookWeb from "../web.tsx";

const MINUTE = 60_000;
const project = ids.workspace("shop");
/** Sessions "Old 1" (the latest) to "Old `count`", in a project. */
const finished = (count: number, now = "none", name = "Old", inProject: string = project) =>
	Array.from({ length: count }, (_, i) => {
		const workspace = `${name}-${i + 1}`;
		return [
			workspace,
			{ workspace, name: `${name} ${i + 1}`, project: inProject, now, activity: { touchedAt: 1000 - i } },
		] as const;
	});
const placesOf = (...sessions: ReturnType<typeof finished>) =>
	({ projects: [], sessions: new Map(sessions) }) as unknown as Places;
const planOf = (...issues: Partial<Issue>[]) => ({ issues }) as unknown as Plan;
const list = { go: () => {}, open: "", plan: planOf(), project };

let page: PageStandIns;
beforeEach(async () => {
	page = await pageStandIns(
		{
			tree: { workspace: ids.workspace("pi"), kind: ids.kind("pi.things.pi"), name: "Root", things: [] },
			serve: [],
			builtIns: ["things", "coding", "preferences"],
			facets: [{ name: "sugarforever.planbook", facet: planbookWeb }],
			address: "/",
		},
		context,
	);
});
afterEach(() => page.close(context));

const group = async (name: RegExp) =>
	(await page.screen.findByRole("heading", { name })).closest("section") as HTMLElement;
const rows = (section: HTMLElement) => section.querySelectorAll("li").length;

it("shows the latest 20 finished sessions, and all of them when asked", async () => {
	page.render(<Sessions {...list} places={placesOf(...finished(25), ...finished(22, "working", "Busy"))} />);
	const done = await group(/^Finished 25$/);
	assert.equal(rows(done), 20);
	assert.match(done.textContent ?? "", /Old 20/);
	assert.doesNotMatch(done.textContent ?? "", /Old 21/);
	assert.equal(rows(await group(/^Running 22$/)), 22);
	await page.user.click(page.screen.getByRole("button", { name: "See all 25" }));
	assert.equal(rows(done), 25);
	assert.equal(page.screen.queryByRole("button", { name: /^See all/ }), null);
	assert.deepEqual(page.errors, []);
});

it("keeps the open session visible among the older ones", async () => {
	page.render(<Sessions {...list} open="Old-24" places={placesOf(...finished(25))} />);
	const done = await group(/^Finished 25$/);
	assert.equal(rows(done), 21);
	assert.match(done.querySelector("[aria-current]")?.textContent ?? "", /Old 24/);
});

it("is short again in another project and in all of them", async () => {
	const places = placesOf(...finished(25), ...finished(25, "none", "Else", "other"));
	page.render(<Sessions {...list} places={places} />);
	await page.user.click(await page.screen.findByRole("button", { name: "See all 25" }));
	await page.user.click(page.screen.getByRole("checkbox", { name: "All projects" }));
	assert.equal(rows(await group(/^Finished 50$/)), 20);
	page.render(<Sessions {...list} places={places} project={ids.workspace("other")} />);
	await page.user.click(page.screen.getByRole("checkbox", { name: "All projects" }));
	assert.equal(rows(await group(/^Finished 25$/)), 20);
});

it("names the issue a session works on, else the last it did", async () => {
	const issue = (number: number, session: string, status: Issue["status"]) => ({ number, session, status });
	const plan = planOf(
		issue(1, "Old-1", "done"),
		issue(2, "Old-1", "todo"),
		issue(3, "Old-1", "done"),
		issue(4, "Old-2", "done"),
		issue(5, "Old-2", "done"),
	);
	page.render(<Sessions {...list} places={placesOf(...finished(2))} plan={plan} />);
	await page.screen.findByRole("button", { name: /Old 1.*#2/ });
	page.screen.getByRole("button", { name: /Old 2.*#5/ });
});

it("keeps every time current with one timer, which stops with the last", async (t) => {
	const timers = new Map<unknown, () => void>();
	const { setInterval: start, clearInterval: stop } = globalThis;
	t.mock.method(globalThis, "setInterval", (tick: () => void, ms: number) => {
		const timer = start(tick, ms);
		if (ms === MINUTE) timers.set(timer, tick);
		return timer;
	});
	t.mock.method(globalThis, "clearInterval", (timer: NodeJS.Timeout) => {
		timers.delete(timer);
		stop(timer);
	});
	let now = Date.now();
	t.mock.method(Date, "now", () => now);
	const at = now as EpochMs;
	const labels = [<Ago at={at} key="a" />, <Ago at={at} key="b" />];
	const text = () => page.screen.queryByRole("paragraph")?.textContent;

	page.render(<p>{labels}</p>);
	await waitFor(() => assert.equal(text(), "nownow"));
	await waitFor(() => assert.equal(timers.size, 1));
	now += 2 * MINUTE;
	for (const tick of timers.values()) tick();
	await waitFor(() => assert.equal(text(), "2m2m"));

	page.render(<p>None</p>);
	await waitFor(() => assert.equal(text(), "None"));
	await waitFor(() => assert.equal(timers.size, 0));
	now += 5 * MINUTE;
	page.render(<p>{labels}</p>);
	await waitFor(() => assert.notEqual(text(), "None"));
	assert.equal(text(), "7m7m");
});
