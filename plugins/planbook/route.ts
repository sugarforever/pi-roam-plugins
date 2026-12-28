// The app's piece of the address: the project, the tab, the issue shown and the session open beside it. So Back closes
// what was opened last, and a reload comes back to it.

import type { RouteShape } from "@earendil-works/pi-roam/v1/web";

export const TABS = ["board", "overview", "milestones", "features", "issues"] as const;
export type Tab = (typeof TABS)[number];

/** `""`: no project chosen yet, no issue, no session. */
export type Shown = {
	readonly project: string;
	readonly tab: Tab;
	readonly issue: string;
	readonly session: string;
};
export const START: Shown = { project: "", tab: "board", issue: "", session: "" };

const NONE = "~";

export const planRoute: RouteShape<Shown> = {
	parse: (segments) => {
		if (segments.length === 0) return { value: START, inner: [] };
		const [project = "", tab, issue = NONE, session = NONE, ...rest] = segments;
		const known = TABS.find((each) => `~${each}` === tab);
		if (known === undefined || rest.length > 0) return undefined;
		const id = (text: string) => (text === NONE ? "" : text);
		return { value: { project: id(project), tab: known, issue: id(issue), session: id(session) }, inner: [] };
	},
	format: ({ project, tab, issue, session }) =>
		project === "" && issue === "" && session === "" && tab === START.tab
			? []
			: [project || NONE, `~${tab}`, ...(issue || session ? [issue || NONE] : []), ...(session ? [session] : [])],
};
