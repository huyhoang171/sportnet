const fs = require('fs');
const path = require('path');

const base = path.resolve(__dirname, '..', 'data');
const schedulePath = path.join(base, 'scheduleData.json');
const detailPath = path.join(base, 'matchDetailData.json');

function readJSON(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }
function writeJSON(p, obj) { fs.writeFileSync(p, JSON.stringify(obj, null, 2), 'utf8'); }

function dateRange(startIso, endIso) {
  const dates = [];
  let cur = new Date(startIso + 'T00:00:00');
  const end = new Date(endIso + 'T00:00:00');
  while (cur <= end) {
    dates.push(cur.toISOString().slice(0,10));
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
}

const domesticTeams = [
  'Hanoi Buffaloes',
  'Saigon Heat',
  'Cantho Catfish',
  'Thang Long Warriors',
  'Danang Dragons',
];
const intlTeams = [
  'Los Angeles Lakers',
  'Boston Celtics',
  'Golden State Warriors',
  'Milwaukee Bucks',
  'Toronto Raptors',
];

const START = '2025-09-10';
const END = '2025-09-30';

try {
  const schedule = readJSON(schedulePath);
  const details = readJSON(detailPath);
  const dates = dateRange(START, END);
  let addedGroups = 0;
  let addedDetails = 0;

  function pairFor(arr, idx, offset) {
    const a = arr[(idx*2 + offset) % arr.length];
    const b = arr[(idx*2 + offset + 1) % arr.length];
    return [a, b];
  }

  dates.forEach((dateIso, dayIdx) => {
    // 2 domestic
    for (let i=0;i<2;i++) {
      const [h,a] = pairFor(domesticTeams, dayIdx, i);
      const id = `match-${dateIso.slice(8,10)}${dateIso.slice(5,7)}-br-dom-${Date.now().toString(36).slice(-5)}${Math.floor(Math.random()*90+10)}`;
      const group = {
        date: dateIso,
        type: 'Trong nước',
        matches: [{
          league: 'VBA',
          time: '19:00',
          home: { name: h, logo: '' },
          away: { name: a, logo: '' },
          score: '90 - 85',
          status: 'Đã kết thúc',
          stadium: 'Basketball Arena',
          channel: '',
          id,
          sport: 'Bóng rổ',
          type: 'Trong nước',
        }]
      };
      schedule.MATCHES.unshift(group);
      addedGroups++;
      if (!details[id]) {
        details[id] = {
          id,
          date: dateIso,
          league: 'VBA',
          time: '19:00',
          status: 'Đã kết thúc',
          score: '90 - 85',
          stadium: 'Basketball Arena',
          channel: '',
          home: { name: h },
          away: { name: a },
          liveUpdates: [],
          events: [],
          stats: {},
          sport: 'Bóng rổ',
          type: 'Trong nước',
        };
        addedDetails++;
      }
    }

    // 2 international
    for (let i=0;i<2;i++) {
      const [h,a] = pairFor(intlTeams, dayIdx, i);
      const id = `match-${dateIso.slice(8,10)}${dateIso.slice(5,7)}-br-int-${Date.now().toString(36).slice(-5)}${Math.floor(Math.random()*90+10)}`;
      const group = {
        date: dateIso,
        type: 'Quốc tế',
        matches: [{
          league: 'NBA',
          time: '21:00',
          home: { name: h, logo: '' },
          away: { name: a, logo: '' },
          score: '110 - 102',
          status: 'Đã kết thúc',
          stadium: 'Intl Basketball Arena',
          channel: '',
          id,
          sport: 'Bóng rổ',
          type: 'Quốc tế',
        }]
      };
      schedule.MATCHES.unshift(group);
      addedGroups++;
      if (!details[id]) {
        details[id] = {
          id,
          date: dateIso,
          league: 'NBA',
          time: '21:00',
          status: 'Đã kết thúc',
          score: '110 - 102',
          stadium: 'Intl Basketball Arena',
          channel: '',
          home: { name: h },
          away: { name: a },
          liveUpdates: [],
          events: [],
          stats: {},
          sport: 'Bóng rổ',
          type: 'Quốc tế',
        };
        addedDetails++;
      }
    }
  });

  writeJSON(schedulePath, schedule);
  writeJSON(detailPath, details);

  console.log('Dates processed:', dates.length);
  console.log('Added schedule groups:', addedGroups);
  console.log('Added detail entries:', addedDetails);
  console.log('Files written:', schedulePath, detailPath);
} catch (err) {
  console.error('Error:', err && err.message);
  process.exit(1);
}
