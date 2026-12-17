const categories = [
  { name: "清音", groups: [
    ["あ行", "あいうえお"], ["か行", "かきくけこ"], ["さ行", "さしすせそ"],
    ["た行", "たちつてと"], ["な行", "なにぬねの"], ["は行", "はひふへほ"],
    ["ま行", "まみむめも"], ["や行", "やゆよ"], ["ら行", "らりるれろ"],
    ["わ行", "わをん"]
  ] },
  { name: "濁音", movement: "手の形を保ったまま、体の中心から外へ動かします。", groups: [
    ["が行", "がぎぐげご"], ["ざ行", "ざじずぜぞ"],
    ["だ行", "だぢづでど"], ["ば行", "ばびぶべぼ"]
  ] },
  { name: "半濁音", movement: "↑ 手を上へ", groups: [
    ["ぱ行", "ぱぴぷぺぽ"]
  ] },
  { name: "小さい文字・伸ばし棒", groups: [
    ["小さい文字", "ぁぃぅぇぉゃゅょっ", "手を自分の方へ引く"],
    ["伸ばし棒", "ー", "↓ 手を下へ"]
  ] }
];

const letters = categories.flatMap((category, categoryIndex) =>
  category.groups.flatMap(([name, characters, movement], groupIndex) =>
    Array.from(characters, character => ({
      character,
      categoryIndex,
      groupIndex,
      groupName: name,
      movement: movement || category.movement || ""
    }))
  )
);

// お手本画像の例: "あ": "/static/images/yubimoji/a.png"
const exampleImages = {};

const byId = id => document.getElementById(id);
const categoryList = byId("practice-categories");
const groupList = byId("practice-groups");
const letterList = byId("practice-letters");
const listTitle = byId("practice-list-title");
const currentCharacter = byId("practice-character");
const image = byId("practice-image");
const exampleNote = byId("practice-example-note");
const movementPanel = byId("practice-movement-panel");
const movementNote = byId("practice-movement");
const start = byId("practice-start");
const previous = byId("practice-previous");
const next = byId("practice-next");

// カメラ画面の「練習する文字」にある文字
const cameraCharacters = "あいうえお";
const cameraNote = document.createElement("p");
cameraNote.className = "practice-note mt-2";
cameraNote.id = "practice-camera-note";
cameraNote.textContent = "カメラ判定は現在、あ行の５文字に対応しています。";
cameraNote.setAttribute("role", "status");
start.after(cameraNote);
start.removeAttribute("aria-controls");
start.removeAttribute("aria-expanded");

let selectedIndex = 0;

function firstInGroup(categoryIndex, groupIndex) {
  return letters.findIndex(letter =>
    letter.categoryIndex === categoryIndex && letter.groupIndex === groupIndex);
}

function addChoice(container, label, selected, index, isLetter = false) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = isLetter
    ? "btn practice-letter"
    : selected ? "btn btn-primary" : "btn btn-outline-primary";
  button.setAttribute("aria-pressed", String(selected));

  if (isLetter) {
    const thumbnail = document.createElement("span");
    thumbnail.className = "practice-thumbnail";
    thumbnail.setAttribute("aria-hidden", "true");
    if (exampleImages[label]) {
      const preview = document.createElement("img");
      preview.alt = "";
      preview.addEventListener("error", () => preview.remove(), { once: true });
      preview.src = exampleImages[label];
      thumbnail.append(preview);
    }
    button.append(thumbnail);
  }

  button.append(label);
  button.addEventListener("click", () => {
    selectLetter(index);
    container.querySelector('[aria-pressed="true"]').focus();
  });
  container.append(button);
}

function showImage(character) {
  const path = exampleImages[character];
  image.hidden = !path;
  exampleNote.hidden = Boolean(path);
  if (path) {
    image.alt = `指文字「${character}」のお手本`;
    image.src = path;
  } else {
    image.removeAttribute("src");
  }
}

function selectLetter(index) {
  selectedIndex = index;
  const { character, categoryIndex, groupIndex, groupName, movement } = letters[index];
  const category = categories[categoryIndex];

  categoryList.replaceChildren();
  groupList.replaceChildren();
  letterList.replaceChildren();

  categories.forEach(({ name }, i) =>
    addChoice(categoryList, name, i === categoryIndex, i === categoryIndex ? index : firstInGroup(i, 0)));

  category.groups.forEach(([name], i) =>
    addChoice(groupList, name, i === groupIndex, i === groupIndex ? index : firstInGroup(categoryIndex, i)));

  letters.forEach((letter, i) => {
    if (letter.categoryIndex === categoryIndex && letter.groupIndex === groupIndex) {
      addChoice(letterList, letter.character, i === index, i, true);
    }
  });

  listTitle.textContent = `${groupName}の指文字`;
  currentCharacter.textContent = character;
  showImage(character);
  movementNote.textContent = movement;
  movementPanel.hidden = !movement;

  previous.disabled = groupIndex === 0;
  next.disabled = groupIndex === category.groups.length - 1;
  start.disabled = !cameraCharacters.includes(character);
  cameraNote.hidden = !start.disabled;
}

function moveGroup(offset) {
  const { categoryIndex, groupIndex } = letters[selectedIndex];
  const index = firstInGroup(categoryIndex, groupIndex + offset);
  if (index >= 0) selectLetter(index);
}

image.addEventListener("error", () => {
  image.hidden = true;
  exampleNote.hidden = false;
});

previous.addEventListener("click", () => moveGroup(-1));
next.addEventListener("click", () => moveGroup(1));

start.addEventListener("click", () => {
  const { character } = letters[selectedIndex];
  if (cameraCharacters.includes(character)) {
    window.location.assign(`/camera-test?target=${encodeURIComponent(character)}`);
  }
});

const requestedCharacter = new URLSearchParams(window.location.search).get("target");
const initialIndex = letters.findIndex(letter => letter.character === requestedCharacter);
selectLetter(initialIndex >= 0 ? initialIndex : 0);