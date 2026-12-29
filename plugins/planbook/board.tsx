// The chosen project's plan by tab: the board of issues, the overview, the roadmap's milestones, the features with their requirements, and
// the issues.

import { Button, Checkbox, Heading, IconButton, Input } from "@earendil-works/elanor-react";
import { AddIcon, DeleteIcon, EditIcon, ErrorLine, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useState } from "react";
import type { Go } from "./app.tsx";
import {
	type Feature,
	type Issue,
	type Milestone,
	type Requirement,
	type Run,
	type SORTS,
	STAGES,
	TYPES,
} from "./contract.ts";
import { Kanban } from "./kanban.tsx";
import { messages } from "./messages.ts";
import { ConfirmSheet, FormSheet, ProgressLine, StateChip } from "./parts.tsx";
import styles from "./planbook.module.css";
import { milestoneOf, needsMe, progressOf, roadmap } from "./progress.ts";
import type { Tab } from "./route.ts";
import type { Edit, Places, ProjectPlan } from "./use-plan.ts";

type Sort = (typeof SORTS)[number];
/** What a dialog is open for: a new row (with where it goes) or one there. */
type Asked =
	| { readonly kind: "milestone"; readonly row?: Milestone }
	| { readonly kind: "feature"; readonly row?: Feature; readonly milestone?: string }
	| { readonly kind: "issue"; readonly row?: Issue; readonly feature?: string }
	| { readonly kind: "delete"; readonly sort: Sort; readonly id: string; readonly name: string };
type Ask = (asked: Asked) => void;

type BoardProps = {
	readonly plan: ProjectPlan;
	readonly edit: Edit | undefined;
	readonly go: Go;
	readonly ask: Ask;
};

export function Board({
	plan,
	tab,
	edit,
	go,
	places,
	runs,
}: Omit<BoardProps, "ask"> & { readonly tab: Tab; readonly places: Places; readonly runs: readonly Run[] }) {
	const [asked, setAsked] = useState<Asked>();
	const Shown = tab === "board" ? undefined : TAB_VIEWS[tab];
	return (
		<div className={styles.board}>
			{tab === "board" || tab === "overview" ? <Totals plan={plan} /> : null}
			{Shown === undefined ? (
				<Kanban
					edit={edit}
					go={go}
					onAdd={() => setAsked({ kind: "issue" })}
					places={places}
					plan={plan}
					runs={runs}
				/>
			) : (
				<Shown ask={setAsked} edit={edit} go={go} plan={plan} />
			)}
			{asked === undefined || edit === undefined ? null : (
				<Dialog asked={asked} edit={edit} onClose={() => setAsked(undefined)} plan={plan} />
			)}
		</div>
	);
}

const TAB_VIEWS = { overview: Overview, milestones: Milestones, features: Features, issues: Issues } as const;

/** The three numbers to look at first. */
function Totals({ plan }: { readonly plan: ProjectPlan }) {
	const { t } = useMessages(messages);
	const states = plan.issues.map(plan.state);
	const needs = states.filter(needsMe).length;
	return (
		<dl className={styles.totals}>
			<div data-planbook-total="needs" data-warn={needs === 0 ? undefined : ""}>
				<dt>{t("groupNeeds")}</dt>
				<dd>{needs}</dd>
			</div>
			<div data-planbook-total="running">
				<dt>{t("groupRunning")}</dt>
				<dd>{states.filter((state) => state === "running").length}</dd>
			</div>
			<div data-planbook-total="closed">
				<dt>{t("stateDone")}</dt>
				<dd>
					{states.filter((state) => state === "done").length}
					<small> / {states.length}</small>
				</dd>
			</div>
		</dl>
	);
}

function needsIn(plan: ProjectPlan, issues: readonly Issue[]): number {
	return issues.filter((issue) => needsMe(plan.state(issue))).length;
}

function Overview({ plan, edit, go, ask }: BoardProps) {
	const { t } = useMessages(messages);
	const needs = plan.issues.filter((issue) => needsMe(plan.state(issue)));
	const running = plan.issues.filter((issue) => plan.state(issue) === "running");
	const open = roadmap(plan.milestones).filter(({ done }) => !done);
	const empty = plan.milestones.length + plan.features.length + plan.issues.length === 0;
	return (
		<>
			{empty ? (
				<p className={styles.quiet}>{t("emptyPlan")}</p>
			) : (
				<ProgressLine needs={needs.length} progress={progressOf(plan.issues, plan.requirements)} />
			)}
			{edit === undefined ? null : (
				<div className={styles.actions}>
					<Button hierarchy="secondary" iconStart={<AddIcon />} onClick={() => ask({ kind: "milestone" })}>
						{t("addMilestone")}
					</Button>
					<Button hierarchy="secondary" iconStart={<AddIcon />} onClick={() => ask({ kind: "feature" })}>
						{t("addFeature")}
					</Button>
					<Button hierarchy="secondary" iconStart={<AddIcon />} onClick={() => ask({ kind: "issue" })}>
						{t("addIssue")}
					</Button>
				</div>
			)}
			{needs.length === 0 ? null : (
				<Section title={t("groupNeeds")}>
					<IssueList go={go} issues={needs} plan={plan} />
				</Section>
			)}
			{running.length === 0 ? null : (
				<Section title={t("groupRunning")}>
					<IssueList go={go} issues={running} plan={plan} />
				</Section>
			)}
			{open.length === 0 ? null : (
				<Section title={t("milestones")}>
					<ul className={styles.cards}>
						{open.map((milestone) => {
							const inside = insideOf(plan, milestone.id);
							return (
								<li className={styles.card} key={milestone.id}>
									<div className={styles.cardHead}>
										<button className={styles.link} onClick={() => go({ tab: "milestones" })} type="button">
											{milestone.name}
										</button>
										<small>{t(milestone.stage)}</small>
									</div>
									<ProgressLine
										needs={needsIn(plan, inside.issues)}
										progress={progressOf(inside.issues, inside.requirements)}
									/>
								</li>
							);
						})}
					</ul>
				</Section>
			)}
		</>
	);
}

/** What counts for a milestone: its features, their requirements, and the issues in either. */
function insideOf(plan: ProjectPlan, milestone: string) {
	const byId = new Map(plan.features.map((feature) => [feature.id, feature]));
	const features = plan.features.filter((feature) => feature.milestone === milestone);
	const ids = new Set(features.map(({ id }) => id));
	return {
		features,
		requirements: plan.requirements.filter(({ feature }) => ids.has(feature)),
		issues: plan.issues.filter((issue) => milestoneOf(issue, byId) === milestone),
	};
}

function Milestones({ plan, edit, go, ask }: BoardProps) {
	const { t } = useMessages(messages);
	const action = useAction(edit);
	return (
		<>
			<Bar add={edit === undefined ? undefined : () => ask({ kind: "milestone" })} label={t("addMilestone")} />
			<ErrorLine text={action.error} />
			{plan.milestones.length === 0 ? <p className={styles.quiet}>{t("noMilestones")}</p> : null}
			<ul className={styles.cards}>
				{roadmap(plan.milestones).map((milestone) => {
					const { features, requirements, issues } = insideOf(plan, milestone.id);
					const alone = issues.filter(({ feature }) => feature === "");
					return (
						<li className={styles.card} data-done={milestone.done ? "" : undefined} key={milestone.id}>
							<div className={styles.cardHead}>
								<Heading level={3} size={6}>
									{milestone.name}
								</Heading>
								<small>{milestone.done ? t("doneMark") : t(milestone.stage)}</small>
								{edit === undefined ? null : (
									<RowActions
										onDelete={() =>
											ask({ kind: "delete", sort: "milestone", id: milestone.id, name: milestone.name })
										}
										onEdit={() => ask({ kind: "milestone", row: milestone })}
									>
										<Button
											density="compact"
											hierarchy="tertiary"
											onClick={() =>
												void action.run((ctx) =>
													edit.completeMilestone({ milestone: milestone.id, done: !milestone.done }, ctx),
												)
											}
										>
											{milestone.done ? t("reopen") : t("complete")}
										</Button>
									</RowActions>
								)}
							</div>
							{milestone.goal === "" ? null : <p className={styles.text}>{milestone.goal}</p>}
							<ProgressLine needs={needsIn(plan, issues)} progress={progressOf(issues, requirements)} />
							<ul className={styles.rows}>
								{features.map((feature) => {
									const own = plan.issues.filter((issue) => issue.feature === feature.id);
									const checks = plan.requirements.filter((each) => each.feature === feature.id);
									return (
										<li key={feature.id}>
											<button className={styles.link} onClick={() => go({ tab: "features" })} type="button">
												{feature.name}
											</button>
											<ProgressLine needs={needsIn(plan, own)} progress={progressOf(own, checks)} />
										</li>
									);
								})}
							</ul>
							<IssueList go={go} issues={alone} plan={plan} />
							{edit === undefined ? null : (
								<Button
									density="compact"
									hierarchy="tertiary"
									iconStart={<AddIcon />}
									onClick={() => ask({ kind: "feature", milestone: milestone.id })}
								>
									{t("addFeature")}
								</Button>
							)}
						</li>
					);
				})}
			</ul>
		</>
	);
}

function Features({ plan, edit, go, ask }: BoardProps) {
	const { t } = useMessages(messages);
	const names = new Map(plan.milestones.map(({ id, name }) => [id, name]));
	return (
		<>
			<Bar add={edit === undefined ? undefined : () => ask({ kind: "feature" })} label={t("addFeature")} />
			{plan.features.length === 0 ? <p className={styles.quiet}>{t("noFeatures")}</p> : null}
			<ul className={styles.cards}>
				{plan.features.map((feature) => {
					const issues = plan.issues.filter((issue) => issue.feature === feature.id);
					const requirements = plan.requirements.filter((each) => each.feature === feature.id);
					const progress = progressOf(issues, requirements);
					return (
						<li className={styles.card} data-done={progress.done ? "" : undefined} key={feature.id}>
							<div className={styles.cardHead}>
								<Heading level={3} size={6}>
									{feature.name}
								</Heading>
								<small>{progress.done ? t("doneMark") : names.get(feature.milestone)}</small>
								{edit === undefined ? null : (
									<RowActions
										onDelete={() =>
											ask({ kind: "delete", sort: "feature", id: feature.id, name: feature.name })
										}
										onEdit={() => ask({ kind: "feature", row: feature })}
									/>
								)}
							</div>
							{feature.about === "" ? null : <p className={styles.text}>{feature.about}</p>}
							<ProgressLine needs={needsIn(plan, issues)} progress={progress} />
							<h4 className={styles.small}>{t("requirements")}</h4>
							<Requirements ask={ask} edit={edit} feature={feature} requirements={requirements} />
							<h4 className={styles.small}>{t("issues")}</h4>
							<IssueList go={go} issues={issues} plan={plan} />
							{edit === undefined ? null : (
								<Button
									density="compact"
									hierarchy="tertiary"
									iconStart={<AddIcon />}
									onClick={() => ask({ kind: "issue", feature: feature.id })}
								>
									{t("addIssue")}
								</Button>
							)}
						</li>
					);
				})}
			</ul>
		</>
	);
}

/** A feature's requirements: a tick confirms one, by a person only. */
function Requirements({
	feature,
	requirements,
	edit,
	ask,
}: {
	readonly feature: Feature;
	readonly requirements: readonly Requirement[];
	readonly edit: Edit | undefined;
	readonly ask: Ask;
}) {
	const { t } = useMessages(messages);
	const action = useAction(edit);
	const [text, setText] = useState("");
	return (
		<>
			{requirements.length === 0 ? <p className={styles.quiet}>{t("noRequirements")}</p> : null}
			<ul className={styles.rows}>
				{requirements.map((each) => (
					<li className={styles.check} key={each.id}>
						<Checkbox.Root
							aria-label={each.text}
							checked={each.confirmed}
							disabled={edit === undefined || action.pending}
							onCheckedChange={(confirmed: boolean) =>
								void action.run(async (ctx) => edit?.confirm({ requirement: each.id, confirmed }, ctx))
							}
						>
							<Checkbox.Indicator />
						</Checkbox.Root>
						<span>{each.text}</span>
						{edit === undefined ? null : (
							<IconButton
								aria-label={t("deleteTitle", each.text)}
								density="compact"
								hierarchy="tertiary"
								onClick={() => ask({ kind: "delete", sort: "requirement", id: each.id, name: each.text })}
							>
								<DeleteIcon />
							</IconButton>
						)}
					</li>
				))}
			</ul>
			{edit === undefined ? null : (
				<form
					className={styles.add}
					onSubmit={(event) => {
						event.preventDefault();
						const trimmed = text.trim();
						if (trimmed === "" || action.pending) return;
						void action.run(async (ctx) => {
							await edit.saveRequirement({ project: feature.project, feature: feature.id, text: trimmed }, ctx);
							setText((now) => (now === text ? "" : now));
						});
					}}
				>
					<Input
						aria-label={t("addRequirement")}
						maxLength={2000}
						onChange={(event) => setText(event.target.value)}
						placeholder={t("requirementPlaceholder")}
						value={text}
					/>
					<Button disabled={text.trim() === ""} hierarchy="secondary" pending={action.pending} type="submit">
						{t("addRequirement")}
					</Button>
				</form>
			)}
			<ErrorLine text={action.error} />
		</>
	);
}

function Issues({ plan, edit, go, ask }: BoardProps) {
	const { t } = useMessages(messages);
	const open = plan.issues.filter(({ status }) => status !== "done");
	const closed = plan.issues.filter(({ status }) => status === "done");
	return (
		<>
			<Bar add={edit === undefined ? undefined : () => ask({ kind: "issue" })} label={t("addIssue")} />
			{plan.issues.length === 0 ? <p className={styles.quiet}>{t("noIssues")}</p> : null}
			<IssueList go={go} issues={open} plan={plan} />
			{closed.length === 0 ? null : (
				<details className={styles.closed}>
					<summary>{t("showClosed", closed.length)}</summary>
					<IssueList go={go} issues={closed} plan={plan} />
				</details>
			)}
		</>
	);
}

function IssueList({
	issues,
	plan,
	go,
}: {
	readonly issues: readonly Issue[];
	readonly plan: ProjectPlan;
	readonly go: Go;
}) {
	const { t } = useMessages(messages);
	if (issues.length === 0) return null;
	const features = new Map(plan.features.map(({ id, name }) => [id, name]));
	return (
		<ul className={styles.issues}>
			{issues.map((issue) => (
				<li key={issue.id}>
					<button className={styles.row} onClick={() => go({ issue: issue.id })} type="button">
						<span className={styles.number}>#{issue.number}</span>
						<span className={styles.rowName}>
							{issue.title}
							<small>
								{t(issue.type)}
								{features.has(issue.feature) ? ` · ${features.get(issue.feature)}` : null}
							</small>
						</span>
						<StateChip state={plan.state(issue)} />
					</button>
				</li>
			))}
		</ul>
	);
}

function Section({ title, children }: { readonly title: string; readonly children: ReactNode }) {
	return (
		<section className={styles.section}>
			<Heading level={2} size={6}>
				{title}
			</Heading>
			{children}
		</section>
	);
}

function Bar({ label, add }: { readonly label: string; readonly add: (() => void) | undefined }) {
	if (add === undefined) return null;
	return (
		<div className={styles.actions}>
			<Button hierarchy="secondary" iconStart={<AddIcon />} onClick={add}>
				{label}
			</Button>
		</div>
	);
}

export function RowActions({
	onEdit,
	onDelete,
	children,
}: {
	readonly onEdit: () => void;
	readonly onDelete: () => void;
	readonly children?: ReactNode;
}) {
	const { t } = useMessages(messages);
	return (
		<span className={styles.rowActions}>
			{children}
			<IconButton aria-label={t("edit")} density="compact" hierarchy="tertiary" onClick={onEdit}>
				<EditIcon />
			</IconButton>
			<IconButton aria-label={t("delete")} density="compact" hierarchy="tertiary" onClick={onDelete}>
				<DeleteIcon />
			</IconButton>
		</span>
	);
}

const DELETE_TEXT = {
	milestone: "deleteMilestone",
	feature: "deleteFeature",
	requirement: "deleteRequirement",
	issue: "deleteIssue",
} as const;

/** The dialog asked for: making, changing or deleting one row. */
export function Dialog({
	asked,
	plan,
	edit,
	onClose,
}: {
	readonly asked: Asked;
	readonly plan: ProjectPlan;
	readonly edit: Edit;
	readonly onClose: () => void;
}) {
	const { t } = useMessages(messages);
	const { project } = plan;
	const none = { value: "", label: t("none") };
	const milestones = [none, ...roadmap(plan.milestones).map(({ id, name }) => ({ value: id, label: name }))];
	if (asked.kind === "delete")
		return (
			<ConfirmSheet
				act={t("delete")}
				danger
				onClose={onClose}
				onConfirm={(ctx) => edit.remove({ sort: asked.sort, id: asked.id }, ctx)}
				text={t(DELETE_TEXT[asked.sort])}
				title={t("deleteTitle", asked.name)}
			/>
		);
	const id = asked.row === undefined ? {} : { id: asked.row.id };
	if (asked.kind === "milestone")
		return (
			<FormSheet
				fields={[
					{ name: "name", label: t("name"), value: asked.row?.name ?? "", required: true },
					{ name: "goal", label: t("goal"), value: asked.row?.goal ?? "", long: true },
					{
						name: "stage",
						label: t("stage"),
						value: asked.row?.stage ?? "next",
						options: STAGES.map((stage) => ({ value: stage, label: t(stage) })),
					},
				]}
				onClose={onClose}
				onSave={({ name = "", goal = "", stage }, ctx) =>
					edit.saveMilestone(
						{ project, ...id, name: name.trim(), goal, stage: STAGES.find((each) => each === stage) ?? "next" },
						ctx,
					)
				}
				title={asked.row === undefined ? t("addMilestone") : t("editMilestone")}
			/>
		);
	if (asked.kind === "feature")
		return (
			<FormSheet
				fields={[
					{ name: "name", label: t("name"), value: asked.row?.name ?? "", required: true },
					{ name: "about", label: t("about"), value: asked.row?.about ?? "", long: true },
					{
						name: "milestone",
						label: t("milestone"),
						value: asked.row?.milestone ?? asked.milestone ?? "",
						options: milestones,
					},
				]}
				onClose={onClose}
				onSave={({ name = "", about = "", milestone = "" }, ctx) =>
					edit.saveFeature({ project, ...id, name: name.trim(), about, milestone }, ctx)
				}
				title={asked.row === undefined ? t("addFeature") : t("editFeature")}
			/>
		);
	return (
		<FormSheet
			fields={[
				{ name: "title", label: t("title"), value: asked.row?.title ?? "", required: true },
				{ name: "body", label: t("details"), value: asked.row?.body ?? "", long: true },
				{
					name: "type",
					label: t("type"),
					value: asked.row?.type ?? "task",
					options: TYPES.map((type) => ({ value: type, label: t(type) })),
				},
				{
					name: "feature",
					label: t("feature"),
					value: asked.row?.feature ?? asked.feature ?? "",
					options: [none, ...plan.features.map(({ id: value, name }) => ({ value, label: name }))],
				},
				{ name: "milestone", label: t("milestone"), value: asked.row?.milestone ?? "", options: milestones },
			]}
			onClose={onClose}
			onSave={({ title = "", body = "", type, feature = "", milestone = "" }, ctx) =>
				edit.saveIssue(
					{
						project,
						...id,
						title: title.trim(),
						body,
						type: TYPES.find((each) => each === type) ?? "task",
						feature,
						milestone,
					},
					ctx,
				)
			}
			title={asked.row === undefined ? t("addIssue") : t("editIssue")}
		/>
	);
}
