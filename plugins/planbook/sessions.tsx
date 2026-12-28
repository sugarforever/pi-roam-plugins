// The sessions at the end of the page: those waiting for the person, running and finished, of this project or of all.

import { Checkbox, Heading } from "@earendil-works/elanor-react";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { TimeAgo } from "@earendil-works/pi-roam/v1/web/sessions";
import { useId, useMemo, useState } from "react";
import type { Go } from "./app.tsx";
import type { Issue } from "./contract.ts";
import { messages } from "./messages.ts";
import styles from "./planbook.module.css";
import { needsMe, stateOf } from "./progress.ts";
import type { Places, Plan, SessionRow } from "./use-plan.ts";

const GROUPS = ["groupNeeds", "groupRunning", "groupDone"] as const;
/** The dot beside a group's name, in the board's colours. */
const LOOKS = { groupNeeds: "review", groupRunning: "doing", groupDone: "done" } as const;
type Group = (typeof GROUPS)[number];

/** Where a session belongs: a failure or an issue waiting comes first, then what it does. */
export function groupOf(session: Pick<SessionRow, "now">, issues: readonly Pick<Issue, "status" | "session">[]): Group {
	const waits = issues.some((issue) => needsMe(stateOf(issue, () => session.now)));
	if (session.now === "working") return "groupRunning";
	return waits || session.now === "failed" || session.now === "needs-you" ? "groupNeeds" : "groupDone";
}

export function Sessions({
	places,
	plan,
	project,
	open,
	go,
}: {
	readonly places: Places;
	readonly plan: Plan;
	readonly project: WorkspaceId | undefined;
	readonly open: string;
	readonly go: Go;
}) {
	const { t } = useMessages(messages);
	const label = useId();
	const [all, setAll] = useState(false);
	const groups = useMemo(() => {
		const found: Record<Group, { session: SessionRow; issue: Issue | undefined }[]> = {
			groupNeeds: [],
			groupRunning: [],
			groupDone: [],
		};
		const newest = [...places.sessions.values()].sort(
			(a, b) => (b.activity?.touchedAt ?? 0) - (a.activity?.touchedAt ?? 0),
		);
		for (const session of newest) {
			if (!all && session.project !== project) continue;
			const issues = plan.issues.filter((issue) => issue.session === session.workspace);
			// The one it works on now, else the last it did.
			const issue = issues.find(({ status }) => status !== "done") ?? issues.at(-1);
			found[groupOf(session, issues)].push({ session, issue });
		}
		return found;
	}, [places, plan, project, all]);
	const names = new Map(places.projects.map(({ workspace, name }) => [workspace as string, name]));
	return (
		<aside aria-label={t("sessions")} className={styles.sessions}>
			<div className={styles.sideHead}>
				<Heading level={2} size={6}>
					{t("sessions")}
				</Heading>
				<span className={styles.scope}>
					<Checkbox.Root aria-labelledby={label} checked={all} onCheckedChange={(on: boolean) => setAll(on)}>
						<Checkbox.Indicator />
					</Checkbox.Root>
					<span id={label}>{t("allProjects")}</span>
				</span>
			</div>
			{GROUPS.every((group) => groups[group].length === 0) ? (
				<p className={styles.quiet}>{t("noSessions")}</p>
			) : null}
			{GROUPS.map((group) =>
				groups[group].length === 0 ? null : (
					<section data-planbook-group={group} key={group}>
						<h3>
							<span aria-hidden="true" className={styles.dot} data-look={LOOKS[group]} />
							{t(group)} <span>{groups[group].length}</span>
						</h3>
						<ul>
							{groups[group].map(({ session, issue }) => (
								<li key={session.workspace}>
									<button
										aria-current={session.workspace === open ? "true" : undefined}
										className={styles.row}
										onClick={() =>
											go({
												session: session.workspace,
												...(session.project === "" || session.project === project
													? {}
													: { project: session.project, issue: "" }),
											})
										}
										type="button"
									>
										<span className={styles.rowName}>
											{session.name}
											<small>
												{issue === undefined || session.name.startsWith(`#${issue.number} `)
													? null
													: `#${issue.number} `}
												{all ? names.get(session.project) : null}
											</small>
										</span>
										{session.activity === undefined ? null : (
											<TimeAgo at={session.activity.touchedAt} className={styles.time} />
										)}
									</button>
								</li>
							))}
						</ul>
					</section>
				),
			)}
		</aside>
	);
}
