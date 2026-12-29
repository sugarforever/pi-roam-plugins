// What a session is told when it gets an issue or gets one back: agent-facing, so plain English.

import { agentTool } from "@earendil-works/pi-roam/v1";
import { type Feature, type Issue, PlanKind, type Requirement } from "./contract.ts";

export function briefOf(issue: Issue, feature: Feature | undefined, requirements: readonly Requirement[]): string {
	const parts = [`Planbook issue #${issue.number} (${issue.type}): ${issue.title}`];
	if (issue.body !== "") parts.push(issue.body);
	if (feature !== undefined) {
		parts.push(`It is part of the feature "${feature.name}".${feature.about === "" ? "" : `\n${feature.about}`}`);
		if (requirements.length > 0)
			parts.push(`The feature's requirements:\n${requirements.map(({ text }) => `- ${text}`).join("\n")}`);
	}
	parts.push(
		`Work on this issue only. When it is finished and checked, hand it in with ${agentTool(PlanKind.name, "submit")} ` +
			`({ issue: "${issue.id}", report }): say what changed, how you checked it and what is left. A person closes it. ` +
			"If you need an answer or a decision first, ask here and stop. Write in the issue's language.",
	);
	return parts.join("\n\n");
}

/** What a session is told when a person sends `issue` back to it with `note`. */
export function sentBackOf(issue: Issue, note: string): string {
	return [
		`Planbook issue #${issue.number} is sent back: ${issue.title}`,
		note,
		`When this is done and checked, hand the issue in again with ${agentTool(PlanKind.name, "submit")} ` +
			`({ issue: "${issue.id}", report }).`,
	].join("\n\n");
}
