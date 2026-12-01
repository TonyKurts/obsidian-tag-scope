import type TagScopePlugin from "./main";
import { App, PluginSettingTab, SettingDefinitionItem } from "obsidian";
import { makeTag, Tag } from "./types";

export const PLUGIN_ID = "tag-scope";

export type TagSuggestionSortOrder = "name" | "counter";

export interface TagScopeSettings {
	tagSuggestionSortOrder: TagSuggestionSortOrder;
	excludedTags: string;
	excludedNoteTags: string;
	noteTitleProperty: string;
}

export const DEFAULT_SETTINGS: TagScopeSettings = {
	tagSuggestionSortOrder: "name",
	excludedTags: "",
	excludedNoteTags: "",
	noteTitleProperty: "",
};

export function parseSettingsTags(value: string): Tag[] {
	const unique = new Map<string, Tag>();

	for (const line of value.split(/\r?\n/)) {
		const tag = makeTag(line);
		if (tag && !unique.has(tag.key)) {
			unique.set(tag.key, tag);
		}
	}

	return [...unique.values()];
}

export class TagScopeSettingsTab extends PluginSettingTab {
    plugin: TagScopePlugin;

    constructor(app: App, plugin: TagScopePlugin) {
        super(app, plugin);
        this.plugin = plugin;
    }
	
	async setControlValue(key: string, value: unknown): Promise<void> {
		await super.setControlValue(key, value);
		if (
			key === "excludedTags" ||
			key === "excludedNoteTags" ||
			key === "noteTitleProperty"
		) {
			this.plugin.restoreSearchModal();
		}
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		return [
			{
				name: "Tag suggestion sort order",
				desc: "How tag suggestions are sorted in the input suggestion popup.",
				control: {
					type: "dropdown",
					key: "tagSuggestionSortOrder",
					options: {
						name: "Name",
						counter: "Counter",
					},
				},
			},
			{
				name: "Note title property",
				desc: "Use this frontmatter property as the note name in search results. Leave empty to use the file name.",
				control: {
					type: "text",
					key: "noteTitleProperty",
					placeholder: "title",
				},
			},
			{
				name: "Exclude tags from search",
				desc: "Enter one tag per line. These tags and their nested tags won't appear in search results, but notes containing them will remain visible.",
				control: {
					type: "textarea",
					key: "excludedTags",
					rows: 5,
					placeholder: "work\nstatus/canceled",
				},
			},
			{
				name: "Exclude notes from search by tag",
				desc: "Enter one tag per line. Notes with these tags or their nested tags will not appear in search results.",
				control: {
					type: "textarea",
					key: "excludedNoteTags",
					rows: 5,
					placeholder: "private\ntype/deleted",
				},
			},
		];
	}
}
