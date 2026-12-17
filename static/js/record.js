const byId = id => document.getElementById(id);
const calendar = byId("record-calendar-days");
const monthLabel = byId("record-month");
const monthCount = byId("record-month-count");
const previousMonth = byId("record-prev");
const nextMonth = byId("record-next");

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
const today = new Date(Date.UTC(thisYear, thisMonth, thisDay));

function dateKey(date) {
  return date.toISOString().slice(0, 10);
}

function daysBeforeToday(days) {
  return dateKey(new Date(Date.UTC(thisYear, thisMonth, thisDay - days)));
}

// 仮データ / DB連携：実データが用意できたら、このオブジェクトを差し替える。
// loginDates はログイン済みで利用した日、studyDates は練習・テストをした日。
const recordData = {
  sample: true,
  loginDates: [
    0, 1, 2, 3, 4, 7, 8, 10, 12, 13, 15, 18, 20, 24, 27, 31, 34, 36
  ].map(daysBeforeToday),
  studyDates: [0, 2, 4, 8, 13, 18, 31, 36].map(daysBeforeToday),
  playMinutes: 68,
  correctKana: 23,
  correctWords: 8,
  longestLoginStreak: 5,
  perfectTests: 1,
  clearedReviews: 0,
  earnedBadges: ["first", "time", "perfect"]
};

const loginDates = new Set(recordData.loginDates);
const studyDates = new Set(recordData.studyDates);
const earnedBadges = new Set(recordData.earnedBadges);
let shownMonth = new Date(Date.UTC(thisYear, thisMonth, 1));

const badges = [
  { id: "first", icon: "⭐", name: "はじめの一歩", description: "五十音練習で初めて１文字正解", value: recordData.correctKana, goal: 1, unit: "文字" },
  { id: "streak", icon: "🔥", name: "コツコツ継続", description: "７日連続ログイン", value: recordData.longestLoginStreak, goal: 7, unit: "日" },
  { id: "time", icon: "⏱", name: "じっくり練習", description: "プレイ時間の累計が30分", value: recordData.playMinutes, goal: 30, unit: "分" },
  { id: "words", icon: "🎯", name: "単語チャレンジャー", description: "単語テストで累計10問正解", value: recordData.correctWords, goal: 10, unit: "問" },
  { id: "kana", icon: "👑", name: "五十音マスター", description: "清音46文字すべてで一度以上正解", value: recordData.correctKana, goal: 46, unit: "文字" },
  { id: "perfect", icon: "🏆", name: "満点クリア", description: "単語テストで初めて全問正解", value: recordData.perfectTests, goal: 1, unit: "回" },
  { id: "review", icon: "↻", name: "リベンジ成功", description: "飛ばした単語を復習で初めて正解", value: recordData.clearedReviews, goal: 1, unit: "問" }
];

function loginStreak() {
  let offset = loginDates.has(dateKey(today)) ? 0 : 1;
  let streak = 0;

  while (loginDates.has(daysBeforeToday(offset))) {
    streak++;
    offset++;
  }

  return streak;
}

function renderSummary() {
  byId("record-data-status").hidden = !recordData.sample;
  byId("record-streak").textContent = loginStreak();
  byId("record-total-logins").textContent = loginDates.size;

  const hours = Math.floor(recordData.playMinutes / 60);
  const minutes = recordData.playMinutes % 60;
  const playTime = document.createElement("strong");
  playTime.textContent = hours ? `${hours}時間${minutes}分` : `${minutes}分`;
  byId("record-play-time").replaceChildren(playTime);
}

function renderCalendar() {
  const year = shownMonth.getUTCFullYear();
  const month = shownMonth.getUTCMonth();
  const offset = (shownMonth.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

  monthLabel.textContent = `${year}年 ${month + 1}月`;
  nextMonth.disabled = year === thisYear && month === thisMonth;
  calendar.replaceChildren();

  let activityCount = 0;

  for (let start = 0; start < days + offset; start += 7) {
    const row = document.createElement("tr");

    for (let column = 0; column < 7; column++) {
      const day = start + column + 1 - offset;
      const cell = document.createElement("td");

      if (day < 1 || day > days) {
        cell.className = "record-empty";
      } else {
        const key = dateKey(new Date(Date.UTC(year, month, day)));
        cell.textContent = day;

        if (key === dateKey(today)) {
          cell.classList.add("record-today");
        }

        if (studyDates.has(key)) {
          activityCount++;
          cell.classList.add("record-day-checked");
          const mark = document.createElement("span");
          mark.setAttribute("role", "img");
          mark.setAttribute("aria-label", "学習済み");
          mark.textContent = "✓";
          cell.append(mark);
        }
      }

      row.append(cell);
    }

    calendar.append(row);
  }

  monthCount.textContent = `学習した日 ${activityCount}日`;
}

function badgeEarned(badge) {
  return earnedBadges.has(badge.id) || badge.value >= badge.goal;
}

function renderBadge(badge) {
  const earned = badgeEarned(badge);
  const column = document.createElement("div");
  column.className = "col-6 col-md-4";
  const card = document.createElement("article");
  card.className = earned ? "record-badge record-badge-earned" : "record-badge";

  const icon = document.createElement("span");
  icon.className = "record-badge-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = badge.icon;

  const title = document.createElement("h3");
  title.textContent = badge.name;

  const description = document.createElement("p");
  description.className = "record-badge-description";
  description.textContent = badge.description;

  const status = document.createElement("p");
  status.className = "record-badge-status";
  status.textContent = earned ? "✓ 獲得済み" : `あと ${badge.goal - badge.value}${badge.unit}`;

  card.append(icon, title, description);

  if (!earned) {
    const progress = document.createElement("progress");
    progress.max = badge.goal;
    progress.value = badge.value;
    progress.setAttribute(
      "aria-label",
      `${badge.name}の達成状況：${badge.value} / ${badge.goal}${badge.unit}`
    );
    card.append(progress);
  }

  card.append(status);
  column.append(card);
  return column;
}

function renderBadges() {
  const earned = badges.filter(badgeEarned).length;
  const sorted = [...badges].sort((a, b) => Number(badgeEarned(b)) - Number(badgeEarned(a)));

  byId("record-badge-count").textContent = earned;
  byId("record-badge-total").textContent = `${earned} / ${badges.length} 個獲得`;
  byId("record-badges").replaceChildren(...sorted.map(renderBadge));
}

function moveMonth(offset) {
  shownMonth = new Date(Date.UTC(shownMonth.getUTCFullYear(), shownMonth.getUTCMonth() + offset, 1));
  renderCalendar();
}

previousMonth.addEventListener("click", () => moveMonth(-1));
nextMonth.addEventListener("click", () => moveMonth(1));
renderSummary();
renderCalendar();
renderBadges();