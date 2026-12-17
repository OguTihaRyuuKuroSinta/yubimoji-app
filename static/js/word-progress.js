export function createWordProgress(words, requiredMs = 1000) {
    if (
        !Array.isArray(words) ||
        words.length === 0 ||
        words.some((word) => typeof word !== "string" || word.length === 0) ||
        !Number.isInteger(requiredMs) ||
        requiredMs < 1
    ) {
        throw new Error("出題単語または正解に必要な時間が不正です。");
    }

    let question = 0;
    let index = 0;
    let heldMs = 0;
    let correctSince = null;
    let revision = 0;
    let needRelease = false;
    const cleared = new Set();

    function resetHold() {
        heldMs = 0;
        correctSince = null;
    }

    function snapshot() {
        const word = words[question];
        const chars = [...word];

        return {
            question,
            total: words.length,
            word,
            chars,
            index,
            target: chars[index] ?? null,
            heldMs,
            requiredMs,
            revision,
            needRelease,
            wordCleared: index === chars.length,
            clearedCount: cleared.size
        };
    }

    function getPrompt() {
        const { target } = snapshot();

        if (target === null) {
            return null;
        }

        return { target, revision };
    }

    function observe({ prompt, answer, landmarks }) {
        const current = snapshot();

        if (
            !prompt ||
            prompt.revision !== revision ||
            prompt.target !== current.target ||
            current.wordCleared
        ) {
            return "stale";
        }

        // 「おおい」など、同じ文字が続くときは一度手を画面から外す
        if (needRelease) {
            if (landmarks !== null) {
                return "release";
            }

            needRelease = false;
            return "ready";
        }

        if (landmarks === null || answer.status !== "correct") {
            resetHold();
            return landmarks === null ? "undetermined" : answer.status;
        }

        // 今の文字で最初に正解した時点から計測する
        const now = performance.now();
        correctSince ??= now;
        heldMs = now - correctSince;

        if (heldMs < requiredMs) {
            return "holding";
        }

        index += 1;
        resetHold();
        revision += 1;

        if (index === current.chars.length) {
            cleared.add(question);
            return "word-cleared";
        }

        needRelease = current.chars[index] === current.target;
        return "next-character";
    }

    function retry() {
        resetHold();
        revision += 1;
        return snapshot();
    }

    function goTo(next) {
        if (!Number.isInteger(next) || next < 0 || next >= words.length) {
            return false;
        }

        question = next;
        index = 0;
        resetHold();
        needRelease = false;
        revision += 1;
        return true;
    }

    return { snapshot, getPrompt, observe, retry, goTo };
}