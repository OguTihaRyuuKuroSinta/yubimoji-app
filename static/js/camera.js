// 同じフォルダにある送信処理を読み込む
import { sendPrediction } from "./predict.js";

const MP_BASE =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21";

// 次の送信までの待機時間
const INTERVAL_MS = 250;

// HTMLの各要素を取得
const video = document.querySelector("#camera");
const canvas = document.querySelector("#frame");
const context = canvas.getContext("2d");

const startButton = document.querySelector("#start");
const stopButton = document.querySelector("#stop");
const targetSelect = document.querySelector("#target");

const message = document.querySelector("#message");
const result = document.querySelector("#result");
const count = document.querySelector("#count");

const coordinates =
  document.querySelector("#coordinates");

const responseView =
  document.querySelector("#response");

let session = null;


// カメラとMediaPipeのリソースを解放
function release(run) {

  clearTimeout(run.timer);

  run.stream?.getTracks().forEach(
    track => track.stop()
  );

  run.detector?.close();
  run.detector = null;

  if (video.srcObject === run.stream) {
    video.srcObject = null;
  }
}


// カメラの停止
function stopCamera(
  text = "カメラを停止しました。"
) {

  if (!session) return;

  const run = session;
  session = null;

  release(run);

  startButton.disabled = run.busy;
  stopButton.disabled = true;
  targetSelect.disabled = false;

  message.textContent = text;
  result.textContent = "—";
  count.textContent = "0";
  coordinates.textContent = "null";
  responseView.textContent = "—";
}


// カメラとMediaPipeの起動
async function startCamera() {

  if (session || !context) return;

  const run = {
    stream: null,
    detector: null,
    timer: null,
    busy: true,
    lastTime: -1
  };

  session = run;

  startButton.disabled = true;
  stopButton.disabled = true;
  targetSelect.disabled = true;

  message.textContent =
    "MediaPipeを読み込んでいます…";

  try {

    // カメラ機能が利用できるか確認
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error(
        "localhost または HTTPS で開いてください。"
      );
    }

    // MediaPipeライブラリを読み込む
    const { FilesetResolver, HandLandmarker } =
      await import(MP_BASE + "/vision_bundle.mjs");

    const vision =
      await FilesetResolver.forVisionTasks(
        MP_BASE + "/wasm"
      );

    if (session !== run) return;

    // MediaPipeの設定
    run.detector =
      await HandLandmarker.createFromOptions(
        vision,
        {
          baseOptions: {
            modelAssetPath: "/hand_landmarker.task",
            delegate: "CPU"
          },

          runningMode: "VIDEO",
          numHands: 1,
          minHandDetectionConfidence: 0.5,
          minHandPresenceConfidence: 0.5,
          minTrackingConfidence: 0.5
        }
      );

    if (session !== run) return;

    message.textContent =
      "カメラの許可を待っています…";

    // カメラ映像の取得
    run.stream =
      await navigator.mediaDevices.getUserMedia({

        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 }
        },

        audio: false

      });

    if (session !== run) return;

    // カメラ映像を表示
    video.srcObject = run.stream;

    await video.play();

    if (session !== run) return;

    // カメラの接続が切れた場合
    for (const track of run.stream.getVideoTracks()) {

      track.addEventListener("ended", () => {

        if (session === run) {
          stopCamera(
            "カメラの接続が切れました。"
          );
        }

      });
    }

    stopButton.disabled = false;

    message.textContent =
      "座標を取得して送信しています。";

    run.busy = false;

    // 座標取得と送信を開始
    await sendFrame(run);

  } catch (error) {

    if (session === run) {
      stopCamera(
        "開始できません: " + error.message
      );
    }

  } finally {

    run.busy = false;

    if (session !== run) {
      release(run);
    }

    if (!session) {
      startButton.disabled = false;
    }
  }
}


// 座標の取得・送信処理
async function sendFrame(run) {

  if (session !== run) return;

  run.busy = true;

  try {

    // カメラ映像が準備できているか確認
    if (
      video.readyState < 2 ||
      !video.videoWidth ||
      !video.videoHeight
    ) return;

    // カメラ映像のサイズを設定
    if (
      canvas.width !== video.videoWidth ||
      canvas.height !== video.videoHeight
    ) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
    }

    // 学習時のcv2.flip(frame, 1)に合わせる
    // カメラ映像を左右反転
    context.setTransform(
      -1, 0, 0, 1, canvas.width, 0
    );

    context.drawImage(
      video,
      0,
      0,
      canvas.width,
      canvas.height
    );

    // MediaPipeに渡す時刻
    const timestamp = Math.max(
      performance.now(),
      run.lastTime + 1
    );

    run.lastTime = timestamp;

    // 手の座標を検出
    const detected =
      run.detector.detectForVideo(
        canvas,
        timestamp
      );

    const hand = detected.landmarks[0];

    // 21点のx、y、z座標を取得
    // 正規化はFastAPI側で行う
    const landmarks = hand?.length === 21
      ? hand.map(({ x, y, z }) => ({ x, y, z }))
      : null;

    // 検出した座標数を表示
    count.textContent =
      String(landmarks?.length ?? 0);

    // 取得した座標を表示
    coordinates.textContent =
      JSON.stringify(landmarks, null, 2);

    // predict.jsの送信関数を呼び出す
    const answer = await sendPrediction(
      targetSelect.value,
      landmarks
    );

    if (session !== run) return;

    // 判定結果の表示内容
    const labels = {
      correct: "正解",
      incorrect: "不正解",
      undetermined: "判定できない"
    };

    if (!Object.hasOwn(labels, answer.status)) {
      throw new Error(
        "APIの返却形式が想定と異なります。"
      );
    }

    result.textContent =
      (answer.mock ? "【仮判定】" : "") +
      labels[answer.status];

    // FastAPIのレスポンスを表示
    responseView.textContent =
      JSON.stringify(answer, null, 2);

  } catch (error) {

    if (session === run) {
      stopCamera(
        "処理を停止しました: " + error.message
      );
    }

  } finally {

    run.busy = false;

    // 通信完了後、次の座標取得を実行
    if (session === run) {

      run.timer = setTimeout(
        () => sendFrame(run),
        INTERVAL_MS
      );

    } else if (!session) {

      startButton.disabled = false;

    }
  }
}


// カメラ開始ボタン
startButton.addEventListener(
  "click",
  startCamera
);


// カメラ停止ボタン
stopButton.addEventListener(
  "click",
  () => stopCamera()
);


// ページを閉じた場合
window.addEventListener("pagehide", () => {

  if (session) {
    stopCamera();
  }

});