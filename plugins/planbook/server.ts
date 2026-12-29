// The plan on the server: its store, the thing showing it, and what gives an issue to a session.

import {
	type Ctx,
	defineFacet,
	forbidden,
	invalid,
	isChordError,
	type PiRoamPrincipal,
	type SessionId,
	sessionOf,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import type { InputAuthor } from "@earendil-works/pi-roam/v1/harness";
import { callerKey, makeWorkspace, ServerRuntime, Things, thingServer } from "@earendil-works/pi-roam/v1/server";
import { SessionControl, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import { briefOf, sentBackOf } from "./brief.ts";
import { type Issue, PlanKind, ROWS_MAX } from "./contract.ts";
import { messages } from "./messages.ts";
import { planbookPlugin } from "./plugin.ts";
import { PlanStore, serveStore } from "./store.ts";

type Call = Ctx<PiRoamPrincipal>;

export default defineFacet((host) => {
	serveStore(host);
	/** The issues being started right now: a second start meanwhile would make a second session. */
	const starting = new Set<string>();

	thingServer(host, PlanKind, {
		implement: ({ self }) => {
			const store = self.get(PlanStore, {});
			const runtime = self.registry(ServerRuntime);
			const FIRST = { first: ROWS_MAX } as const;

			/** Runs `fn` as the server, which alone may write to a session for someone else. */
			const asServer = <T>(fn: (root: Call) => Promise<T>, ctx: Call): Promise<T> =>
				runtime.value.host.root(fn, ctx);

			/** The issue, refused when it is gone or, given a `project`, in another one. */
			async function issueOf(id: string, ctx: Call, project?: WorkspaceId): Promise<Issue> {
				const issue = await store.issue({ id }, ctx);
				if (issue === null || (project !== undefined && issue.project !== project))
					throw invalid("args", "planbook: no such issue", { message: messages.message("gone") });
				return issue;
			}

			/** A session doing an issue reports on it and may note new issues; the plan above it isn't its to change. */
			async function notWorking(ctx: Call): Promise<void> {
				if (ctx.principal?.kind !== "worker") return;
				const mine = await store.ofSession({ session: ctx.principal.session }, ctx);
				if (mine.some(({ status }) => status !== "done"))
					throw forbidden(
						"planbook: this session works on an issue, so it can't change milestones, features or requirements, " +
							"or start issues; add an issue instead, or ask the person",
						{ message: messages.message("workingSession") },
					);
			}

			/** The caller may open `place` (a session, a project); the server's own reach is wider than theirs. */
			async function mayUse(place: WorkspaceId, ctx: Call): Promise<void> {
				const caller = ctx.principal;
				if (caller === undefined || caller.kind === "server") return;
				const things = await ctx.get(Things, {});
				const answer = await things.answerOf({ workspace: place, thing: place, callerKey: callerKey(caller) }, ctx);
				if (answer === null || answer === undefined)
					throw forbidden(`planbook: no access to ${place}`, { message: messages.message("noSession") });
			}

			function authorOf(ctx: Call): InputAuthor {
				const caller = ctx.principal;
				return caller?.kind === "person"
					? { kind: "person", person: caller.person, name: caller.name }
					: { kind: "plugin", plugin: planbookPlugin.name, name: "Planbook" };
			}

			async function tell(session: SessionId, text: string, requestId: string, ctx: Call): Promise<void> {
				const author = authorOf(ctx);
				await asServer(
					async (root) =>
						(await root.get(SessionControl, { session })).send(
							{ text, author, requestId, whenBusy: "followUp" },
							root,
						),
					ctx,
				);
			}

			async function stop(session: SessionId, ctx: Call): Promise<void> {
				await mayUse(session, ctx);
				await asServer(async (root) => (await root.get(SessionControl, { session })).stop({}, root), ctx);
			}

			/** Stops session `id` (`""`: none), whose issue was just closed or deleted, unless it has another in progress. */
			async function stopLeft(id: string, ctx: Call): Promise<void> {
				if (id === "") return;
				const session = id as SessionId;
				if ((await store.ofSession({ session }, ctx)).some(({ status }) => status === "doing")) return;
				try {
					await stop(session, ctx);
				} catch (error) {
					// Gone, archived or not the caller's to open: the issue is closed all the same.
					if (!isChordError(error) || error.code !== "forbidden") throw error;
				}
			}

			async function activityOf(sessions: readonly string[], ctx: Call) {
				if (sessions.length === 0) return new Map<string, "none" | "working" | "needs-you" | "failed">();
				const things = await ctx.get(Things, {});
				const facts = await things.factsOf({ rows: [...sessions] as WorkspaceId[] }, ctx);
				return new Map(facts.map(({ row, attention }) => [row as string, attention]));
			}

			return {
				milestones: () => self.derive([self.liveQuery(store.milestones.all, {}, FIRST)], ([page]) => page.rows),
				features: () => self.derive([self.liveQuery(store.features.all, {}, FIRST)], ([page]) => page.rows),
				requirements: () => self.derive([self.liveQuery(store.requirements.all, {}, FIRST)], ([page]) => page.rows),
				issues: () => self.derive([self.liveQuery(store.issues.all, {}, FIRST)], ([page]) => page.rows),
				runs: () => self.derive([self.liveQuery(store.runs.all, {}, FIRST)], ([page]) => page.rows),
				assistants: () => self.derive([self.liveQuery(store.assistants.all, {}, FIRST)], ([page]) => page.rows),

				snapshot: async ({ project }, ctx) => {
					const plan = await store.read({ project }, ctx);
					const sessions = [...new Set(plan.issues.flatMap(({ session }) => (session === "" ? [] : [session])))];
					const activity = await activityOf(sessions, ctx);
					return {
						...plan,
						issues: plan.issues.map(({ body: _body, report: _report, ...issue }) => ({
							...issue,
							activity: activity.get(issue.session) ?? "none",
						})),
					};
				},
				readIssue: async ({ project, issue: id }, ctx) => {
					const issue = await issueOf(id, ctx, project);
					const activity = await activityOf(issue.session === "" ? [] : [issue.session], ctx);
					return { ...issue, activity: activity.get(issue.session) ?? "none" };
				},
				saveMilestone: async (args, ctx) => {
					await notWorking(ctx);
					return store.saveMilestone(args, ctx);
				},
				saveFeature: async (args, ctx) => {
					await notWorking(ctx);
					return store.saveFeature(args, ctx);
				},
				saveRequirement: async (args, ctx) => {
					await notWorking(ctx);
					return store.saveRequirement(args, ctx);
				},
				saveIssue: async (args, ctx) => {
					if (args.id !== undefined && ctx.principal?.kind === "worker") {
						const mine = await store.ofSession({ session: ctx.principal.session }, ctx);
						if (mine.some(({ status }) => status !== "done") && !mine.some(({ id }) => id === args.id))
							throw forbidden(
								"planbook: this session works on an issue, so it can't change another one; add a new issue instead, " +
									"or ask the person",
								{ message: messages.message("otherIssue") },
							);
					}
					return store.saveIssue(args, ctx);
				},

				startIssue: async ({ project, issue: id, session: chosen, model }, ctx) => {
					await notWorking(ctx);
					if (starting.has(id))
						throw invalid("args", "planbook: a session is working on this issue already", {
							message: messages.message("alreadyRunning"),
						});
					// Taken before the issue is read, so a start never goes by what it was before another one.
					starting.add(id);
					try {
						const issue = await issueOf(id, ctx);
						if (issue.project !== project || issue.status === "done")
							throw invalid("args", "planbook: the issue is closed or not in this project", {
								message: messages.message("closed"),
							});
						const busy = (await activityOf(issue.session === "" ? [] : [issue.session], ctx)).get(issue.session);
						if (busy === "working")
							throw invalid("args", "planbook: a session is working on this issue already", {
								message: messages.message("alreadyRunning"),
							});
						const caller = ctx.principal;
						// An agent's project is its own session's (`worker.ts`); a person names any.
						if (caller?.kind === "person") await mayUse(project, ctx);
						if (chosen !== undefined) {
							await mayUse(chosen, ctx);
							// With an issue it could no longer change the plan (`notWorking`).
							if (chosen === (await store.assistantOf({ project }, ctx)))
								throw invalid(
									"args",
									"planbook: this session is the project's assistant, which plans and takes no issues; " +
										"name another session, or leave `session` out for a new one",
									{ message: messages.message("assistantPlans") },
								);
						}
						const plan = await store.read({ project }, ctx);
						const session =
							chosen ??
							sessionOf(
								(
									await makeWorkspace(
										await ctx.get(Things, {}),
										SessionWorkspace,
										{
											workspace: project,
											name: `#${issue.number} ${issue.title}`.slice(0, 200),
											input: model === undefined || model === null ? {} : { model },
											by:
												caller?.kind === "person"
													? { kind: "person", person: caller.person }
													: caller?.kind === "worker"
														? { kind: "agent", session: caller.session }
														: { kind: "plugin", plugin: planbookPlugin.name },
										},
										ctx,
									)
								).workspace,
							);
						await store.assign({ id, session }, ctx);
						const feature = plan.features.find((each) => each.id === issue.feature);
						const requirements = plan.requirements.filter(
							(each) => feature !== undefined && each.feature === feature.id,
						);
						await tell(session, briefOf(issue, feature, requirements), crypto.randomUUID(), ctx);
						// Closed or deleted before the brief arrived: there was no run to stop yet.
						const now = await store.issue({ id }, ctx);
						if (now === null || now.status === "done") await stopLeft(session, ctx);
						return { session };
					} finally {
						starting.delete(id);
					}
				},
				submitIssue: async ({ issue: id, report }, ctx) => {
					const issue = await issueOf(id, ctx);
					if (ctx.principal?.kind !== "worker" || issue.session !== ctx.principal.session)
						throw forbidden("planbook: only the session working on an issue hands it in", {
							message: messages.message("notYours"),
						});
					if (issue.status === "done")
						throw invalid("args", "planbook: the issue is closed", { message: messages.message("closed") });
					return store.setStatus({ id, status: "review", report }, ctx);
				},
				sendBack: async ({ issue: id, note }, ctx) => {
					const issue = await issueOf(id, ctx);
					if (issue.session === "")
						throw invalid("args", "planbook: the issue has no session", {
							message: messages.message("noSession"),
						});
					await mayUse(issue.session as SessionId, ctx);
					await tell(issue.session as SessionId, sentBackOf(issue, note), crypto.randomUUID(), ctx);
					return store.setStatus({ id, status: "doing", report: issue.report }, ctx);
				},
				setStatus: async ({ issue: id, status }, ctx) => {
					const issue = await issueOf(id, ctx);
					await store.setStatus({ id, status, report: issue.report }, ctx);
					// Closed first: a hand-in while the run stops is refused.
					if (status === "done" && issue.status === "doing") await stopLeft(issue.session, ctx);
					return null;
				},
				confirm: ({ requirement: id, confirmed }, ctx) => store.confirm({ id, confirmed }, ctx),
				completeMilestone: ({ milestone: id, done }, ctx) => store.completeMilestone({ id, done }, ctx),
				remove: async (args, ctx) => {
					const issue = args.sort === "issue" ? await store.issue({ id: args.id }, ctx) : null;
					await store.remove(args, ctx);
					if (issue?.status === "doing") await stopLeft(issue.session, ctx);
					return null;
				},
				stopSession: async ({ issue: id }, ctx) => {
					const { session } = await issueOf(id, ctx);
					if (session !== "") await stop(session as SessionId, ctx);
					return null;
				},
				setAssistant: async (args, ctx) => {
					await mayUse(args.session, ctx);
					return store.setAssistant(args, ctx);
				},
			};
		},
	});
});
