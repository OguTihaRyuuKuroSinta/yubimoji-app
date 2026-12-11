export function createWordProgress(words, required = 5) {

    // 引数の確認
    if (
        !Array.isArray(words) ||
        words.length === 0 ||
        words.some(
            word => typeof word !== "string" || word.length === 0
        ) ||
        !Number.isInteger(required) ||
        required < 1
    ) {
        throw new Error("単語または連続正解数が不正です。");
    }

    let question = 0;
    let index = 0;
    let streak = 0;
    let revision = 0;
    let needRelease = false;

    // クリア済みの問題を記録
    const cleared = new Set();

    // 現在の状態を取得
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
            streak,
            required,
            revision,
            needRelease,
            wordCleared: index === chars.length,
            clearedCount: cleared.size
        };
    }

    // 現在判定する文字を取得する
    function getPrompt() {
        const current = snapshot();

        return current.target === null
            ? null
            : {
                target: current.target,
                revision
            };
    }

    // FastAPIから返された判定結果を処理
    function observe({ prompt, answer, landmarks }) {
        const current = snapshot();

        // 問題移動前などの古い判定結果を無視する
        if (
            !prompt ||
            prompt.revision !== revision ||
            prompt.target !== current.target ||
            current.wordCleared
        ) {
            return "stale";
        }

        // 同じ文字が連続する場合は一度手を離す
        if (needRelease) {
            if (landmarks === null) {
                needRelease = false;
            }

            return needRelease ? "release" : "ready";
        }

        // 不正解・認識不能の場合は連続回数をリセット
        if (
            landmarks === null ||
            answer.status !== "correct"
        ) {
            streak = 0;

            return landmarks === null
                ? "undetermined"
                : answer.status;
        }

        // 正解回数を増やす
        streak += 1;

        if (streak < required) {
            return "holding";
        }

        // 必要な連続正解数に到達
        const previous = current.target;

        index += 1;
        streak = 0;
        revision += 1;

        // 単語の全ての文字が正解した場合
        if (index === current.chars.length) {
            cleared.add(question);

            return "word-cleared";
        }

        // 次の文字が同じ場合の重複認識防止
        needRelease =
            current.chars[index] === previous;

        return "next-character";
    }

    // 現在の文字に再挑戦する
    function retry() {
        streak = 0;
        revision += 1;

        return snapshot();
    }

    // 問題を移動する
    function goTo(next) {
        if (
            !Number.isInteger(next) ||
            next < 0 ||
            next >= words.length
        ) {
            return false;
        }

        question = next;
        index = 0;
        streak = 0;
        needRelease = false;
        revision += 1;

        return true;
    }

    return {
        snapshot,
        getPrompt,
        observe,
        retry,
        goTo
    };
}