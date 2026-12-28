// The page side: the full-page app, its row in the coding app's sidebar and its command.

import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { appView, command, pageHold, StepsIcon, thingPage } from "@earendil-works/pi-roam/v1/web";
import { CodingRailSections } from "@earendil-works/pi-roam/v1/web/coding";
import { PlanbookAppView } from "./app.tsx";
import { PlanbookApp, PlanKind } from "./contract.ts";
import { messages } from "./messages.ts";
import { planbookPlugin } from "./plugin.ts";
import { OpenPlanbook, PlanbookCommandHold, RailPlanbook } from "./rail.tsx";
import { planRoute } from "./route.ts";

export default defineFacet((_host, self) => {
	// The plan itself has no view of its own: the app draws it, over every project.
	thingPage(self, PlanKind, { title: messages.message("planbook"), icon: StepsIcon, views: [] });
	appView(self, {
		id: PlanbookApp,
		title: messages.message("planbook"),
		icon: StepsIcon,
		component: PlanbookAppView,
		route: planRoute,
	});
	self.contribute(CodingRailSections, [
		{ slot: "header", part: planbookPlugin.id("rail"), order: 0, component: RailPlanbook },
	]);
	command(self, OpenPlanbook);
	pageHold(self, PlanbookCommandHold);
	self.contribute(Translations, messages.translations);
});
