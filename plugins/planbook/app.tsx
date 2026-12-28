// The app: projects at the start, the chosen project's plan in the middle, its sessions at the end, and a session
// opened beside the plan. Closing that pane only hides it: the session runs on.

import { Button, Heading, IconButton, Text } from "@earendil-works/elanor-react";
import { type SessionId, sessionOf, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	AddIcon,
	AddThing,
	type AppProps,
	AutoAwesomeIcon,
	CloseIcon,
	ErrorLine,
	useAction,
	useMessages,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import { SessionFrame } from "@earendil-works/pi-roam/v1/web/coding";
import { firstOffered, useSessionModels } from "@earendil-works/pi-roam/v1/web/providers";
import { useNearestDefaults } from "@earendil-works/pi-roam/v1/web/sessions";
import { useMemo, useState } from "react";
import { Board } from "./board.tsx";
import { IssueScreen } from "./issue-screen.tsx";
import { messages } from "./messages.ts";
import styles from "./planbook.module.css";
import { needsMe } from "./progress.ts";
import { type Shown, TABS } from "./route.ts";
import { Sessions } from "./sessions.tsx";
import { type Edit, type Places, type Plan, planOf, usePlaces, usePlan, usePlanThing } from "./use-plan.ts";

export function PlanbookAppView({ route, focus }: AppProps<Shown>) {
	const { t } = useMessages(messages);
	const { workspace, thing, none } = usePlanThing();
	const hold = usePlan(workspace, thing);
	const places = usePlaces(workspace);
	if (none || hold.kind === "unavailable") return <Text className={styles.notice}>{t("notAvailable")}</Text>;
	if (hold.kind === "failed") return <ErrorLine text={hold.error} />;
	if (hold.kind !== "ready" || places === undefined || workspace === undefined) return null;
	const shown = route.value;
	// The address's project, else the one the reader came from, else the first.
	const wanted = shown.project !== "" ? shown.project : focus?.kind === "workspace" ? focus.workspace : "";
	const project = places.projects.find((each) => each.workspace === wanted) ?? places.projects[0];
	const go = (change: Partial<Shown>) => route.go({ ...shown, project: project?.workspace ?? "", ...change });
	return (
		<Planbook
			edit={hold.held.can.edit}
			go={go}
			pi={workspace}
			places={places}
			plan={hold.held.data}
			project={project?.workspace}
			shown={shown}
		/>
	);
}

export type Go = (change: Partial<Shown>) => void;

function Planbook({
	plan,
	places,
	pi,
	project,
	shown,
	go,
	edit,
}: {
	readonly plan: Plan;
	readonly places: Places;
	readonly pi: WorkspaceId;
	readonly project: WorkspaceId | undefined;
	readonly shown: Shown;
	readonly go: Go;
	readonly edit: Edit | undefined;
}) {
	const { t } = useMessages(messages);
	const here = useMemo(
		() => (project === undefined ? undefined : planOf(plan, places, project)),
		[plan, places, project],
	);
	const issue = here?.issues.find(({ id }) => id === shown.issue);
	const session = places.sessions.get(shown.session);
	const row = places.projects.find((each) => each.workspace === project);
	return (
		<div className={styles.app} data-session={session === undefined ? undefined : ""}>
			<Projects go={go} pi={pi} places={places} plan={plan} project={project} />
			<main className={styles.main}>
				{here === undefined || row === undefined ? (
					<Text className={styles.notice}>{t("noProjects")}</Text>
				) : (
					<>
						<header className={styles.head}>
							<Heading level={1} size={4}>
								{row.name}
							</Heading>
							{edit === undefined ? null : (
								<AssistantButton
									edit={edit}
									key={here.project}
									known={plan.assistants.find((each) => each.project === here.project)?.session}
									onOpen={(opened) => go({ session: opened })}
									places={places}
									project={here.project}
								/>
							)}
						</header>
						<nav aria-label={t("planbook")} className={styles.tabs}>
							{TABS.map((tab) => (
								<button
									aria-current={shown.tab === tab && issue === undefined ? "page" : undefined}
									data-planbook-tab={tab}
									key={tab}
									onClick={() => go({ tab, issue: "" })}
									type="button"
								>
									{t(tab)}
								</button>
							))}
						</nav>
						{issue === undefined ? (
							<Board
								edit={edit}
								go={go}
								key={here.project}
								places={places}
								plan={here}
								runs={plan.runs}
								tab={shown.tab}
							/>
						) : (
							<IssueScreen
								edit={edit}
								go={go}
								issue={issue}
								key={issue.id}
								places={places}
								plan={here}
								runs={plan.runs}
							/>
						)}
					</>
				)}
			</main>
			{session === undefined ? null : (
				<section aria-label={session.name} className={styles.chat}>
					<div className={styles.chatHead}>
						<span className={styles.chatName}>{session.name}</span>
						<small>{t("hideNote")}</small>
						<IconButton
							aria-label={t("hideSession")}
							density="compact"
							hierarchy="tertiary"
							onClick={() => go({ session: "" })}
						>
							<CloseIcon />
						</IconButton>
					</div>
					<div className={styles.chatBody}>
						<SessionFrame key={session.workspace} session={session.workspace as SessionId} />
					</div>
				</section>
			)}
			<Sessions go={go} open={shown.session} places={places} plan={plan} project={project} />
		</div>
	);
}

/** The projects, each with how many of its issues wait for the person. */
function Projects({
	places,
	plan,
	project,
	pi,
	go,
}: {
	readonly places: Places;
	readonly plan: Plan;
	readonly project: WorkspaceId | undefined;
	readonly pi: WorkspaceId;
	readonly go: Go;
}) {
	const { t } = useMessages(messages);
	const [adding, setAdding] = useState(false);
	const counts = useMemo(
		() =>
			new Map(
				places.projects.map(({ workspace }) => {
					const each = planOf(plan, places, workspace);
					return [workspace, each.issues.filter((issue) => needsMe(each.state(issue))).length];
				}),
			),
		[plan, places],
	);
	const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
	return (
		<nav aria-label={t("projects")} className={styles.projects}>
			<div className={styles.sideHead}>
				<Heading level={2} size={6}>
					{t("projects")}
				</Heading>
				<IconButton
					aria-label={t("newProject")}
					density="compact"
					hierarchy="tertiary"
					onClick={() => setAdding(true)}
				>
					<AddIcon />
				</IconButton>
			</div>
			{total === 0 ? null : (
				<strong className={styles.needs} data-planbook-needs={total}>
					{t("needYou", total)}
				</strong>
			)}
			<ul>
				{places.projects.map(({ workspace, name }) => {
					const count = counts.get(workspace) ?? 0;
					return (
						<li key={workspace}>
							<button
								aria-current={workspace === project ? "true" : undefined}
								className={styles.row}
								onClick={() => go({ project: workspace, issue: "", session: "" })}
								type="button"
							>
								<span className={styles.rowName}>{name}</span>
								{count === 0 ? null : (
									<span aria-label={t("needYou", count)} className={styles.count} role="img">
										{count}
									</span>
								)}
							</button>
						</li>
					);
				})}
			</ul>
			{adding ? (
				<AddThing
					onAdded={(added) => {
						setAdding(false);
						if ("workspace" in added) go({ project: String(added.workspace), issue: "", session: "" });
					}}
					onClose={() => setAdding(false)}
					start={{ kind: Project.name }}
					workspace={pi}
				/>
			) : null}
		</nav>
	);
}

const NO_READ = [] as const;

/** Opens the project's assistant: the session the plan is managed with by talking, made at the first press. */
function AssistantButton({
	project,
	known,
	places,
	edit,
	onOpen,
}: {
	readonly project: WorkspaceId;
	readonly known: SessionId | undefined;
	readonly places: Places;
	readonly edit: Edit;
	readonly onOpen: (session: SessionId) => void;
}) {
	const { t } = useMessages(messages);
	const held = useWorkspace(project, NO_READ);
	const make = held.kind === "ready" ? held.held.can.make : undefined;
	const nearest = useNearestDefaults(project);
	const offered = useSessionModels(project, "new");
	const action = useAction(edit);
	return (
		<div className={styles.assistant}>
			<Button
				data-planbook-assistant=""
				hierarchy="secondary"
				iconStart={<AutoAwesomeIcon />}
				onClick={() => {
					if (known !== undefined && places.sessions.has(known)) return onOpen(known);
					void action.run(async (ctx) => {
						if (make === undefined || nearest.kind !== "ready") throw new Error(t("notReady"));
						const model =
							nearest.defaults?.model ?? firstOffered(offered.kind === "ready" ? offered.rows : undefined);
						const made = await make.makeWorkspace(
							{
								kind: SessionWorkspace.name,
								name: t("assistantName"),
								input: model === null ? {} : { model },
							},
							ctx,
						);
						const session = sessionOf(made.workspace);
						await edit.setAssistant({ project, session }, ctx);
						onOpen(session);
					});
				}}
				pending={action.pending}
			>
				{t("assistant")}
			</Button>
			<ErrorLine text={action.error} />
		</div>
	);
}
