const cjk = "[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\u3000-\\u303F\\uFF01-\\uFF60]";
const startsCjk = new RegExp("^" + cjk, "u");
const endsCjk = new RegExp(cjk + "$", "u");

export function isCjkBoundary(left: string, right: string): boolean {
	return endsCjk.test(left) && startsCjk.test(right);
}

export function joinCaptionWords(words: readonly { word: string }[]): string {
	return words.map(({ word }, index) => {
		const previous = words[index - 1];
		return previous && !isCjkBoundary(previous.word, word) ? " " + word : word;
	}).join("");
}
