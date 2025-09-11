const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const schedulePath = path.join(root, 'data', 'scheduleData.json');
const detailPath = path.join(root, 'data', 'matchDetailData.json');

function loadJSON(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function saveJSON(p, obj) {
  fs.writeFileSync(p, JSON.stringify(obj, null, 2), 'utf8');
}

const schedule = loadJSON(schedulePath);
const details = loadJSON(detailPath);

const defaultTemplate = details['_default'] || {
  league: 'Unknown League',
  round: 'Chưa xác định',
  dateLabel: 'Chưa có',
  stadium: 'Chưa có thông tin sân',
  home: { name: 'Home', logo: '' },
  away: { name: 'Away', logo: '' },
  score: 'VS',
  status: 'Sắp diễn ra',
  channel: 'Chưa có',
  liveUpdates: [],
  referee: 'Chưa có',
  weather: 'Không có dữ liệu',
  attendance: '0',
  stadiumInfo: 'Chưa có thông tin',
  stats: {},
  events: [],
  lineups: { home: [], away: [] },
  comments: []
};

let added = 0;

for (const group of schedule.MATCHES || []) {
  for (const m of group.matches || []) {
    const id = m.id;
    if (!id) continue;
    if (details.hasOwnProperty(id)) continue; // already present

    const dateLabel = (group.date || '') + (m.time ? (' | ' + m.time) : '');

    details[id] = Object.assign({}, defaultTemplate, {
      league: m.league || group.type || defaultTemplate.league,
      round: defaultTemplate.round,
      dateLabel,
      stadium: m.stadium || defaultTemplate.stadium,
      home: m.home || defaultTemplate.home,
      away: m.away || defaultTemplate.away,
      score: m.score || defaultTemplate.score,
      status: m.status || defaultTemplate.status,
      channel: m.channel || defaultTemplate.channel,
      liveUpdates: m.liveUpdates || [],
      referee: defaultTemplate.referee,
      weather: defaultTemplate.weather,
      attendance: defaultTemplate.attendance,
      stadiumInfo: m.stadium || defaultTemplate.stadiumInfo,
      stats: m.stats || {},
      events: m.events || [],
      lineups: { home: [], away: [] },
      comments: []
    });

    added++;
  }
}

if (added > 0) {
  saveJSON(detailPath, details);
  console.log(`Added ${added} missing match detail entries to ${detailPath}`);
} else {
  console.log('No missing match detail entries found.');
}
