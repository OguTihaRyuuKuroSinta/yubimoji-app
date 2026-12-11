import { sendPrediction } from "./predict.js";

const MP_BASE =
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21";

export function createRecognizer({
    video,
    getPrompt,
    onResult,
    onState = () => {},
    onError = () => {},
    intervalMs = 250
}) {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    let active = null;

    // カメラとMediaPipeのリソースを解放
    function release(run) {
        clearTimeout(run.timer);

        run.stream?.getTracks().forEach(track => track.stop());

        run.detector?.close();
        run.detector = null;

        if (video.srcObject === run.stream) {
            video.srcObject = null;
        }
    }

    // カメラ停止
    function stop() {
        if (!active) return;

        const run = active;
        active = null;

        release(run);
        onState("stopped");
    }

    // エラー発生時の処理
    function fail(run, error) {
        if (active !== run) return;

        stop();
        onError(error);
    }

    // カメラ映像から手の座標を取得する
    async function frame(run) {
        if (active !== run) return;

        try {
            const prompt = getPrompt();

            if (
                !prompt ||
                video.readyState < 2 ||
                !video.videoWidth ||
                !video.videoHeight
            ) {
                return;
            }

            // 同じ映像フレームの重複判定を防止
            if (run.videoTime === video.currentTime) {
                return;
            }

            run.videoTime = video.currentTime;

            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;

            // 学習時の映像に合わせて左右反転
            ctx.setTransform(-1, 0, 0, 1, canvas.width, 0);

            ctx.drawImage(
                video,
                0,
                0,
                canvas.width,
                canvas.height
            );

            // MediaPipeによる手の座標取得
            run.lastTime = Math.max(
                performance.now(),
                run.lastTime + 1
            );

            const result = run.detector.detectForVideo(
                canvas,
                run.lastTime
            );

            const hand = result.landmarks[0];

            // 21点のx・y・z座標を取得
            const landmarks = hand?.length === 21
                ? hand.map(({ x, y, z }) => ({ x, y, z }))
                : null;

            // FastAPIに判定を依頼する
            const answer = await sendPrediction(
                prompt.target,
                landmarks
            );

            if (active === run) {
                onResult({
                    prompt,
                    answer,
                    landmarks
                });
            }

        } catch (error) {
            fail(run, error);

        } finally {
            if (active === run) {
                run.timer = setTimeout(
                    () => frame(run),
                    intervalMs
                );
            }
        }
    }

    // カメラ開始
    async function start() {
        if (active) return;

        const run = {
            stream: null,
            detector: null,
            timer: null,
            lastTime: -1,
            videoTime: -1
        };

        active = run;

        onState("loading");

        try {
            if (!ctx || !navigator.mediaDevices?.getUserMedia) {
                throw new Error(
                    "カメラを利用できません。"
                );
            }

            // MediaPipeの読み込み
            const {
                FilesetResolver,
                HandLandmarker
            } = await import(MP_BASE + "/vision_bundle.mjs");

            const vision = await FilesetResolver.forVisionTasks(
                MP_BASE + "/wasm"
            );

            if (active !== run) return;

            // 手の座標検出モデルを初期化
            run.detector =
                await HandLandmarker.createFromOptions(vision, {
                    baseOptions: {
                        modelAssetPath: "/hand_landmarker.task",
                        delegate: "CPU"
                    },
                    runningMode: "VIDEO",
                    numHands: 1,
                    minHandDetectionConfidence: 0.5,
                    minHandPresenceConfidence: 0.5,
                    minTrackingConfidence: 0.5
                });

            if (active !== run) return;

            // ブラウザのカメラを起動
            run.stream =
                await navigator.mediaDevices.getUserMedia({
                    video: {
                        facingMode: "user",
                        width: { ideal: 640 },
                        height: { ideal: 480 }
                    },
                    audio: false
                });

            if (active !== run) return;

            video.srcObject = run.stream;

            await video.play();

            if (active !== run) return;

            // カメラ接続が切れた場合の処理
            for (const track of run.stream.getVideoTracks()) {
                track.addEventListener("ended", () => {
                    fail(
                        run,
                        new Error("カメラの接続が切れました。")
                    );
                });
            }

            onState("running");

            await frame(run);

        } catch (error) {
            fail(run, error);

        } finally {
            if (active !== run) {
                release(run);
            }
        }
    }

    return { start, stop };
}