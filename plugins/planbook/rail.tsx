// "Planbook" in the coding app's sidebar, and the command that opens it from anywhere.

import { Button } from "@earendil-works/elanor-react";
import { type Command, StepsIcon, useCommand, useLinks, useMessages } from "@earendil-works/pi-roam/v1/web";
import { PlanbookApp } from "./contract.ts";
import { messages } from "./messages.ts";
import { planbookPlugin } from "./plugin.ts";
import { usePlanThing } from "./use-plan.ts";

export const OpenPlanbook: Command = {
	id: planbookPlugin.id("open"),
	title: messages.message("open"),
	icon: StepsIcon,
};

/** The way to the app; `undefined` until it is known, and for who may not read the plan. */
function useOpen() {
	const links = useLinks();
	const { workspace, thing } = usePlanThing();
	if (workspace === undefined || thing === undefined) return undefined;
	return () => links.open({ kind: "workspace", workspace }, { kind: "app", app: PlanbookApp });
}

export function RailPlanbook() {
	const { t } = useMessages(messages);
	const open = useOpen();
	if (open === undefined) return null;
	return (
		<Button data-planbook-open="" hierarchy="tertiary" iconStart={<StepsIcon />} onClick={open}>
			{t("planbook")}
		</Button>
	);
}

/** The command's handler, for the page's life. */
export function PlanbookCommandHold() {
	useCommand(OpenPlanbook, useOpen());
	return null;
}
