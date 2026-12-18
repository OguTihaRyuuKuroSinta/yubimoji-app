const byId = id => document.getElementById(id);
const calendar = byId("record-calendar-days");
const monthLabel = byId("record-month");
const nextMonth = byId("record-next");
const dayDetail = byId("record-day-detail");
const celebration = byId("record-celebration");

const todayParts = Object.fromEntries(
  new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date()).map(part => [part.type, part.value])
);

const thisYear = Number(todayParts.year);
const thisMonth = Number(todayParts.month) - 1;
const thisDay = Number(todayParts.day);
const kanaRows = [
  ["あ行", "あいうえお"], ["か行", "かきくけこ"], ["さ行", "さしすせそ"],
  ["た行", "たちつてと"], ["な行", "なにぬねの"], ["は行", "はひふへほ"],
  ["ま行", "まみむめも"], ["や行", "やゆよ"], ["ら行", "らりるれろ"],
  ["わ行", "わをん"]
];

const kana = kanaRows.map(([, letters]) => letters).join("");

function dateKey(date) {
  return date.toISOString().slice(0, 10);
}

function daysBeforeToday(days) {
  return dateKey(new Date(Date.UTC(thisYear, thisMonth, thisDay - days)));
}

const todayKey = daysBeforeToday(0);
const sampleActivity = [
  [0, 22, 15], [2, 7, 0], [4, 8, 12], [8, 21, 14], [13, 0, 16]
];
const olderActivity = Array.from({ length: 24 }, (_, index) => [40 + index * 2, 50, 25]);

// 仮データ / DB連携：このオブジェクトをログイン中のユーザーのデータに差し替える。
// activityByDate の単位は分。pendingBadgeIds には、まだお祝いを表示していない獲得IDを入れる。
const recordData = {
  sample: true,
  loginDates: [
    ...sampleActivity.map(([day]) => day),
    ...olderActivity.map(([day]) => day),
    1, 3, 7, 10, 12, 15, 41, 43, 45
  ].map(daysBeforeToday),
  activityByDate: Object.fromEntries(
    [...sampleActivity, ...olderActivity].map(([day, practice, test]) =>
      [daysBeforeToday(day), { practice, test }]
    )
  ),
  correctKana: [..."あいうえおかきくけこさしすせそたちつてとなにぬ"],
  correctWords: 38,
  longestLoginStreak: 7,
  perfectTestCounts: [5, 10],
  earnedBadgeIds: [],
  pendingBadgeIds: ["time-1800", "perfect-5"]
};

const loginDates = new Set(recordData.loginDates);
const earnedIds = new Set(recordData.earnedBadgeIds);
const knownKana = new Set(recordData.correctKana.filter(character => kana.includes(character)));
const minutesPlayed = Object.values(recordData.activityByDate)
  .reduce((total, day) => total + day.practice + day.test, 0);

let shownMonth = new Date(Date.UTC(thisYear, thisMonth, 1));
let activeDay = null;
let queue = [];
let persistCelebrations = false;

function streakBadges() {
  const tiers = ["white", "silver", "gold"];
  return [3, 7, 30].map((days, index) => ({
    id: `streak-${days}`,
    tier: tiers[index],
    label: `${days}日`,
    name: `${days}日連続ログイン`,
    condition: `連続で${days}日ログインする`,
    reached: recordData.longestLoginStreak >= days
  }));
}

const groups = [
  { name: "五十音の上達", symbol: "あ", featured: true, badges: [
    { id: "kana-1", tier: "white", label: "1文字", name: "はじめの一歩", condition: "清音で初めて１文字正解する", reached: knownKana.size >= 1 },
    { id: "kana-23", tier: "silver", label: "23文字", name: "折り返し", condition: "清音46文字のうち、23文字で一度以上正解する", reached: knownKana.size >= 23 },
    { id: "kana-46", tier: "gold", label: "46文字", name: "五十音マスター", condition: "清音46文字すべてで一度以上正解する", reached: knownKana.size === 46 }
  ] },
  { name: "連続ログイン", symbol: "火", badges: streakBadges() },
  { name: "プレイ時間", symbol: "⏱", badges: [
    [10, "10分", "white", "白の時計"],
    [30, "30分", "bronze", "銅の時計"],
    [60, "1時間", "silver", "銀の時計"],
    [600, "10時間", "gold", "金の時計"],
    [1800, "30時間", "diamond", "ダイヤの時計"]
  ].map(([minutes, label, tier, name]) => ({
    id: `time-${minutes}`,
    tier,
    label,
    name,
    condition: `累計プレイ時間が${label}に到達する`,
    reached: minutesPlayed >= minutes
  })) },
  { name: "単語テストの累計正解", symbol: "◎", badges: [1, 30, 50, 100, 300].map((count, index) => ({
    id: `words-${count}`,
    tier: ["white", "bronze", "silver", "gold", "diamond"][index],
    label: `${count}問`,
    name: `累計${count}問正解`,
    condition: `単語テストで累計${count}問正解する`,
    reached: recordData.correctWords >= count
  })) },
  { name: "満点クリア", symbol: "🏆", perfect: true, badges: [5, 10, 20, 30].map(count => ({
    id: `perfect-${count}`,
    tier: count === 30 ? "diamond" : "gold",
    label: `${count}問`,
    name: `${count}問満点`,
    condition: `${count}問コースで全問正解する`,
    reached: recordData.perfectTestCounts.includes(count)
  })) }
];

for (const group of groups) {
  for (const badge of group.badges) {
    badge.earned = earnedIds.has(badge.id) || badge.reached;
    badge.symbol = group.symbol;
    badge.perfect = group.perfect;
  }
}

const allBadges = groups.flatMap(group => group.badges);
const sampleSeenKey = "yubimoji-record-sample-badges-v2";

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function timeText(minutes) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (!hours) return `${remainder}分`;
  return remainder ? `${hours}時間${remainder}分` : `${hours}時間`;
}

function loginStreak() {
  let day = loginDates.has(todayKey) ? 0 : 1;
  let streak = 0;

  while (loginDates.has(daysBeforeToday(day))) {
    streak++;
    day++;
  }

  return streak;
}

function renderSummary() {
  byId("record-data-status").hidden = !recordData.sample;
  byId("record-streak").textContent = loginStreak();
  byId("record-total-logins").textContent = loginDates.size;
  byId("record-play-time").replaceChildren(
    element("strong", "", timeText(minutesPlayed))
  );

  const earnedCount = allBadges.filter(badge => badge.earned).length;
  byId("record-badge-count").textContent = earnedCount;
  byId("record-badge-total").textContent = `${earnedCount} / ${allBadges.length} 個獲得`;
}

function selectDay(button, label, activity) {
  activeDay?.setAttribute("aria-pressed", "false");
  activeDay = button;
  button.setAttribute("aria-pressed", "true");

  dayDetail.replaceChildren(
    element("strong", "", `${label}の学習時間　${timeText(activity.practice + activity.test)}`),
    element("p", "", `五十音練習 ${timeText(activity.practice)} ／ 単語テスト ${timeText(activity.test)}`)
  );

  dayDetail.hidden = false;
  dayDetail.classList.remove("is-new");
  requestAnimationFrame(() => dayDetail.classList.add("is-new"));
}

function renderCalendar() {
  const year = shownMonth.getUTCFullYear();
  const month = shownMonth.getUTCMonth();
  const offset = (shownMonth.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

  monthLabel.textContent = `${year}年 ${month + 1}月`;
  nextMonth.disabled = year === thisYear && month === thisMonth;
  calendar.replaceChildren();
  dayDetail.hidden = true;
  activeDay = null;

  let activityCount = 0;
  for (let start = 0; start < days + offset; start += 7) {
    const row = element("tr");

    for (let column = 0; column < 7; column++) {
      const day = start + column + 1 - offset;
      const cell = element("td");
      row.append(cell);

      if (day < 1 || day > days) {
        cell.className = "record-empty";
        continue;
      }

      const key = dateKey(new Date(Date.UTC(year, month, day)));
      if (key === todayKey) cell.classList.add("record-today");

      const activity = recordData.activityByDate[key];
      if (!activity) {
        cell.textContent = day;
        continue;
      }

      activityCount++;
      cell.classList.add("record-day-checked");
      const minutes = activity.practice + activity.test;
      const level = minutes < 10 ? 1 : minutes < 30 ? 2 : 3;
      const label = `${month + 1}月${day}日`;

      const button = element("button", `record-calendar-day record-intensity-${level}`, day);
      button.type = "button";
      button.setAttribute("aria-label", `${label}、学習時間${timeText(minutes)}`);
      button.setAttribute("aria-pressed", "false");

      const mark = element("span", "", "✓");
      mark.setAttribute("aria-hidden", "true");
      button.append(mark);
      cell.append(button);
      button.addEventListener("click", () => selectDay(button, label, activity));
    }

    calendar.append(row);
  }

  byId("record-month-count").textContent = `学習した日 ${activityCount}日`;
}

function createMedal(badge, celebrationMode = false) {
  const medal = element("span", `record-medal record-tier-${badge.tier}`);
  if (badge.perfect) medal.classList.add("record-medal-perfect");
  if (celebrationMode && (badge.perfect || ["gold", "diamond"].includes(badge.tier))) {
    medal.classList.add("record-shiny");
  }
  medal.setAttribute("aria-hidden", "true");
  medal.append(
    element("span", "record-medal-symbol", badge.symbol),
    element("small", "", badge.label)
  );
  return medal;
}

function renderMedal(badge) {
  const slot = element(
    "div",
    badge.earned ? "record-medal-slot" : "record-medal-slot record-medal-locked"
  );
  const button = element("button", "record-medal-button");
  const tooltip = element("span", "record-medal-tip", badge.condition);

  tooltip.id = `record-medal-tip-${badge.id}`;
  tooltip.setAttribute("role", "tooltip");
  button.type = "button";
  button.setAttribute("aria-label", `${badge.name}、${badge.earned ? "獲得済み" : "未獲得"}`);
  button.setAttribute("aria-describedby", tooltip.id);
  button.append(createMedal(badge), element("span", "", badge.earned ? "✓ 獲得" : "未獲得"));

  button.addEventListener("click", () => {
    const isOpen = slot.dataset.open === "true";
    byId("record-badges").querySelectorAll('[data-open="true"]').forEach(openSlot => {
      delete openSlot.dataset.open;
    });
    if (!isOpen) slot.dataset.open = "true";
  });

  button.addEventListener("blur", () => {
    delete slot.dataset.open;
  });

  button.addEventListener("keydown", event => {
    if (event.key === "Escape") delete slot.dataset.open;
  });

  slot.append(button, tooltip);
  return slot;
}

function renderKanaProgress(card) {
  const progress = element("progress");
  progress.max = kana.length;
  progress.value = knownKana.size;
  progress.setAttribute("aria-label", `清音 ${knownKana.size} / ${kana.length}文字`);

  const details = element("details", "record-kana-details");
  const rows = element("ul");

  for (const [name, letters] of kanaRows) {
    const correct = [...letters].filter(character => knownKana.has(character)).length;
    rows.append(element("li", "", `${name} ${correct}/${letters.length}`));
  }

  details.append(element("summary", "", "行ごとの進み具合"), rows);
  card.append(progress, details);
}

function renderBadges() {
  const container = byId("record-badges");

  for (const group of groups) {
    const column = element("div", group.featured ? "col-12" : "col-12 col-md-6");
    const card = element(
      "article",
      group.featured ? "record-collection record-collection-main" : "record-collection"
    );
    const title = element("h3", "", group.name);

    if (group.featured) {
      title.append(element("span", "", `${knownKana.size} / ${kana.length}文字`));
    }

    const medals = element("div", "record-medal-list");
    medals.append(...group.badges.map(renderMedal));
    card.append(title, medals);

    if (group.featured) renderKanaProgress(card);

    column.append(card);
    container.append(column);
  }
}

function sampleSeen() {
  try {
    return new Set(JSON.parse(localStorage.getItem(sampleSeenKey) || "[]"));
  } catch {
    return new Set();
  }
}

function acknowledgeBadge(badge) {
  // DB連携時は、閲覧確認をユーザーごとに保存する。
  if (!badge || !persistCelebrations || !recordData.sample) return;

  const seen = sampleSeen();
  seen.add(badge.id);

  try {
    localStorage.setItem(sampleSeenKey, JSON.stringify([...seen]));
  } catch {
    // ブラウザが保存を禁止していても、表示や操作は続ける。
  }
}

function showCelebration() {
  const badge = queue[0];
  byId("record-celebration-medal").replaceChildren(createMedal(badge, true));
  byId("record-celebration-name").textContent = `${badge.name}を獲得！`;
  byId("record-celebration-condition").textContent = badge.condition;
  byId("record-celebration-count").textContent = queue.length > 1
    ? `未確認のお祝い 残り${queue.length}件`
    : "";
  byId("record-celebration-next").hidden = queue.length === 1;
}

function openCelebrations(ids, persist) {
  queue = ids.map(id => allBadges.find(badge => badge.id === id && badge.earned)).filter(Boolean);
  if (!queue.length) return;

  persistCelebrations = persist;
  showCelebration();
  celebration.showModal();
}

function moveMonth(offset) {
  shownMonth = new Date(Date.UTC(shownMonth.getUTCFullYear(), shownMonth.getUTCMonth() + offset, 1));
  renderCalendar();
}

byId("record-prev").addEventListener("click", () => moveMonth(-1));
nextMonth.addEventListener("click", () => moveMonth(1));
byId("record-celebration-close").addEventListener("click", () => celebration.close());

byId("record-celebration-next").addEventListener("click", () => {
  acknowledgeBadge(queue.shift());
  showCelebration();
  if (queue.length === 1) byId("record-celebration-close").focus();
});

celebration.addEventListener("close", () => {
  acknowledgeBadge(queue[0]);
  queue = [];
});

byId("record-replay").addEventListener("click", () => {
  openCelebrations(recordData.pendingBadgeIds, false);
});

renderSummary();
renderCalendar();
renderBadges();

const seen = recordData.sample ? sampleSeen() : new Set();
openCelebrations(recordData.pendingBadgeIds.filter(id => !seen.has(id)), true);