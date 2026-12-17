import { createRecognizer } from "./recognition.js";
import { createWordProgress } from "./word-progress.js";

const words = [
    "あい",
    "いえ",
    "うえ",
    "あお",
    "あう",
    "あおい",
    "おおい",
    "いい",
    "いう",
    "おう"
];

// 出題順をランダムにする
for (let i = words.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [words[i], words[j]] = [words[j], words[i]];
}

// 正解判定が1秒続くと次の文字へ進む
const game = createWordProgress(words, 1000);
const $ = (id) => document.getElementById(id);

let cameraState = "stopped";

function render() {
    const state = game.snapshot();
    const heldSeconds = (state.heldMs / 1000).toFixed(1);
    const requiredSeconds = (state.requiredMs / 1000).toFixed(1);

    $("question").textContent = `問題 ${state.question + 1} / ${state.total}`;
    $("word").textContent = state.word;
    $("target").textContent = state.target ?? "クリア";
    $("streak").textContent = `${heldSeconds} / ${requiredSeconds} 秒`;

    $("progress").max = state.total;
    $("progress").value = state.clearedCount;

    $("previous").disabled = state.question === 0;
    $("next").disabled = !state.wordCleared || state.question === state.total - 1;
    $("retry").disabled = state.wordCleared;
    $("start").disabled = cameraState !== "stopped" || state.wordCleared;
    $("stop").disabled = cameraState === "stopped";
}

function showMessage(message) {
    $("message").textContent = message;
}

const recognizer = createRecognizer({
    video: $("camera"),
    getPrompt: game.getPrompt,

    onState(state) {
        cameraState = state;

        if (state === "loading") {
            showMessage("カメラを準備しています。");
        } else if (state === "running") {
            showMessage("手をカメラに映してください。");
        } else if (state === "stopped") {
            game.retry();
            $("result").textContent = "―";
            showMessage("カメラを停止しました。");
        }

        render();
    },

    onResult(result) {
        const event = game.observe(result);

        // 問題移動や再挑戦より前の判定結果を無視する
        if (event === "stale") {
            return;
        }

        const state = game.snapshot();
        $("result").textContent = result.answer.predicted ?? "―";

        if (event === "word-cleared") {
            if (state.clearedCount === state.total) {
                recognizer.stop();
                showMessage("全問クリア！");
            } else {
                showMessage("単語クリア！ 次の問題へ進んでください。");
            }
        } else if (event === "next-character") {
            showMessage(
                state.needRelease
                    ? "正解！ 一度手を画面の外に出してください。"
                    : "正解！ 次の文字を作ってください。"
            );
        } else if (event === "holding") {
            showMessage("その手の形をキープしてください。");
        } else if (event === "incorrect") {
            showMessage("お題の文字をもう一度作ってください。");
        } else if (event === "release") {
            showMessage("一度手を画面の外に出してください。");
        } else if (event === "ready") {
            showMessage("次の文字を作ってください。");
        } else if (result.landmarks === null) {
            showMessage("手をカメラに映してください。");
        } else {
            showMessage("判定が不確実です。手の形や角度を調整してください。");
        }

        render();
    },

    onError(error) {
        showMessage(`エラー：${error.message}`);
        render();
    }
});

$("start").addEventListener("click", () => {
    recognizer.start();
});

$("stop").addEventListener("click", () => {
    recognizer.stop();
});

$("retry").addEventListener("click", () => {
    game.retry();
    $("result").textContent = "―";
    showMessage("現在の文字をもう一度試してください。");
    render();
});

function moveQuestion(index) {
    if (!game.goTo(index)) {
        return;
    }

    $("result").textContent = "―";
    showMessage("最初の文字から始めてください。");
    render();
}

$("previous").addEventListener("click", () => {
    moveQuestion(game.snapshot().question - 1);
});

$("next").addEventListener("click", () => {
    moveQuestion(game.snapshot().question + 1);
});

window.addEventListener("pagehide", () => {
    recognizer.stop();
});

render();