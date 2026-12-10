// これはmain.pyに手の座標を送るJavaScriptです。ああああ
/**
 * お題と手の座標をFastAPIに送信する
 */
export async function sendPrediction(target, landmarks, apiUrl = "/api/predict") {

  // お題が1文字か確認
  if (typeof target !== "string" || [...target].length !== 1 || !target.trim()) {
    throw new Error("お題は1文字で指定してください。");
  }

  let points = null;

  // 手の座標が存在する場合
  if (landmarks !== null) {

    // 座標が21点あるか確認
    if (!Array.isArray(landmarks) || landmarks.length !== 21) {
      throw new Error("手の座標は21点必要です。");
    }

    // MediaPipeの座標からxとyを取り出す
    points = Array.from(landmarks, (point) => {
      if (!Number.isFinite(point?.x) || !Number.isFinite(point?.y)) {
        throw new Error("座標のxとyは有限の数値で指定してください。");
      }

      return { x: point.x, y: point.y };
    });
  }

  // FastAPIにJSON形式でデータを送信
  const response = await fetch(apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      target,
      landmarks: points
    })
  });

  // HTTPエラーの確認
  if (!response.ok) {
    throw new Error(`判定APIでエラーが発生しました (HTTP ${response.status})`);
  }

  // FastAPIから返された判定結果を取得
  return await response.json();
}
