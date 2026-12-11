import { createRecognizer } from "./recognition.js";
import { createWordProgress } from "./word-progress.js";

// 現在の学習済みモデルに対応した出題単語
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

// 5回連続正解すると次の文字へ進む
const game = createWordProgress(words, 5);

const $ = (id) => document.getElementById(id);

let cameraState = "stopped";

// 現在の進行状況を画面に反映する
function render() {
    const state = game.snapshot();

    $("question").textContent =
        `問題 ${state.question + 1} / ${state.total}`;

    $("word").textContent = state.word;
    $("target").textContent = state.target ?? "クリア";
    $("streak").textContent =
        `${state.streak} / ${state.required}`;

    $("progress").max = state.total;
    $("progress").value = state.clearedCount;

    $("previous").disabled = state.question === 0;

    $("next").disabled =
        !state.wordCleared ||
        state.question === state.total - 1;

    $("retry").disabled = state.wordCleared;

    $("start").disabled =
        cameraState !== "stopped" || state.wordCleared;

    $("stop").disabled = cameraState === "stopped";
}

// メッセージを更新する
function showMessage(message) {
    $("message").textContent = message;
}

// カメラと認識処理を準備する
const recognizer = createRecognizer({
    video: $("camera"),

    getPrompt: game.getPrompt,

    onState(state) {
        cameraState = state;

        if (state === "loading") {
            showMessage("カメラを準備しています。");
        }

        if (state === "running") {
            showMessage("手をカメラに映してください。");
        }

        if (state === "stopped") {
            game.retry();
            $("result").textContent = "―";

            showMessage("カメラを停止しました。");
        }

        render();
    },

onResult(result) {
    console.log("現在のお題", result.prompt.target);

    console.log(
        "取得した座標数",
        result.landmarks?.length ?? 0
    );

    console.log("FastAPIの判定結果", result.answer);

    const event = game.observe(result);

    console.log("進行処理の結果", event);
        // 古い通信結果は反映しない
        if (event === "stale") {
            return;
        }

        const state = game.snapshot();

        $("result").textContent =
            result.answer.predicted ?? "認識できません";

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
                    : "正解！ 次の文字へ進みます。"
            );
        } else if (event === "holding") {
            showMessage("その手の形を維持してください。");
        } else if (event === "incorrect") {
            showMessage("もう一度試してください。");
        } else if (event === "release") {
            showMessage("一度手を画面の外に出してください。");
        } else if (event === "ready") {
            showMessage("次の文字を作ってください。");
        } else {
            showMessage("手をカメラに映してください。");
        }

        render();
    },

    onError(error) {
        showMessage(`エラー：${error.message}`);
        render();
    }
});

// カメラ開始
$("start").addEventListener("click", () => {
    recognizer.start();
});

// カメラ停止
$("stop").addEventListener("click", () => {
    recognizer.stop();
});

// 現在の文字を再挑戦
$("retry").addEventListener("click", () => {
    game.retry();

    $("result").textContent = "―";
    showMessage("現在の文字をもう一度試してください。");

    render();
});

// 問題移動
function moveQuestion(index) {
    if (game.goTo(index)) {
        $("result").textContent = "―";

        showMessage("最初の文字から始めてください。");

        render();
    }
}

// 前の問題
$("previous").addEventListener("click", () => {
    moveQuestion(game.snapshot().question - 1);
});

// 次の問題
$("next").addEventListener("click", () => {
    moveQuestion(game.snapshot().question + 1);
});

// ページ移動時にカメラを停止
window.addEventListener("pagehide", () => {
    recognizer.stop();
});

// 初期表示
render();