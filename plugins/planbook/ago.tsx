// How long ago something happened: "now", "5m", "6h", "3d". Pi Roam's own `TimeAgo` follows the reader's language;
// Planbook's texts are English only.

import { type EpochMs, NO_TIME } from "@earendil-works/pi-roam/v1";
import { useSyncExternalStore } from "react";
import styles from "./planbook.module.css";

const MINUTE = 60_000;

// One clock for every label shown; its timer runs only while there is one.
let now = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const labels = new Set<() => void>();

/** The clock's time. Without a timer it is read anew, but holds still for a second, as React needs while it renders. */
function read(): number {
	if (timer === undefined && Date.now() - now > 1000) now = Date.now();
	return now;
}

function subscribe(label: () => void) {
	labels.add(label);
	if (timer === undefined) {
		read();
		timer = setInterval(() => {
			now = Date.now();
			for (const update of labels) update();
		}, MINUTE);
	}
	return () => {
		labels.delete(label);
		if (labels.size > 0) return;
		clearInterval(timer);
		timer = undefined;
	};
}

export function Ago({ at }: { readonly at: EpochMs }) {
	const time = useSyncExternalStore(subscribe, read);
	return at === NO_TIME ? null : <span className={styles.time}>{agoText(Math.max(time, at) - at)}</span>;
}

/** A span of time as its largest whole unit. */
export function agoText(ms: number): string {
	const minutes = Math.floor(ms / MINUTE);
	if (minutes < 1) return "now";
	if (minutes < 60) return `${minutes}m`;
	const hours = Math.floor(minutes / 60);
	return hours < 24 ? `${hours}h` : `${Math.floor(hours / 24)}d`;
}
