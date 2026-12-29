// How long ago something happened: "now", "5m", "6h", "3d". Pi Roam's own `TimeAgo` follows the reader's language;
// Planbook's texts are English only.

import { type EpochMs, NO_TIME } from "@earendil-works/pi-roam/v1";
import { useEffect, useState } from "react";
import styles from "./planbook.module.css";

const MINUTE = 60_000;

export function Ago({ at }: { readonly at: EpochMs }) {
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		const timer = setInterval(() => setNow(Date.now()), MINUTE);
		return () => clearInterval(timer);
	}, []);
	return at === NO_TIME ? null : <span className={styles.time}>{agoText(Math.max(now, at) - at)}</span>;
}

/** A span of time as its largest whole unit. */
export function agoText(ms: number): string {
	const minutes = Math.floor(ms / MINUTE);
	if (minutes < 1) return "now";
	if (minutes < 60) return `${minutes}m`;
	const hours = Math.floor(minutes / 60);
	return hours < 24 ? `${hours}h` : `${Math.floor(hours / 24)}d`;
}
