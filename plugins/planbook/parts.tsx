// The app's small pieces: a state's chip, a progress line, a form in a sheet, a choice.

import { Button, Chip, Input, Modal, TextArea } from "@earendil-works/elanor-react";
import type { Context } from "@earendil-works/pi-roam/v1";
import { ErrorLine, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useId, useState } from "react";
import { messages } from "./messages.ts";
import styles from "./planbook.module.css";
import type { IssueState, Progress } from "./progress.ts";

const STATE_TEXT = {
	todo: "stateTodo",
	manual: "stateManual",
	running: "stateRunning",
	waiting: "stateWaiting",
	failed: "stateFailed",
	lost: "stateLost",
	review: "stateReview",
	done: "stateDone",
} as const;
const STATE_LOOK = {
	todo: "neutral",
	manual: "neutral",
	running: "neutral",
	waiting: "warning",
	failed: "negative",
	lost: "negative",
	review: "warning",
	done: "positive",
} as const;

export function StateChip({ state }: { readonly state: IssueState }) {
	const { t } = useMessages(messages);
	return (
		<Chip.Root data-planbook-state={state} semantic={STATE_LOOK[state]} variant="soft">
			<Chip.Label>
				{state === "running" ? <span aria-hidden="true" className={styles.pulse} /> : null}
				{t(STATE_TEXT[state])}
			</Chip.Label>
		</Chip.Root>
	);
}

/** How much of something is done, in words and as a bar; what needs the person comes first. */
export function ProgressLine({ progress, needs = 0 }: { readonly progress: Progress; readonly needs?: number }) {
	const { t } = useMessages(messages);
	const total = progress.issues + progress.requirements;
	const share = total === 0 ? 0 : (progress.closed + progress.confirmed) / total;
	return (
		<div className={styles.progress}>
			<div aria-hidden="true" className={styles.bar}>
				<span data-done={progress.done ? "" : undefined} style={{ inlineSize: `${share * 100}%` }} />
			</div>
			<span>{t("issuesDone", progress.closed, progress.issues)}</span>
			{progress.requirements === 0 ? null : (
				<span>{t("requirementsDone", progress.confirmed, progress.requirements)}</span>
			)}
			{needs === 0 ? null : <strong className={styles.needs}>{t("problems", needs)}</strong>}
		</div>
	);
}

/** One of a form's fields: a line, a longer text, or a choice. */
export type FieldOf = {
	readonly name: string;
	readonly label: string;
	readonly value: string;
	readonly long?: boolean;
	readonly required?: boolean;
	readonly options?: readonly { readonly value: string; readonly label: string }[];
};

/** A form in a dialog: Save sends every field, and closes once it is stored; a refusal stays with what was typed. */
export function FormSheet({
	title,
	fields,
	act,
	onSave,
	onClose,
	children,
	ready = true,
	danger = false,
}: {
	readonly title: string;
	readonly fields: readonly FieldOf[];
	readonly act?: string;
	readonly onSave: (values: Readonly<Record<string, string>>, ctx: Context) => Promise<unknown>;
	readonly onClose: () => void;
	readonly children?: ReactNode;
	readonly ready?: boolean;
	readonly danger?: boolean;
}) {
	const { t } = useMessages(messages);
	const form = useId();
	const action = useAction();
	const [values, setValues] = useState<Readonly<Record<string, string>>>(() =>
		Object.fromEntries(fields.map(({ name, value }) => [name, value])),
	);
	const set = (name: string, value: string) => setValues((now) => ({ ...now, [name]: value }));
	const filled = ready && fields.every(({ name, required }) => required !== true || values[name]?.trim() !== "");
	return (
		<Modal.Root onOpenChange={(open: boolean) => (open ? undefined : onClose())} open>
			<Modal.Portal>
				<Modal.Backdrop />
				<Modal.Viewport>
					<Modal.Popup>
						<Modal.Title>{title}</Modal.Title>
						<Modal.Body>
							<form
								className={styles.form}
								id={form}
								onSubmit={(event) => {
									event.preventDefault();
									if (!filled || action.pending) return;
									void action.run(async (ctx) => {
										await onSave(values, ctx);
										onClose();
									});
								}}
							>
								{fields.map(({ name, label, long, options }) => {
									const id = `${form}-${name}`;
									const value = values[name] ?? "";
									return (
										<div className={styles.field} key={name}>
											<label htmlFor={id}>{label}</label>
											{options !== undefined ? (
												<Choice
													id={id}
													onChange={(next) => set(name, next)}
													options={options}
													value={value}
												/>
											) : long === true ? (
												<TextArea
													id={id}
													maxLength={20_000}
													onChange={(event) => set(name, event.target.value)}
													rows={5}
													value={value}
												/>
											) : (
												<Input
													id={id}
													maxLength={200}
													onChange={(event) => set(name, event.target.value)}
													value={value}
												/>
											)}
										</div>
									);
								})}
								{children}
							</form>
							<ErrorLine text={action.error} />
						</Modal.Body>
						<Modal.Actions>
							<Button hierarchy="tertiary" onClick={onClose}>
								{t("cancel")}
							</Button>
							<Button
								disabled={!filled}
								form={form}
								hierarchy="primary"
								pending={action.pending}
								type="submit"
								{...(danger ? { semantic: "negative" as const } : {})}
							>
								{act ?? t("save")}
							</Button>
						</Modal.Actions>
					</Modal.Popup>
				</Modal.Viewport>
			</Modal.Portal>
		</Modal.Root>
	);
}

/** A question before an act. Pi Roam's own `ConfirmSheet` puts Cancel in the reader's language; this one is English. */
export function ConfirmSheet({
	text,
	children,
	onConfirm,
	...sheet
}: {
	readonly title: string;
	readonly text: string;
	readonly act: string;
	readonly danger?: boolean;
	readonly onConfirm: (ctx: Context) => Promise<unknown>;
	readonly onClose: () => void;
	readonly children?: ReactNode;
}) {
	return (
		<FormSheet {...sheet} fields={[]} onSave={(_values, ctx) => onConfirm(ctx)}>
			<p className={styles.notice}>{text}</p>
			{children}
		</FormSheet>
	);
}

export function Choice({
	id,
	label,
	value,
	options,
	onChange,
}: {
	readonly id?: string;
	readonly label?: string;
	readonly value: string;
	readonly options: readonly { readonly value: string; readonly label: string }[];
	readonly onChange: (value: string) => void;
}) {
	return (
		<select
			aria-label={label}
			className={styles.select}
			id={id}
			onChange={(event) => onChange(event.target.value)}
			value={value}
		>
			{options.map((each) => (
				<option key={each.value} value={each.value}>
					{each.label}
				</option>
			))}
		</select>
	);
}
