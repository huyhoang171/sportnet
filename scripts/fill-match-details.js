const fs = require('fs');
const path = require('path');
const filePath = path.join(__dirname, '..', 'data', 'matchDetailData.json');
const raw = fs.readFileSync(filePath, 'utf8');
const data = JSON.parse(raw);

const referees = ['Nguyễn Văn An', 'Lê Hoàng', 'Trần Minh', 'Phạm Quốc', 'John Smith', 'Carlos Ruiz', 'Marco Rossi'];
const weathers = ['Nắng nhẹ', 'Nhiều mây', 'Mưa nhẹ', 'Mưa to', 'Trời se lạnh', 'Nhiệt độ vừa phải'];
const stadiumNotes = ['Mặt cỏ tự nhiên', 'Sân có mái che một phần', 'Sân mới tu sửa', 'Khán đài đông đúc', 'Thời tiết tốt cho bóng đá'];

function pick(arr, i) { return arr[i % arr.length]; }
// Use the detailed sample entry as a template when possible
const sampleKey = 'match-1009-vl1-1';
const sample = data[sampleKey] || null;

let i = 0;
for (const key of Object.keys(data)) {
  if (key === '_default') continue;
  const item = data[key];

  // Ensure basic fields
  if (!item.round || item.round === '-') item.round = sample && sample.round ? sample.round : 'Vòng loại';
  if (!item.referee || item.referee === '-') item.referee = pick(referees, i);
  if (!item.weather || item.weather === '-') item.weather = pick(weathers, i);
  if (!item.attendance || item.attendance === '-') {
    const base = 3000 + (i % 30) * 850;
    item.attendance = base.toString();
  }
  if (!item.stadiumInfo || item.stadiumInfo === '-') item.stadiumInfo = item.stadium || pick(stadiumNotes, i);

  // Stats in the richer format: "55% - 45%" and "7/12 - 5/9"
  if (!item.stats || Object.keys(item.stats).length === 0) {
    const homePoss = 44 + (i % 13);
    const awayPoss = 100 - homePoss;
    const homeShots = 3 + (i % 9);
    const awayShots = 2 + (i % 7);
    const homeShotsTotal = homeShots + (i % 3);
    const awayShotsTotal = awayShots + ((i + 1) % 4);
    item.stats = {
      possession: `${homePoss}% - ${awayPoss}%`,
      shotsOnTarget: `${homeShots}/${homeShotsTotal} - ${awayShots}/${awayShotsTotal}`
    };
  } else {
    if (!item.stats.possession || item.stats.possession === '-') {
      const homePoss = 44 + (i % 13);
      item.stats.possession = `${homePoss}% - ${100 - homePoss}%`;
    }
    if (!item.stats.shotsOnTarget || item.stats.shotsOnTarget === '-') {
      const homeShots = 3 + (i % 9);
      const awayShots = 2 + (i % 7);
      item.stats.shotsOnTarget = `${homeShots}/${homeShots + (i % 3)} - ${awayShots}/${awayShots + ((i + 1) % 4)}`;
    }
  }

  // liveUpdates, events, lineups, comments: if empty, fill with sample-like content using team names
  const homeName = item.home && item.home.name ? item.home.name : 'Home';
  const awayName = item.away && item.away.name ? item.away.name : 'Away';

  if (!Array.isArray(item.liveUpdates) || item.liveUpdates.length === 0) {
    item.liveUpdates = [
      `Phút ${10 + (i % 80)}: [${homeName}] Tình huống đáng chú ý - Cầu thủ X`,
      `Phút ${30 + (i % 50)}: [${awayName}] Phạt góc`,
    ];
  }

  if (!Array.isArray(item.events) || item.events.length === 0) {
    item.events = [
      `Phút ${5 + (i % 40)}: [${homeName}] Thẻ vàng - Cầu thủ A`,
      `Phút ${60 + (i % 30)}: [${awayName}] Bàn thắng - Cầu thủ B`
    ];
  }

  if (!item.lineups || !Array.isArray(item.lineups.home) || !Array.isArray(item.lineups.away) || (item.lineups.home.length === 0 && item.lineups.away.length === 0)) {
    item.lineups = {
      home: [`1. ${homeName} GK`, `2. ${homeName} DF`, `3. ${homeName} MF`],
      away: [`1. ${awayName} GK`, `2. ${awayName} DF`, `3. ${awayName} MF`]
    };
  }

  if (!Array.isArray(item.comments) || item.comments.length === 0) {
    item.comments = [`Người dùng ${i + 1}: Bình luận mẫu cho ${homeName} vs ${awayName}`];
  }

  // preserve sample fields where already rich; increment
  i++;
}

fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
console.log('matchDetailData.json updated. Entries processed:', i);
