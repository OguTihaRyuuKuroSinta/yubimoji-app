// お題と手の座標をFastAPIへ送信
export async function sendPrediction(
  target,
  landmarks,
  apiUrl = "/api/predict"
) {

  // お題の入力チェック
  if (
    typeof target !== "string" ||
    [...target].length !== 1 ||
    !target.trim()
  ) {
    throw new Error("お題は1文字で指定してください。");
  }

  let points = null;

  if (landmarks !== null) {

    // 座標が21点あるかチェック
    if (
      !Array.isArray(landmarks) ||
      landmarks.length !== 21
    ) {
      throw new Error("手の座標は21点必要です。");
    }

    // x、y、z座標を取り出す
    points = Array.from(landmarks, (point) => {

      if (
        !Number.isFinite(point?.x) ||
        !Number.isFinite(point?.y) ||
        !Number.isFinite(point?.z)
      ) {
        throw new Error(
          "座標のx、y、zは有限の数値で指定してください。"
        );
      }

      return {
        x: point.x,
        y: point.y,
        z: point.z
      };

    });
  }

  // FastAPIにデータを送信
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

  // エラーが発生した場合
  if (!response.ok) {
    throw new Error(
      `判定APIでエラーが発生しました (HTTP ${response.status})`
    );
  }

  // 判定結果を返す
  return await response.json();
}