import { SearchResult, prepareFuzzySearch, SearchMatchPart } from "obsidian";

type FuzzySearchHandler = (text: string) => SearchResult | null;

export type SplitFuzzySearchResult = {
	matches: Record<string, SearchMatchPart[]>;
	score: number;
} | null;

export function prepareSplitFuzzySearch(query: string): FuzzySearchHandler[] {
	let words = [...new Set(query.trim().split(/\s+/).filter(Boolean))];
    return words.map(word => prepareFuzzySearch(word));
}

export function splitFuzzySearch(
    searchers: FuzzySearchHandler[],
    texts: Record<string, string>
): SplitFuzzySearchResult {
    const matches: Record<string, SearchMatchPart[]> = {};
    const matchedWords = searchers.map(() => false);
    const bestScores = searchers.map(() => Number.NEGATIVE_INFINITY);

    // Search each word in every field
    for (const [textName, text] of Object.entries(texts)) {
        const fieldMatches: SearchMatchPart[] = [];

        searchers.forEach((search, wordIndex) => {
            const result = search(text);
            if (!result) return;

            matchedWords[wordIndex] = true;
            fieldMatches.push(...result.matches);

            const bestScore = bestScores[wordIndex];
            if (bestScore !== undefined && result.score > bestScore) {
                bestScores[wordIndex] = result.score;
            }
        });

        matches[textName] = fieldMatches;
    }

    // Every word must match in at least one field
    if (matchedWords.some(matched => !matched)) return null;

    // Sum the best field score for each word
    let score = 0;
    for (const bestScore of bestScores) {
        score -= bestScore;
    }

    return { matches, score };
}
