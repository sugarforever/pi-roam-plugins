// The project's issues as a board: one column per stored status, a card per issue. What waits for the person comes
// first in its column, and each card offers the one act that moves it on.

import { Button } from "@earendil-works/elanor-react";
import { AddIcon, ConfirmSheet, ErrorLine, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { TimeAgo } from "@earendil-works/pi-roam/v1/web/sessions";
import { useState } from "react";
import type { Go } from "./app.tsx";
import type { Issue, IssueStatus, Run } from "./contract.ts";
import { StartSheet } from "./issue-screen.tsx";
import { messages } from "./messages.ts";
import { StateChip } from "./parts.tsx";
import styles from "./planbook.module.css";
import { columnsOf } from "./progress.ts";
import type { Edit, Places, ProjectPlan } from "./use-plan.ts";

const COLUMNS = [
	{ status: "todo", title: "columnTodo" },
	{ status: "doing", title: "columnDoing" },
	{ status: "review", title: "columnReview" },
	{ status: "done", title: "columnDone" },
] as const satisfies readonly { status: IssueStatus; title: string }[];
/** The closed cards shown; the Issues tab has them all. */
const CLOSED_SHOWN = 10;

export function Kanban({
	plan,
	places,
	runs,
	edit,
	go,
	onAdd,
}: {
	readonly plan: ProjectPlan;
	readonly places: Places;
	readonly runs: readonly Run[];
	readonly edit: Edit | undefined;
	readonly go: Go;
	readonly onAdd: () => void;
}) {
	const { t } = useMessages(messages);
	const [starting, setStarting] = useState<Issue>();
	const [closing, setClosing] = useState<ReadonlySet<string>>();
	const columns = columnsOf(plan.issues, plan.state);
	const features = new Map(plan.features.map(({ id, name }) => [id, name]));
	// Only what was asked about and still waits: one sent back or closed meanwhile is left alone.
	const toClose = columns.review.filter(({ id }) => closing?.has(id));
	return (
		<>
			<div className={styles.columns}>
				{COLUMNS.map(({ status, title }) => {
					const issues = columns[status];
					const shown = status === "done" ? issues.slice(0, CLOSED_SHOWN) : issues;
					return (
						<section aria-label={t(title)} className={styles.column} data-planbook-column={status} key={status}>
							<div className={styles.columnHead}>
								<span aria-hidden="true" className={styles.dot} data-look={status} />
								<h2>{t(title)}</h2>
								<span className={styles.number}>{issues.length}</span>
								{edit === undefined ? null : status === "todo" ? (
									<Button density="compact" hierarchy="tertiary" iconStart={<AddIcon />} onClick={onAdd}>
										{t("addIssue")}
									</Button>
								) : status === "review" && issues.length > 1 ? (
									<Button
										data-planbook-close-all=""
										density="compact"
										hierarchy="primary"
										onClick={() => setClosing(new Set(issues.map(({ id }) => id)))}
									>
										{t("closeAll", issues.length)}
									</Button>
								) : null}
							</div>
							{issues.length === 0 ? <p className={styles.quiet}>{t("emptyColumn")}</p> : null}
							<ul>
								{shown.map((issue) => (
									<Card
										edit={edit}
										feature={features.get(issue.feature)}
										go={go}
										issue={issue}
										key={issue.id}
										onStart={() => setStarting(issue)}
										plan={plan}
										startedAt={
											runs.find((run) => run.issue === issue.id && run.session === issue.session)?.at
										}
									/>
								))}
							</ul>
							{shown.length === issues.length ? null : (
								<Button density="compact" hierarchy="tertiary" onClick={() => go({ tab: "issues" })}>
									{t("allClosed", issues.length)}
								</Button>
							)}
						</section>
					);
				})}
			</div>
			{starting === undefined || edit === undefined ? null : (
				<StartSheet
					edit={edit}
					issue={starting}
					onClose={() => setStarting(undefined)}
					onStarted={(session) => go({ session })}
					places={places}
				/>
			)}
			{closing === undefined || edit === undefined ? null : (
				<ConfirmSheet
					act={t("closeAll", toClose.length)}
					danger={false}
					onClose={() => setClosing(undefined)}
					onConfirm={async (ctx) => {
						for (const { id } of toClose) await edit.setStatus({ issue: id, status: "done" }, ctx);
					}}
					text={t("closeAllText")}
					title={t("closeAllTitle")}
				>
					<ul className={styles.asked}>
						{toClose.map(({ id, number, title }) => (
							<li key={id}>
								#{number} {title}
							</li>
						))}
					</ul>
				</ConfirmSheet>
			)}
		</>
	);
}

function Card({
	issue,
	feature,
	plan,
	startedAt,
	edit,
	go,
	onStart,
}: {
	readonly issue: Issue;
	readonly feature: string | undefined;
	readonly plan: ProjectPlan;
	readonly startedAt: Run["at"] | undefined;
	readonly edit: Edit | undefined;
	readonly go: Go;
	readonly onStart: () => void;
}) {
	const { t } = useMessages(messages);
	const action = useAction(edit);
	const state = plan.state(issue);
	const live = state === "running" || state === "waiting" || state === "failed";
	return (
		<li className={styles.issueCard} data-planbook-card={issue.number} data-state={state}>
			<div className={styles.cardTop}>
				<span>#{issue.number}</span>
				<span className={styles.kind}>
					<span aria-hidden="true" className={styles.dot} data-look={issue.type} />
					{t(issue.type)}
				</span>
			</div>
			<button className={styles.cardTitle} onClick={() => go({ issue: issue.id })} type="button">
				{issue.title}
			</button>
			{feature === undefined ? null : <small>{feature}</small>}
			{state === "review" && issue.report !== "" ? <p className={styles.excerpt}>{issue.report}</p> : null}
			{state === "todo" || state === "done" || state === "review" ? null : (
				<div className={styles.cardState}>
					<StateChip state={state} />
					{live && startedAt !== undefined ? <TimeAgo at={startedAt} className={styles.time} /> : null}
				</div>
			)}
			{state === "running" ? <div aria-hidden="true" className={styles.working} /> : null}
			{live || (edit !== undefined && state !== "done" && state !== "manual") ? (
				<div className={styles.cardActs}>
					{live ? (
						<Button
							density="compact"
							hierarchy={state === "running" ? "tertiary" : "secondary"}
							onClick={() => go({ session: issue.session })}
						>
							{t("openSession")}
						</Button>
					) : state === "review" ? (
						<Button
							density="compact"
							hierarchy="secondary"
							onClick={() =>
								void action.run(async (ctx) => edit?.setStatus({ issue: issue.id, status: "done" }, ctx))
							}
							pending={action.pending}
						>
							{t("close")}
						</Button>
					) : (
						<Button density="compact" hierarchy="secondary" onClick={onStart}>
							{state === "lost" ? t("startAgain") : t("start")}
						</Button>
					)}
				</div>
			) : null}
			<ErrorLine text={action.error} />
		</li>
	);
}
