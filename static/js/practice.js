const categories = [
  { name: "清音", groups: [
    ["あ行", "あいうえお"], ["か行", "かきくけこ"], ["さ行", "さしすせそ"],
    ["た行", "たちつてと"], ["な行", "なにぬねの"], ["は行", "はひふへほ"],
    ["ま行", "まみむめも"], ["や行", "やゆよ"], ["ら行", "らりるれろ"],
    ["わ行", "わをん"]
  ] },
  { name: "濁音", movement: "→ 体の中心から外へ", groups: [
    ["が行", "がぎぐげご"], ["ざ行", "ざじずぜぞ"],
    ["だ行", "だぢづでど"], ["ば行", "ばびぶべぼ"]
  ] },
  { name: "半濁音", movement: "↑ 手を上へ", groups: [["ぱ行", "ぱぴぷぺぽ"]] },
  { name: "小さい文字・伸ばし棒", groups: [
    ["小さい文字", "ぁぃぅぇぉゃゅょっ", "手を自分の方へ引く"],
    ["伸ばし棒", "ー", "↓ 手を下へ"]
  ] }
];

const letters = categories.flatMap((category, categoryIndex) =>
  category.groups.flatMap(([name, characters, movement], groupIndex) =>
    Array.from(characters, character => ({
      character, categoryIndex, groupIndex, groupName: name,
      movement: movement || category.movement || ""
    }))
  )
);

// お手本連携：確認済みの画像を用意したら、文字をキーに静的ファイルのURLを追加する。
const exampleImages = {};

const byId = id => document.getElementById(id);
const categoryList = byId("practice-categories");
const groupList = byId("practice-groups");
const letterList = byId("practice-letters");
const currentCharacter = byId("practice-character");
const position = byId("practice-position");
const image = byId("practice-image");
const exampleNote = byId("practice-example-note");
const movementNote = byId("practice-movement");
const video = byId("practice-camera");
const cameraPlaceholder = byId("practice-camera-placeholder");
const guide = byId("practice-camera-guide");
const cameraStatus = byId("practice-camera-status");
const start = byId("practice-start");
const stop = byId("practice-stop");
const previous = byId("practice-previous");
const next = byId("practice-next");

let selectedIndex = 0;
let cameraStream = null;
let cameraRequest = 0;

function addChoice(container, label, selected, action, extraClass = "") {
  const button = document.createElement("button");
  button.type = "button";
  button.className = `btn ${selected ? "btn-primary" : "btn-outline-primary"} ${extraClass}`;
  button.textContent = label;
  button.setAttribute("aria-pressed", String(selected));
  button.addEventListener("click", () => {
    selectLetter(action());
    container.querySelector('[aria-pressed="true"]').focus();
  });
  container.append(button);
}

function selectLetter(index) {
  selectedIndex = index;
  const { character, categoryIndex, groupIndex, groupName, movement } = letters[index];
  const category = categories[categoryIndex];

  categoryList.replaceChildren();
  groupList.replaceChildren();
  letterList.replaceChildren();

  categories.forEach(({ name }, i) => addChoice(categoryList, name, i === categoryIndex,
    () => letters.findIndex(letter => letter.categoryIndex === i)));
  category.groups.forEach(([name], i) => addChoice(groupList, name, i === groupIndex,
    () => letters.findIndex(letter => letter.categoryIndex === categoryIndex && letter.groupIndex === i)));
  letters.forEach((letter, i) => {
    if (letter.categoryIndex === categoryIndex && letter.groupIndex === groupIndex) {
      addChoice(letterList, letter.character, i === index, () => i, "practice-letter");
    }
  });

  currentCharacter.textContent = character;
  position.textContent = `${groupName} （全体 ${index + 1} / ${letters.length}）`;
  const imagePath = exampleImages[character];
  image.hidden = !imagePath;
  exampleNote.hidden = Boolean(imagePath);
  if (imagePath) {
    image.src = imagePath;
    image.alt = `指文字「${character}」のお手本`;
  } else {
    image.removeAttribute("src");
  }
  movementNote.textContent = movement;
  movementNote.hidden = !movement;

  previous.disabled = index === 0;
  next.disabled = index === letters.length - 1;

  // カメラ認識連携：ここで選択文字 character を認識担当の処理へ渡す。
  // 仮データ / DB連携：実際に正誤判定が完了した時点で学習日や正解文字を記録する。
}

function releaseCamera() {
  cameraRequest++;
  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
  }
  video.srcObject = null;
  video.hidden = true;
  guide.hidden = true;
  cameraPlaceholder.hidden = false;
  start.hidden = false;
  start.disabled = false;
  stop.hidden = true;
}

async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    cameraStatus.textContent = "カメラはHTTPSまたはlocalhostから開くと利用できます。";
    return;
  }

  const request = ++cameraRequest;
  start.disabled = true;
  cameraStatus.textContent = "カメラを起動しています。ブラウザに確認が出たら許可してください。";

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "user" },
      audio: false
    });
    if (request !== cameraRequest) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }

    cameraStream = stream;
    video.srcObject = stream;
    await video.play();
    if (request !== cameraRequest) return;

    video.hidden = false;
    guide.hidden = false;
    cameraPlaceholder.hidden = true;
    start.hidden = true;
    stop.hidden = false;
    stop.focus();
    cameraStatus.textContent = "カメラ起動中。枠に手全体を映してください。";
  } catch (error) {
    if (request !== cameraRequest) return;
    releaseCamera();
    const messages = {
      NotAllowedError: "カメラが許可されていません。ブラウザの設定で許可してから、もう一度お試しください。",
      NotFoundError: "カメラが見つかりません。接続を確認してください。"
    };
    cameraStatus.textContent = messages[error.name] || "カメラを起動できませんでした。接続や他のアプリの使用状況を確認してください。";
  }
}

previous.addEventListener("click", () => selectLetter(selectedIndex - 1));
next.addEventListener("click", () => selectLetter(selectedIndex + 1));
start.addEventListener("click", startCamera);
stop.addEventListener("click", () => {
  releaseCamera();
  cameraStatus.textContent = "カメラを停止しました。";
  start.focus();
});
window.addEventListener("pagehide", releaseCamera);
selectLetter(0);