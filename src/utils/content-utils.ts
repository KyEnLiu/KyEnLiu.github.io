import { type CollectionEntry, getCollection } from "astro:content";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { getCategoryUrl } from "@utils/url-utils.ts";

type PostEntry = CollectionEntry<"posts">;

// A post can have an English version next to it: `index.md` -> `index.en.md`,
// `my-post.md` -> `my-post.en.md`. It is shown on the original post's page
// when the visitor switches to English, and never listed as a post of its own.
const ENGLISH_VERSION_FILE = /\.en\.(md|mdx)$/i;

function getSourcePath(entry: PostEntry): string {
	return (entry as { filePath?: string }).filePath ?? entry.id;
}

function isEnglishVersion(entry: PostEntry): boolean {
	return ENGLISH_VERSION_FILE.test(getSourcePath(entry));
}

async function getPublishedEntries(): Promise<PostEntry[]> {
	return await getCollection("posts", ({ data }) => {
		return import.meta.env.PROD ? data.draft !== true : true;
	});
}

// Posts in their original language (English versions excluded)
async function getPublishedPosts(): Promise<PostEntry[]> {
	return (await getPublishedEntries()).filter((e) => !isEnglishVersion(e));
}

/** English versions of the posts, keyed by the slug of the original post. */
export async function getEnglishVersions(): Promise<Map<string, PostEntry>> {
	const entries = await getPublishedEntries();
	const slugBySourcePath = new Map<string, string>();
	for (const entry of entries) {
		if (!isEnglishVersion(entry)) {
			slugBySourcePath.set(getSourcePath(entry), entry.slug);
		}
	}

	const englishVersions = new Map<string, PostEntry>();
	for (const entry of entries) {
		if (!isEnglishVersion(entry)) continue;
		const basePath = getSourcePath(entry).replace(ENGLISH_VERSION_FILE, "");
		const originalSlug =
			slugBySourcePath.get(`${basePath}.md`) ??
			slugBySourcePath.get(`${basePath}.mdx`);
		if (originalSlug) {
			englishVersions.set(originalSlug, entry);
		} else {
			console.warn(
				`[i18n] ${getSourcePath(entry)} has no original post next to it and is ignored.`,
			);
		}
	}
	return englishVersions;
}

// // Retrieve posts and sort them by publication date
async function getRawSortedPosts() {
	const allBlogPosts = await getPublishedPosts();

	const sorted = allBlogPosts.sort((a, b) => {
		const dateA = new Date(a.data.published);
		const dateB = new Date(b.data.published);
		return dateA > dateB ? -1 : 1;
	});
	return sorted;
}

export async function getSortedPosts() {
	const sorted = await getRawSortedPosts();

	for (let i = 1; i < sorted.length; i++) {
		sorted[i].data.nextSlug = sorted[i - 1].slug;
		sorted[i].data.nextTitle = sorted[i - 1].data.title;
	}
	for (let i = 0; i < sorted.length - 1; i++) {
		sorted[i].data.prevSlug = sorted[i + 1].slug;
		sorted[i].data.prevTitle = sorted[i + 1].data.title;
	}

	return sorted;
}
export type PostForList = {
	slug: string;
	data: CollectionEntry<"posts">["data"];
	titleEn?: string;
};
export async function getSortedPostsList(): Promise<PostForList[]> {
	const sortedFullPosts = await getRawSortedPosts();
	const englishVersions = await getEnglishVersions();

	// delete post.body
	const sortedPostsList = sortedFullPosts.map((post) => ({
		slug: post.slug,
		data: post.data,
		titleEn: englishVersions.get(post.slug)?.data.title,
	}));

	return sortedPostsList;
}
export type Tag = {
	name: string;
	count: number;
};

export async function getTagList(): Promise<Tag[]> {
	const allBlogPosts = await getPublishedPosts();

	const countMap: { [key: string]: number } = {};
	allBlogPosts.forEach((post: { data: { tags: string[] } }) => {
		post.data.tags.forEach((tag: string) => {
			if (!countMap[tag]) countMap[tag] = 0;
			countMap[tag]++;
		});
	});

	// sort tags
	const keys: string[] = Object.keys(countMap).sort((a, b) => {
		return a.toLowerCase().localeCompare(b.toLowerCase());
	});

	return keys.map((key) => ({ name: key, count: countMap[key] }));
}

export type Category = {
	name: string;
	count: number;
	url: string;
};

export async function getCategoryList(): Promise<Category[]> {
	const allBlogPosts = await getPublishedPosts();
	const count: { [key: string]: number } = {};
	allBlogPosts.forEach((post: { data: { category: string | null } }) => {
		if (!post.data.category) {
			const ucKey = i18n(I18nKey.uncategorized);
			count[ucKey] = count[ucKey] ? count[ucKey] + 1 : 1;
			return;
		}

		const categoryName =
			typeof post.data.category === "string"
				? post.data.category.trim()
				: String(post.data.category).trim();

		count[categoryName] = count[categoryName] ? count[categoryName] + 1 : 1;
	});

	const lst = Object.keys(count).sort((a, b) => {
		return a.toLowerCase().localeCompare(b.toLowerCase());
	});

	const ret: Category[] = [];
	for (const c of lst) {
		ret.push({
			name: c,
			count: count[c],
			url: getCategoryUrl(c),
		});
	}
	return ret;
}
