import type { FilteredNote, Note, Tag, TagFilter } from "../types";
import { Menu, setIcon } from "obsidian";
import { highlightMatches, className } from "../utils";
import type { OpenNoteOptions } from "../workspace";
import { isTagIncluded } from "../search/tagSearch";
import { TagPillComponent } from "./TagPillComponent";

interface SearchResultsActions {
    onRowMouseEnter(index: number): void;
    onRowMouseMove(index: number): void;
    onNoteSelect(note: Note, options: OpenNoteOptions): void;
    canOpenNotes(): boolean;
    onTagSelect(tag: Tag, alternate: boolean): void;
    canRevealFileInNav(): boolean;
    onRevealFileInNav(note: Note): void;
}

export class SearchResultsView {
    private readonly batchSize = 20;
    private readonly scrollThreshold = 250;

    // Map full result indices to their rendered rows
    private readonly rowEls = new Map<number, HTMLElement>();
    private notes: FilteredNote[] = [];
    private selectedTags: TagFilter[] = [];
    private opened: Set<string> = new Set();

    // Rendered range in notes: start is inclusive, end is exclusive
    private start = 0;
    private end = 0;
    private selectedIndex = -1;
    private scrollFrame: number | null = null;
    private canRevealFileInNav: boolean = false;

    constructor(
        private readonly container: HTMLElement,
        private readonly actions: SearchResultsActions,
    ) {
        this.container.addEventListener("scroll", () => this.scheduleScrollCheck());
    }

    private scheduleScrollCheck() {
        // Coalesce scroll events into one check per animation frame
        if (this.scrollFrame !== null) return;

        this.scrollFrame = window.requestAnimationFrame(() => {
            this.scrollFrame = null;
            if (!this.container.isConnected) return;

            const { scrollTop, scrollHeight, clientHeight } = this.container;
            if (clientHeight === 0) return;

            if (
                scrollTop <= this.scrollThreshold &&
                this.start > 0
            ) {
                this.prependBatch();
            } else if (
                scrollHeight - scrollTop - clientHeight <= this.scrollThreshold &&
                this.end < this.notes.length
            ) {
                this.appendBatch();
            } else return;

            // Continue loading if the viewport is still near a rendered edge
            this.scheduleScrollCheck();
        });
    }

    private cancelScrollCheck() {
        if (this.scrollFrame === null) return;
        window.cancelAnimationFrame(this.scrollFrame);
        this.scrollFrame = null;
    }

    private appendBatch() {
        const end = Math.min(this.end + this.batchSize, this.notes.length);
        for (let index = this.end; index < end; index++) {
            this.createRow(index);
        }

        this.end = end;
    }

    private prependBatch() {
        const firstRow = this.rowEls.get(this.start);
        const previousTop = firstRow?.getBoundingClientRect().top;
        const start = Math.max(0, this.start - this.batchSize);

        // Insert in reverse order so prepended rows keep their original order
        for (let index = this.start - 1; index >= start; index--) {
            this.createRow(index, true);
        }

        this.start = start;

        // Keep the existing first row in place after inserting rows above it
        if (firstRow && previousTop !== undefined) {
            this.container.scrollTop += firstRow.getBoundingClientRect().top - previousTop;
        }
    }

    private clearDOM() {
        this.cancelScrollCheck();
        this.container.empty();
        this.rowEls.clear();
    }

    private resetRange(index: number) {
        this.clearDOM();
        // Jump directly to the batch containing the selected result
        this.start = Math.floor(index / this.batchSize) * this.batchSize;
        this.end = this.start;
        this.appendBatch();
    }

    clear() {
        this.clearDOM();
        this.notes = [];
        this.selectedTags = [];
        this.start = 0;
        this.end = 0;
        this.selectedIndex = -1;
    }

    private handleNoteClick(note: Note, event: MouseEvent) {
        // Ignore auxiliary clicks other than the middle mouse button
        if (event.type === "auxclick" && event.button !== 1) return;

        if (this.canRevealFileInNav && event.altKey) {
            this.actions.onRevealFileInNav(note);
            return;
        }

        const newTab = event.ctrlKey || event.metaKey || event.button === 1;
        const background = newTab && event.shiftKey;

        this.actions.onNoteSelect(note, {
            newTab,
            active: !background,
        });
    }

    selectRow(index: number, scroll = true) {
        if (index < 0 || index >= this.notes.length) return;

        this.rowEls.get(this.selectedIndex)?.classList.remove("is-selected");
        this.selectedIndex = index;
        
        // Render adjacent rows or jump to a distant batch before selecting
        if (index < this.start || index >= this.end) {
            if (index === this.start - 1) this.prependBatch();
            else if (index === this.end) this.appendBatch();
            else this.resetRange(index);
        }

        const rowEl = this.rowEls.get(index);
        rowEl?.classList.add("is-selected");
        
        if (scroll) rowEl?.scrollIntoView({ block: "nearest" });
        this.scheduleScrollCheck();
    }

    render(
        notes: FilteredNote[],
        selectedTags: TagFilter[],
        opened: Set<string>
    ) {
        this.clear();

        // Keep to render later batches
        this.notes = notes;
        this.selectedTags = [...selectedTags];
        this.opened = opened;

        this.canRevealFileInNav = this.actions.canRevealFileInNav();
        this.container.scrollTop = 0;

        if (notes.length === 0) {
            this.container.createDiv({
                cls: "suggestion-empty",
                text: "No notes found.",
            });
            return;
        }

        this.appendBatch();
        this.scheduleScrollCheck();
    }

    private createRow(index: number, prepend = false) {
        const note = this.notes[index];
        if (!note) return;

        const rowEl = createDiv({
            cls: [className("result"), "suggestion-item", "mod-complex"],
        });

        // Opened or Closed in workspace?
        if (this.opened.has(note.file.path)) {
            rowEl.classList.add("is-open");
        }

        if (prepend) this.container.prepend(rowEl);
        else this.container.appendChild(rowEl);

        // Keep the full result index when rows are prepended or ranges change
        this.rowEls.set(index, rowEl);
        this.registerRowEvents(rowEl, note, index);
        this.renderNoteDetails(rowEl, note);
        this.renderNoteTags(rowEl, note);
    }

    private registerRowEvents(rowEl: HTMLElement, note: FilteredNote, index: number) {
        // On mouse move
        rowEl.addEventListener("mousemove", () => {
            this.actions.onRowMouseMove(index);
        });

        // On mouse enter
        rowEl.addEventListener("mouseenter", () => {
            this.actions.onRowMouseEnter(index);
        });

        // On mouse click & middle click
        rowEl.addEventListener("click", event =>
            this.handleNoteClick(note, event)
        );
        rowEl.addEventListener("auxclick", event =>
            this.handleNoteClick(note, event)
        );

        rowEl.addEventListener("contextmenu", event => {
            event.preventDefault();
            this.showNoteMenu(note, event);
        });
    }

    private showNoteMenu(note: Note, event: MouseEvent) {
        const menu = new Menu();

        if (this.actions.canOpenNotes()) {
            // Open in new tab
            menu.addItem(item => {
                item.setTitle("Open in new tab")
                    .setIcon("square-plus")
                    .onClick(() => this.actions.onNoteSelect(note, {
                        newTab: true,
                        active: true,
                    }));
            });

            // Open in new tab (background, no close & focus)
            menu.addItem(item => {
                item.setTitle("Open in background")
                    .setIcon("copy-plus")
                    .onClick(() => this.actions.onNoteSelect(note, {
                        newTab: true,
                    }));
            });
        }

        // Reveal file in navigation
        if (this.canRevealFileInNav) {
            menu.addItem(item => {
                item.setTitle("Reveal in navigation")
                    .setIcon("folder-tree")
                    .onClick(() => {
                        this.actions.onRevealFileInNav(note);
                    });
            })
        }

        menu.showAtMouseEvent(event);
    }

    private renderNoteDetails(rowEl: HTMLElement, note: FilteredNote) {
        const wrapperEl = rowEl.createDiv(className("result-wrapper"));
        const contentEl = wrapperEl.createDiv("suggestion-content");

        // Note name
        const titleEl = contentEl.createDiv(className("result-title"));
        highlightMatches(titleEl, note.title, note.matches.title);

        // Note path
        const pathEl = contentEl.createDiv(className("result-path"));
        highlightMatches(pathEl, note.displayPath, note.matches.displayPath);

        // Mark results displayed under an alias
        if (note.usesAlias) {
            const suggestionAuxEl = wrapperEl.createDiv("suggestion-aux");
            const aliasFlairEl = suggestionAuxEl.createSpan({
                cls: "suggestion-flair",
                attr: { "aria-label": "Alias" },
            });

            setIcon(aliasFlairEl, "forward");
        }
    }

    private renderNoteTags(rowEl: HTMLElement, note: FilteredNote) {
        const selectedTags = this.selectedTags;
        // Hide tags already covered by the current selection
        const tagsEl = rowEl.createDiv(className("result-tags"));
        note.tags
            .filter(noteTag => !isTagIncluded(noteTag, selectedTags))
            .forEach(noteTag => {
                const tagPillComponent = new TagPillComponent(noteTag, "plus", className("tag"));

                // On click (include/exclude)
                tagPillComponent.el.addEventListener("click", event => {
                    event.stopPropagation();
                    this.actions.onTagSelect(noteTag, event.ctrlKey || event.metaKey);
                });

                // Context menu on right click
                tagPillComponent.el.addEventListener("contextmenu", event => {
                    event.preventDefault();
                    event.stopPropagation();

                    new Menu()
                        .addItem(item => {
                            item.setTitle("Exclude")
                                .setIcon("squares-exclude")
                                .onClick(() => {
                                    this.actions.onTagSelect(noteTag, true);
                                });
                        })
                        .showAtMouseEvent(event);
                });

                // Highlight selected parent tags within a nested tag
                selectedTags.forEach(tag => {
                    tagPillComponent.highlightName(tag.key);
                });

                tagsEl.appendChild(tagPillComponent.el);
            });
    }

    updateOpened(opened: Set<string>) {
        this.opened = opened;
        this.rowEls.forEach((rowEl, index) => {
            const note = this.notes[index];
            if (!note) return;
            rowEl.classList.toggle(
                "is-open",
                opened.has(note.file.path)
            );
        });
    }

    blinkRow(path: string) {
        for (const [index, rowEl] of this.rowEls) {
            if (this.notes[index]?.file.path !== path) continue;
    
            rowEl.animate(
                [
                    {
                        offset: 0,
                        backgroundColor: "var(--color-opened-blink)",
                    },
                ],
                {
                    duration: 600,
                    easing: "ease-out"
                }
            );
    
            break;
        }
    }
}
