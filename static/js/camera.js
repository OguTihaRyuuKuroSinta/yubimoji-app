import { createRecognizer } from "./recognition.js";

const byId = (id) => document.getElementById(id);

const camera = byId("camera");
const startButton = byId("start");
const stopButton = byId("stop");
const previousButton = byId("previous-letter");
const nextButton = byId("next-letter");
const message = byId("message");
const result = byId("result");
const resultPanel = byId("result-panel");
const confidenceLabel = byId("confidence");
const targetCard = byId("target-card");
const placeholder = byId("camera-placeholder");

const cameraCharacters = [..."あいうえお"];
const requested = new URLSearchParams(window.location.search).get("target");
const target = requested ?? cameraCharacters[0];
const targetIndex = cameraCharacters.indexOf(target);
const supported = targetIndex !== -1;

byId("target").textContent = supported ? target : "―";

if (target) {
    byId("back-to-practice").href =
        `/practice?target=${encodeURIComponent(target)}`;
}

function showMessage(text, tone = "neutral") {
    if (message.textContent !== text) {
        message.textContent = text;
    }

    resultPanel.dataset.tone = tone;
    targetCard.classList.toggle("is-correct", tone === "success");
}

const recognizer = createRecognizer({
    video: camera,

    getPrompt() {
        return supported ? { target } : null;
    },

    onState(state) {
        startButton.disabled = !supported || state !== "stopped";
        stopButton.disabled = state === "stopped";

        camera.hidden = state === "stopped";
        placeholder.hidden = state === "running";
        placeholder.textContent =
            state === "loading" ? "カメラ準備中…" : "カメラ停止中";

        if (state === "loading") {
            showMessage("カメラを準備しています。");
        } else if (state === "running") {
            showMessage("手を映してください。判定が始まります。");
        } else if (state === "stopped") {
            result.textContent = "―";
            confidenceLabel.textContent = "";
            showMessage("カメラを停止しました。");
        }
    },

    onResult({ answer, landmarks }) {
        result.textContent = answer.predicted ?? "―";
        confidenceLabel.textContent = Number.isFinite(answer.confidence)
            ? `（信頼度 ${answer.confidence.toFixed(1)}%）`
            : "";

        if (landmarks === null) {
            showMessage("手をカメラに映してください。");
        } else if (answer.status === "correct") {
            showMessage("ぴったり！ その形で正解です。", "success");
        } else if (answer.status === "incorrect") {
            showMessage(`あと一歩。お題の「${target}」を作ってみよう。`);
        } else if (answer.predicted === target) {
            showMessage(
                `候補は「${target}」。正解を確定できるよう、手の形をはっきり映してみよう。`,
                "pending"
            );
        } else {
            showMessage(
                "判定を保留しています。手の向きや位置を調整してみよう。",
                "pending"
            );
        }
    },

    onError(error) {
        showMessage(
            `カメラ練習を続けられませんでした。${error.message}`,
            "error"
        );
    }
});

function bindLetterButton(button, index, label) {
    const character = supported ? cameraCharacters[index] : undefined;
    button.disabled = character === undefined;

    if (character === undefined) {
        return;
    }

    button.textContent = label(character);

    button.addEventListener("click", () => {
        recognizer.stop();
        window.location.assign(`/camera-test?target=${encodeURIComponent(character)}`);
    });
}

bindLetterButton(
    previousButton,
    targetIndex - 1,
    (character) => `‹ 前の文字「${character}」`
);

bindLetterButton(
    nextButton,
    targetIndex + 1,
    (character) => `次の文字「${character}」 ›`
);

startButton.disabled = !supported;

if (!supported) {
    showMessage(
        "この文字のカメラ判定は準備中です。五十音の一覧に戻って、あ行から選んでください。"
    );
}

startButton.addEventListener("click", () => recognizer.start());
stopButton.addEventListener("click", () => recognizer.stop());
window.addEventListener("pagehide", () => recognizer.stop());