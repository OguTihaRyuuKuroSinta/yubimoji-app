// DB班連携：出題候補の取得をここに接続する。現在は画面確認用の仮単語。
const sampleWords = [
  "あい", "いえ", "うえ", "あお", "あう", "あめ", "あり", "いぬ",
  "うみ", "えき", "おに", "かさ", "かぜ", "かめ", "きつね", "くも",
  "こえ", "さかな", "しか", "すし", "そら", "たこ", "つき", "とり",
  "なつ", "ねこ", "はな", "ふね", "ほし", "まめ", "みみ", "もも",
  "ゆき", "りんご", "れもん", "わに"
];

const mediaPipeBase = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21";
const byId = id => document.getElementById(id);
const setup = byId("quiz-setup");
const round = byId("quiz-round");
const result = byId("quiz-results");
const countButtons = [...document.querySelectorAll("[data-count]")];
const question = byId("quiz-question");
const counter = byId("quiz-counter");
const progress = byId("quiz-progress");
const letterList = byId("quiz-letters");
const targetDisplay = byId("quiz-target");
const feedback = byId("quiz-feedback");
const skip = byId("quiz-skip");
const next = byId("quiz-next");
const cameraStart = byId("quiz-camera-start");
const video = byId("quiz-camera");
const guide = byId("quiz-guide");
const cameraError = byId("quiz-camera-error");
const resultTitle = byId("quiz-result-title");
const retry = byId("quiz-retry");

let questionCount = 5;
let batch = [];
let missed = [];
let questionIndex = 0;
let letterIndex = 0;
let correctCount = 0;
let review = false;
let waitingForNext = false;
let releaseHand = false;
let roundVersion = 0;
let cameraVersion = 0;
let cameraStream = null;
let detector = null;
let poll = null;
let activeRequest = null;
let lastVideoTime = -1;

function drawWords(count) {
  const pool = [...new Set(sampleWords)];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

function begin(words, isReview = false) {
  batch = words;
  missed = [];
  correctCount = 0;
  questionIndex = 0;
  review = isReview;
  setup.hidden = true;
  result.hidden = true;
  round.hidden = false;
  showWord();
}

function currentWord() {
  return [...batch[questionIndex]];
}

function showWord() {
  roundVersion++;
  letterIndex = 0;
  releaseHand = false;
  waitingForNext = false;
  question.textContent = batch[questionIndex];
  counter.textContent = `${review ? "復習" : "問題"} ${questionIndex + 1} / ${batch.length}`;
  progress.max = batch.length;
  progress.value = questionIndex;
  skip.hidden = false;
  next.hidden = true;
  next.textContent = questionIndex === batch.length - 1 ? "結果を見る" : "次の問題へ";
  renderLetters();
  feedback.textContent = cameraStream ? "枠に手を映してください。" : "カメラを起動してください。";
  question.focus();
}

function renderLetters() {
  const letters = currentWord();
  letterList.replaceChildren(...letters.map((letter, i) => {
    const item = document.createElement("li");
    item.textContent = letter;
    if (i < letterIndex) {
      item.className = "quiz-done";
      item.setAttribute("aria-label", `${letter}、正解`);
    }
    if (i === letterIndex) item.setAttribute("aria-current", "step");
    return item;
  }));
  targetDisplay.textContent = letters[letterIndex] || "正解！";
}

function acceptLetter(prediction, target) {
  if (prediction.mock || prediction.status !== "correct" || prediction.predicted !== target) return;
  const letters = currentWord();
  letterIndex++;
  renderLetters();

  if (letterIndex === letters.length) {
    correctCount++;
    waitingForNext = true;
    progress.value = questionIndex + 1;
    skip.hidden = true;
    next.hidden = false;
    feedback.textContent = "単語のすべての文字が正解です。";
    next.focus();
    return;
  }

  releaseHand = letters[letterIndex] === target;
  feedback.textContent = releaseHand
    ? "同じ文字が続きます。一度、手を画面の外へ移してください。"
    : "正解！ 次の文字を作ってください。";
}

function advance() {
  questionIndex++;
  if (questionIndex < batch.length) showWord();
  else showResults();
}

function showResults() {
  stopCamera();
  round.hidden = true;
  result.hidden = false;

  const perfect = correctCount === batch.length;
  result.classList.toggle("quiz-perfect", perfect);
  resultTitle.textContent = perfect
    ? (review ? "復習、全問正解！" : "全問正解！")
    : (review ? "復習の結果" : "テストの結果");

  byId("quiz-score").textContent = `${batch.length}問中 ${correctCount}問正解`;
  byId("quiz-retry-list").hidden = missed.length === 0;
  byId("quiz-missed").replaceChildren(...missed.map(word => {
    const item = document.createElement("li");
    item.textContent = word;
    return item;
  }));
  retry.hidden = missed.length === 0;
  resultTitle.focus();
}

function stopCamera() {
  cameraVersion++;
  clearTimeout(poll);
  activeRequest?.abort();

  if (cameraStream) cameraStream.getTracks().forEach(track => track.stop());
  cameraStream = null;
  detector?.close();
  detector = null;
  video.srcObject = null;

  video.hidden = true;
  guide.hidden = true;
  cameraStart.hidden = false;
  cameraStart.disabled = false;
  cameraError.hidden = true;
  lastVideoTime = -1;
}

function showCameraError(message) {
  cameraError.textContent = message;
  cameraError.hidden = false;
}

async function predictFrame(version) {
  if (version !== cameraVersion) return;

  try {
    if (waitingForNext || video.readyState < 2 || video.currentTime === lastVideoTime) return;
    lastVideoTime = video.currentTime;
    const landmarks = detector.detectForVideo(video, performance.now()).landmarks[0];

    if (!landmarks) {
      releaseHand = false;
      feedback.textContent = "枠に手を映してください。";
      return;
    }
    if (releaseHand) return;

    const versionAtCapture = roundVersion;
    const target = currentWord()[letterIndex];
    const request = new AbortController();
    activeRequest = request;
    const timeout = setTimeout(() => request.abort(), 4500);

    try {
      const response = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target,
          landmarks: landmarks.map(({ x, y, z }) => ({ x, y, z }))
        }),
        signal: request.signal
      });

      if (!response.ok) throw new Error("判定APIに接続できません");
      const prediction = await response.json();

      if (version !== cameraVersion || versionAtCapture !== roundVersion || waitingForNext) return;
      cameraError.hidden = true;
      acceptLetter(prediction, target);
    } finally {
      clearTimeout(timeout);
      if (activeRequest === request) activeRequest = null;
    }
  } catch {
    if (version === cameraVersion) {
      showCameraError("判定を受け取れませんでした。時間をおいて自動で再試行します。");
    }
  } finally {
    if (version === cameraVersion) {
      poll = setTimeout(() => predictFrame(version), cameraError.hidden ? 240 : 1500);
    }
  }
}

async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    showCameraError("カメラを使うには、localhostまたはHTTPSで開いてください。");
    return;
  }

  const version = ++cameraVersion;
  cameraStart.disabled = true;
  cameraError.hidden = true;
  feedback.textContent = "カメラの使用を許可してください。";

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user" },
      audio: false
    });

    if (version !== cameraVersion) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }

    cameraStream = stream;
    stream.getVideoTracks()[0]?.addEventListener("ended", () => {
      if (version !== cameraVersion) return;
      stopCamera();
      showCameraError("カメラの接続が切れました。もう一度起動してください。");
    }, { once: true });

    feedback.textContent = "手の認識を準備しています。";
    const { FilesetResolver, HandLandmarker } = await import(`${mediaPipeBase}/vision_bundle.mjs`);
    const vision = await FilesetResolver.forVisionTasks(`${mediaPipeBase}/wasm`);

    if (version !== cameraVersion) return;

    const readyDetector = await HandLandmarker.createFromOptions(vision, {
      baseOptions: { modelAssetPath: "/hand_landmarker.task" },
      runningMode: "VIDEO",
      numHands: 1
    });

    if (version !== cameraVersion) {
      readyDetector.close();
      return;
    }

    detector = readyDetector;
    video.srcObject = stream;
    await video.play();

    if (version !== cameraVersion) return;

    video.hidden = false;
    guide.hidden = false;
    cameraStart.hidden = true;
    feedback.textContent = "枠に手を映してください。";
    predictFrame(version);
  } catch (error) {
    if (version !== cameraVersion) return;
    stopCamera();
    feedback.textContent = "カメラを起動してください。";

    if (error.name === "NotAllowedError") {
      showCameraError("カメラへのアクセスが許可されていません。ブラウザの設定を確認してください。");
    } else {
      showCameraError("カメラまたは手の認識を準備できませんでした。カメラの接続と通信を確認してください。");
    }
  }
}

countButtons.forEach(button => button.addEventListener("click", () => {
  questionCount = Number(button.dataset.count);
  countButtons.forEach(choice => {
    choice.setAttribute("aria-pressed", String(choice === button));
  });
}));

byId("quiz-start").addEventListener("click", () => begin(drawWords(questionCount)));
cameraStart.addEventListener("click", startCamera);

skip.addEventListener("click", () => {
  missed.push(batch[questionIndex]);
  advance();
});

next.addEventListener("click", advance);
retry.addEventListener("click", () => begin([...missed], true));

byId("quiz-restart").addEventListener("click", () => {
  result.hidden = true;
  setup.hidden = false;
  byId("quiz-setup-title").focus();
});

window.addEventListener("pagehide", stopCamera);