import { App, TFile, Notice } from "obsidian";

export interface OpenNoteOptions {
    newTab?: boolean;
    active?: boolean;
}

export async function openNote(
    app: App,
    file: TFile,
    options: OpenNoteOptions,
): Promise<boolean> {
    const {
        newTab = false,
        active = false,
    } = options;

    try {
        // Trying to find the file in the current workspace
        const existingLeaf = app.workspace
            .getLeavesOfType("markdown")
            .find(leaf => leaf.getViewState().state?.file === file.path)
        
        if (existingLeaf) {
            await app.workspace.revealLeaf(existingLeaf);
            app.workspace.setActiveLeaf(existingLeaf);
            return true;
        }

        const leaf = app.workspace.getLeaf(newTab);
        await leaf.openFile(file, { active });
        return true;
    } catch (e) {
        new Notice(`Could not open the note "${file.basename}"`);
        console.error("Failed to open note:", e);
        return false;
    }
}

export function getOpenedNotes(app: App): Set<string> {
    return new Set(
        app.workspace
            .getLeavesOfType("markdown")
            .map(leaf => leaf.getViewState().state?.file)
            .filter((path): path is string => typeof path === "string")
    );
}

export function canRevealFileInNav(app: App): boolean {
    return app.workspace.getLeavesOfType("file-explorer").length > 0;
}

export async function revealFileInNav(app: App, file: TFile) {
    const leaf = app.workspace.getLeavesOfType("file-explorer")[0];
    if (!leaf) return;

    await app.workspace.revealLeaf(leaf);

    const explorer = leaf.view as {
        revealInFolder?: (file: TFile) => void;
    };

    explorer.revealInFolder?.(file);
}

export function getObsidianIgnoreFilters(app: App): string[] {
	const vault = app.vault as App["vault"] & {
		getConfig?: (key: string) => unknown;
	};

	const filters = vault.getConfig?.("userIgnoreFilters");

	return Array.isArray(filters)
		? filters.filter((filter): filter is string => typeof filter === "string")
		: [];
}