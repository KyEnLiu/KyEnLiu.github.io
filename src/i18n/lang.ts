import { writable } from "svelte/store";

/**
 * Runtime (visitor-selectable) UI language.
 *
 * The current language lives in `<html data-lang="...">`. Text rendered for
 * both languages is wrapped in `.lang-zh` / `.lang-en` and toggled by CSS
 * (see Layout.astro), so switching needs no page reload and survives Swup
 * navigations.
 */
export const SITE_LANGS = ["zh", "en"] as const;
export type SiteLang = (typeof SITE_LANGS)[number];

export const LANG_STORAGE_KEY = "lang";
export const LANG_CHANGE_EVENT = "langchange";

export function isSiteLang(value: unknown): value is SiteLang {
	return SITE_LANGS.includes(value as SiteLang);
}

/** Maps a config language code (e.g. "zh_TW", "en") to a switchable language. */
export function toSiteLang(code: string): SiteLang {
	return code.toLowerCase().startsWith("zh") ? "zh" : "en";
}

export function getLang(): SiteLang {
	if (typeof document === "undefined") return "en";
	const current = document.documentElement.dataset.lang;
	return isSiteLang(current) ? current : "en";
}

/** Sets the document title to the localized one, if the page provides it. */
export function applyLocalizedTitle(): void {
	const meta = document.querySelector<HTMLMetaElement>(
		`meta[name="title-${getLang()}"]`,
	);
	if (meta?.content) document.title = meta.content;
}

export function setLang(lang: SiteLang): void {
	document.documentElement.dataset.lang = lang;
	try {
		localStorage.setItem(LANG_STORAGE_KEY, lang);
	} catch {
		// storage unavailable (e.g. private mode): the switch still works for this page
	}
	applyLocalizedTitle();
	document.dispatchEvent(new CustomEvent(LANG_CHANGE_EVENT, { detail: lang }));
}

export function toggleLang(): void {
	setLang(getLang() === "zh" ? "en" : "zh");
}

/** Svelte store mirroring the current language, for client-side components. */
export const langStore = writable<SiteLang>(getLang());

if (typeof document !== "undefined") {
	document.addEventListener(LANG_CHANGE_EVENT, () => langStore.set(getLang()));
}
