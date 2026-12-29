// One issue: what it asks, where it stands, the session working on it, and what the person can do next.

import { Button, Heading, TextArea } from "@earendil-works/elanor-react";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import type { ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { ArrowBackIcon, ErrorLine, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { firstOffered, ModelPicker, useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import { useNearestDefaults } from "@earendil-works/pi-roam/v1/web/sessions";
import { useState } from "react";
import { Ago } from "./ago.tsx";
import type { Go } from "./app.tsx";
import { Dialog, RowActions } from "./board.tsx";
import type { Issue, Run } from "./contract.ts";
import { messages } from "./messages.ts";
import { Choice, FormSheet, StateChip } from "./parts.tsx";
import styles from "./planbook.module.css";
import type { Edit, Places, ProjectPlan } from "./use-plan.ts";

export function IssueScreen({
	issue,
	plan,
	places,
	runs,
	edit,
	go,
}: {
	readonly issue: Issue;
	readonly plan: ProjectPlan;
	readonly places: Places;
	readonly runs: readonly Run[];
	readonly edit: Edit | undefined;
	readonly go: Go;
}) {
	const { t } = useMessages(messages);
	const action = useAction(edit);
	const [asked, setAsked] = useState<"start" | "edit" | "delete">();
	const [note, setNote] = useState("");
	const state = plan.state(issue);
	const feature = plan.features.find(({ id }) => id === issue.feature);
	const history = runs.filter((run) => run.issue === issue.id).sort((a, b) => b.at - a.at);
	const setStatus = (status: Issue["status"]) =>
		void action.run(async (ctx) => edit?.setStatus({ issue: issue.id, status }, ctx));
	const canStart = state !== "done" && state !== "running";
	return (
		<article className={styles.issue}>
			<Button density="compact" hierarchy="tertiary" iconStart={<ArrowBackIcon />} onClick={() => go({ issue: "" })}>
				{t("back")}
			</Button>
			<div className={styles.cardHead}>
				<Heading level={2} size={5}>
					#{issue.number} {issue.title}
				</Heading>
				{edit === undefined ? null : (
					<RowActions onDelete={() => setAsked("delete")} onEdit={() => setAsked("edit")} />
				)}
			</div>
			<p className={styles.meta}>
				<StateChip state={state} />
				{t(issue.type)}
				{feature === undefined ? null : ` · ${feature.name}`}
			</p>
			{edit === undefined ? null : (
				<div className={styles.actions}>
					{canStart ? (
						<Button
							data-planbook-start=""
							hierarchy={state === "review" || state === "waiting" ? "secondary" : "primary"}
							onClick={() => setAsked("start")}
						>
							{issue.session === "" ? t("start") : t("startAgain")}
						</Button>
					) : null}
					{state === "running" ? (
						<Button
							hierarchy="secondary"
							onClick={() => void action.run((ctx) => edit.stopSession({ issue: issue.id }, ctx))}
							pending={action.pending}
						>
							{t("stop")}
						</Button>
					) : null}
					{state === "done" ? (
						<Button hierarchy="secondary" onClick={() => setStatus("todo")}>
							{t("reopen")}
						</Button>
					) : (
						<Button
							data-planbook-close=""
							hierarchy={state === "review" ? "primary" : "secondary"}
							onClick={() => setStatus("done")}
							semantic={state === "review" ? "positive" : "neutral"}
						>
							{issue.session === "" ? t("closeWithoutSession") : t("close")}
						</Button>
					)}
				</div>
			)}
			<ErrorLine text={action.error} />
			{issue.body === "" ? null : <p className={styles.text}>{issue.body}</p>}
			{issue.report === "" ? null : (
				<section className={styles.section}>
					<Heading level={3} size={6}>
						{t("report")}
					</Heading>
					<p className={styles.text}>{issue.report}</p>
				</section>
			)}
			{state === "review" && edit !== undefined ? (
				<form
					className={styles.form}
					onSubmit={(event) => {
						event.preventDefault();
						if (note.trim() === "" || action.pending) return;
						void action.run(async (ctx) => {
							await edit.sendBack({ issue: issue.id, note: note.trim() }, ctx);
							setNote("");
						});
					}}
				>
					<TextArea
						aria-label={t("sendBackPlaceholder")}
						maxLength={20_000}
						onChange={(event) => setNote(event.target.value)}
						placeholder={t("sendBackPlaceholder")}
						rows={3}
						value={note}
					/>
					<Button disabled={note.trim() === ""} hierarchy="secondary" pending={action.pending} type="submit">
						{t("sendBack")}
					</Button>
				</form>
			) : null}
			{history.length === 0 ? null : (
				<section className={styles.section}>
					<Heading level={3} size={6}>
						{t("history")}
					</Heading>
					<ul className={styles.issues}>
						{history.map((run) => {
							const session = places.sessions.get(run.session);
							return (
								<li key={run.session}>
									<button
										className={styles.row}
										disabled={session === undefined}
										onClick={() => go({ session: run.session })}
										type="button"
									>
										<span className={styles.rowName}>
											{session?.name ?? t("sessionGone")}
											<small>{run.session === issue.session ? t("current") : t("earlier")}</small>
										</span>
										<Ago at={run.at} />
									</button>
								</li>
							);
						})}
					</ul>
				</section>
			)}
			{edit === undefined || asked === undefined ? null : asked === "start" ? (
				<StartSheet
					assistant={plan.assistant}
					edit={edit}
					issue={issue}
					onClose={() => setAsked(undefined)}
					onStarted={(session) => go({ session })}
					places={places}
				/>
			) : (
				<Dialog
					asked={
						asked === "edit"
							? { kind: "issue", row: issue }
							: { kind: "delete", sort: "issue", id: issue.id, name: issue.title }
					}
					edit={edit}
					onClose={() => setAsked(undefined)}
					plan={plan}
				/>
			)}
		</article>
	);
}

/** Gives the issue to a new session with a model, or to one of the project's sessions. */
export function StartSheet({
	issue,
	assistant,
	places,
	edit,
	onStarted,
	onClose,
}: {
	readonly issue: Issue;
	readonly assistant: SessionId | undefined;
	readonly places: Places;
	readonly edit: Edit;
	readonly onStarted: (session: SessionId) => void;
	readonly onClose: () => void;
}) {
	const { t } = useMessages(messages);
	const nearest = useNearestDefaults(issue.project);
	const offered = useSessionModels(issue.project, "new");
	const models = offered.kind === "ready" ? offered.rows : undefined;
	const [picked, setPicked] = useState<ModelChoice>();
	const [where, setWhere] = useState("new");
	const [existing, setExisting] = useState("");
	const model =
		picked ?? (nearest.kind === "ready" ? nearest.defaults?.model : undefined) ?? firstOffered(models) ?? null;
	const sessions = [...places.sessions.values()].filter(
		(session) => session.project === issue.project && session.workspace !== assistant,
	);
	const refusal = offered.kind === "unavailable" ? offered.why : offered.kind === "failed" ? offered.error : undefined;
	return (
		<FormSheet
			act={where === "new" ? t("start") : t("assign")}
			fields={[]}
			onClose={onClose}
			onSave={async (_values, ctx) => {
				if (where === "new" && model === null) throw new Error(t("chooseModelFirst"));
				const { session } = await edit.startIssue(
					{
						project: issue.project,
						issue: issue.id,
						...(where === "new" ? { model } : { session: existing as SessionId }),
					},
					ctx,
				);
				onStarted(session);
			}}
			ready={where === "new" ? model !== null : existing !== ""}
			title={`#${issue.number} ${issue.title}`}
		>
			<Choice
				label={t("assign")}
				onChange={setWhere}
				options={[
					{ value: "new", label: t("startNew") },
					{ value: "existing", label: t("startExisting") },
				]}
				value={where}
			/>
			{where === "new" ? (
				<ModelPicker addProvidersAt={issue.project} models={models} onChange={setPicked} value={model} />
			) : (
				<Choice
					label={t("pickSession")}
					onChange={setExisting}
					options={[
						{ value: "", label: t("pickSession") },
						...sessions.map(({ workspace, name }) => ({ value: workspace as string, label: name })),
					]}
					value={existing}
				/>
			)}
			<ErrorLine text={refusal} />
		</FormSheet>
	);
}
