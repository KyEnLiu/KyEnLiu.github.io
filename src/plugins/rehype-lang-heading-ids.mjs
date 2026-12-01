import { visit } from "unist-util-visit";

const HEADINGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6"]);
const ENGLISH_VERSION_FILE = /\.en\.(md|mdx)$/i;

/**
 * A post and its English version (`*.en.md`) are rendered on the same page,
 * so their heading ids must not collide: prefix the English ones with `en-`.
 * Must run after rehype-slug and before rehype-autolink-headings.
 */
export function rehypeLangHeadingIds() {
	return (tree, file) => {
		const path = String(file?.path || file?.history?.[0] || "");
		if (!ENGLISH_VERSION_FILE.test(path)) return;

		visit(tree, "element", (node) => {
			const id = node.properties?.id;
			if (HEADINGS.has(node.tagName) && typeof id === "string" && id) {
				node.properties.id = `en-${id}`;
			}
		});
	};
}
