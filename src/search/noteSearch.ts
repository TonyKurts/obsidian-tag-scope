import { Note, FilteredNote, TagFilter, Tag, makeTag } from "../types";
import { App, getAllTags, parseFrontMatterAliases } from "obsidian";
import { getObsidianIgnoreFilters } from "../workspace";
import { getDirName, uniqueByKey } from "../utils";
import { prepareSplitFuzzySearch, splitFuzzySearch } from "./fuzzySearch";
import { hasTagOrSubtag, isTagOrSubtagOfAny } from "./tagSearch";
import { getNoteSortingRules } from "./sorting";

export function getAllNotes(
	app: App,
	titleProperty: string,
	excludedTags: Tag[],
	excludedNoteTags: Tag[]
): Note[] {
	const ignoreFilters = getObsidianIgnoreFilters(app);
	return app.vault.getMarkdownFiles()
		.filter(file => 
			!ignoreFilters.some(
				ignoreFilter => file.path.startsWith(ignoreFilter)
			)
		).map(file => {
			// Skip files until their metadata is available
			const cache = app.metadataCache.getFileCache(file);
			if (!cache) return null;

			// Title
			let title = file.basename;
			let usesFrontmatterTitle = false;

			titleProperty = titleProperty.trim();
			if (titleProperty) {
				let propertyValue: unknown = cache?.frontmatter?.[titleProperty];

				if (typeof propertyValue === "string") {
					const trimmedTitle = propertyValue.trim();
					if (trimmedTitle) {
						title = trimmedTitle;
						usesFrontmatterTitle = true;
					}
				}
			}

			// Tags
			const allTags = getAllTags(cache) ?? [];

			const tags: Tag[] = uniqueByKey(
				allTags
					.map(tag => makeTag(tag))
					.filter(tag => tag !== null)
			)
				.filter(tag => !isTagOrSubtagOfAny(tag, excludedTags))
				.sort((tagA, tagB) => tagA.key.localeCompare(tagB.key));

			// Exclude note by tag
			if (tags.some(tag => isTagOrSubtagOfAny(tag, excludedNoteTags))) {
				return null;
			}

			// Aliases
			let aliases = parseFrontMatterAliases(cache?.frontmatter) ?? [];
			aliases = [...new Set(aliases)]
				.filter(alias => alias.trim() && alias !== file.basename)

			return {
				file,
				title,
				usesFrontmatterTitle,
				tags,
				aliases
			};
		}).filter(note => note !== null)
		.sort((a, b) => {
			const rules = getNoteSortingRules(a, b);
			return rules.tagsCount || rules.path || rules.title;
		});
}

function matchesTagFilters(note: Note, filters: TagFilter[]): boolean {
	// Ensure the note satisfies EVERY tag criteria in the filter list
	return filters.every(tag => {
		// Check if the note has the specified tag
		// or any of its nested sub-tags (e.g., "work/projects")
		const hasTag = hasTagOrSubtag(tag, note.tags);
		return tag.exclude ? !hasTag : hasTag;
	});
}

function searchNote(
	note: Note,
	searches: ReturnType<typeof prepareSplitFuzzySearch>
): FilteredNote[] {
	// Keep the full filename visible when a frontmatter title replaces it
	let displayPath = note.usesFrontmatterTitle ?
		note.file.path : getDirName(note.file.path);

	let bestTitle: string | null = note.title;
	let usesAlias = false;

	let bestSearch = splitFuzzySearch(searches, {
		title: bestTitle,
		displayPath,
	});

	// Search aliases only if the title and path do not match
	if (!bestSearch) {
		bestTitle = null;

		for (const alias of note.aliases) {
			const search = splitFuzzySearch(searches, {
				title: alias,
				displayPath
			});

			if (!search) continue;
			// A lower score represents a better match
			if (!bestSearch || search.score < bestSearch.score) {
				bestSearch = search;
				bestTitle = alias;
				usesAlias = true;
			}
		}
	}

	if (!bestSearch || !bestTitle) return [];
	
	// Show the filename in the path when an alias replaces the title
	if (usesAlias && !note.usesFrontmatterTitle) {
		displayPath += `${note.file.basename}.${note.file.extension}`;
	}

	return [{
		...note,
		title: bestTitle,
		usesAlias,
		displayPath,
		matches: {
			title: bestSearch.matches.title ?? [],
			displayPath: bestSearch.matches.displayPath ?? []
		},
		score: bestSearch.score,
	}];
}

export function filterNotes(
	notes: Note[],
	tags: TagFilter[],
	query: string
): FilteredNote[] {
	// Filter by tags
	notes = tags.length
		? notes.filter(note => matchesTagFilters(note, tags))
		: notes;

	query = query.trim();
	if (!query) {
		return notes.map(note => ({
			...note,
			displayPath: note.usesFrontmatterTitle ?
				note.file.path : getDirName(note.file.path),
			usesAlias: false,
			matches: {
				title: [],
				displayPath: []
			},
			score: 0,
		}));
	}

	// Filter by query
	const searches = prepareSplitFuzzySearch(query);
	return notes
		.flatMap(note => searchNote(note, searches))
		.sort((a, b) => {
			const rules = getNoteSortingRules(a, b);
			let score = a.score - b.score;
			// Prefer fewer tags, then relevance, path, and title
			return rules.tagsCount || score  || rules.path || rules.title;
		});
}