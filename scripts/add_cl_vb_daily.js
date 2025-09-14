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

const badmintonDomestic = [
  'Nguyễn Tiến Minh',
  'Vũ Thị Trang',
  'Lê Thu Huyền',
  'Phạm Đăng Khoa',
  'Trần Thanh Hải',
];
const badmintonInternational = [
  'Kento Momota',
  'Viktor Axelsen',
  'Tai Tzu Ying',
  'Chen Long',
  'Carolina Marin',
];

const volleyDomestic = [
  'VTV Bình Điền Long An',
  'Bộ Tư lệnh Thông tin',
  'Becamex Bình Dương',
  'Thể Công',
  'Tràng An Ninh Bình',
];
const volleyInternational = [
  'Trentino Volley',
  'Zenit Kazan',
  'Skra Bełchatów',
  'Sada Cruzeiro',
  'Fenerbahce SK',
];

const SPORTS = [
  { name: 'Cầu lông', code: 'cl', domesticTeams: badmintonDomestic, intlTeams: badmintonInternational },
  { name: 'Bóng chuyền', code: 'vb', domesticTeams: volleyDomestic, intlTeams: volleyInternational },
];

const START = '2025-09-10';
const END = '2025-09-30';

try {
  const schedule = readJSON(schedulePath);
  const details = readJSON(detailPath);

  const dates = dateRange(START, END);
  let addedGroups = 0;
  let addedDetails = 0;

  // helper to pick non-repeating pairs
  function pickPair(arr, dayIndex, offset) {
    const a = arr[(dayIndex * 2 + offset) % arr.length];
    const b = arr[(dayIndex * 2 + offset + 1) % arr.length];
    return [a, b];
  }

  dates.forEach((dateIso, dayIdx) => {
    SPORTS.forEach((sport) => {
      // For each sport, create 2 domestic and 2 international matches (each as separate group)
      for (const [type, teamsArr, time] of [
        ['Trong nước', sport.domesticTeams, '19:00'],
        ['Trong nước', sport.domesticTeams, '19:00'],
        ['Quốc tế', sport.intlTeams, '21:00'],
        ['Quốc tế', sport.intlTeams, '21:00'],
      ]) {
        const pair = pickPair(teamsArr, dayIdx, Math.floor(Math.random() * 3));
        const home = { name: pair[0], logo: '' };
        const away = { name: pair[1], logo: '' };
        const day = dateIso.slice(8,10);
        const month = dateIso.slice(5,7);
        // make id unique: match-<dd><mm>-<sportcode>-<typecode>-<timestamp/random>
        const typeCode = type === 'Trong nước' ? 'dom' : 'int';
        const unique = Date.now().toString(36).slice(-5) + Math.floor(Math.random()*90+10);
        const id = `match-${day}${month}-${sport.code}-${typeCode}-${unique}`;

        // create group with single match
        const group = {
          date: dateIso,
          type: type,
          matches: [
            {
              league: `${sport.name} - Trận ${type === 'Trong nước' ? 'trong nước' : 'quốc tế'}`,
              time: time,
              home: home,
              away: away,
              score: '2 - 0',
              status: 'Đã kết thúc',
              stadium: `${sport.name} Stadium`,
              channel: '',
              id: id,
              sport: sport.name,
              type: type,
            },
          ],
        };

        // push to schedule
        schedule.MATCHES.unshift(group); // add to front to prioritize recent
        addedGroups++;

        // add detail entry
        if (!details[id]) {
          details[id] = {
            id: id,
            date: dateIso,
            league: group.matches[0].league,
            time: time,
            status: 'Đã kết thúc',
            score: group.matches[0].score,
            stadium: group.matches[0].stadium,
            channel: '',
            home: { name: home.name },
            away: { name: away.name },
            liveUpdates: [],
            events: [],
            stats: {},
            sport: sport.name,
            type: type,
          };
          addedDetails++;
        }
      }
    });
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
