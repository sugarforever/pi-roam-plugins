import assert from "node:assert/strict";
import { it } from "node:test";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { Issue, Requirement } from "../contract.ts";
import { needsMe, progressOf, stateOf } from "../progress.ts";

const issue = (status: Issue["status"], session = ""): Issue => ({
	id: crypto.randomUUID(),
	project: "p" as WorkspaceId,
	number: 1,
	type: "task",
	title: "t",
	body: "",
	feature: "",
	milestone: "",
	status,
	session,
	report: "",
	at: 0 as Issue["at"],
});
const requirement = (confirmed: boolean) => ({ confirmed }) as Requirement;

it("reads an issue's state from its session while it is being done", () => {
	const at = (activity: Parameters<typeof stateOf>[1] extends (s: string) => infer A ? A : never) =>
		stateOf(issue("doing", "s"), () => activity);
	assert.equal(at("working"), "running");
	assert.equal(at("none"), "waiting");
	assert.equal(at("failed"), "failed");
	assert.equal(at(undefined), "lost");
	assert.equal(
		stateOf(issue("doing"), () => undefined),
		"manual",
	);
	// Handed in or closed: the session no longer decides.
	assert.equal(
		stateOf(issue("review", "s"), () => "working"),
		"review",
	);
	assert.equal(
		stateOf(issue("done", "s"), () => "failed"),
		"done",
	);
	assert.deepEqual((["todo", "manual", "running", "done"] as const).filter(needsMe), []);
	assert.deepEqual(
		(["waiting", "failed", "lost", "review"] as const).filter((each) => !needsMe(each)),
		[],
	);
});

it("calls a feature done only when every issue is closed and every requirement confirmed", () => {
	assert.equal(progressOf([], []).done, false);
	assert.equal(progressOf([issue("done")], [requirement(false)]).done, false);
	assert.equal(progressOf([issue("done"), issue("review")], [requirement(true)]).done, false);
	assert.deepEqual(progressOf([issue("done")], [requirement(true)]), {
		issues: 1,
		closed: 1,
		requirements: 1,
		confirmed: 1,
		done: true,
	});
});
