const fs = require('fs');
const path = require('path');

const base = path.join(__dirname, '..', 'data');
const matchDetailPath = path.join(base, 'matchDetailData.json');
const schedulePath = path.join(base, 'scheduleData.json');

const date = '2025-10-01';
const displayDate = '01/10/2025';

const sports = [
  { code: 'fd', name: 'Bóng đá' },
  { code: 'bd', name: 'Cầu lông' },
  { code: 'br', name: 'Bóng rổ' },
  { code: 'vb', name: 'Bóng chuyền' },
  { code: 'ten', name: 'Tennis' }
];

function makeId(d, code, t) {
  // d is YYYY-MM-DD -> DDMM
  const parts = d.split('-');
  const ddmm = parts[2] + parts[1];
  return `match-${ddmm}-${code}-${t}-1`; // t = dom | int
}

function addEntries() {
  const matchDetail = JSON.parse(fs.readFileSync(matchDetailPath, 'utf8'));
  const schedule = JSON.parse(fs.readFileSync(schedulePath, 'utf8'));

  // create MATCHES groups for the date: we will push two groups per sport (Trong nước and Quốc tế)
  const newGroups = [];

  sports.forEach(s => {
    // domestic
    const idDom = makeId(date, s.code, 'dom');
    const idInt = makeId(date, s.code, 'int');

    // prepare schedule group domestic
    const groupDom = {
      date,
      type: 'Trong nước',
      matches: [
        {
          league: `${s.name} - Trận trong nước`,
          time: '19:00',
          home: { name: `${s.name} Home`, logo: '' },
          away: { name: `${s.name} Away`, logo: '' },
          score: '1 - 0',
          status: 'Đã kết thúc',
          stadium: `${s.name} Stadium`,
          channel: '',
          id: idDom,
          sport: s.name,
          type: 'Trong nước'
        }
      ]
    };

    // schedule group international
    const groupInt = {
      date,
      type: 'Quốc tế',
      matches: [
        {
          league: `${s.name} - Trận quốc tế`,
          time: '21:00',
          home: { name: `${s.name} Intl Home`, logo: '' },
          away: { name: `${s.name} Intl Away`, logo: '' },
          score: '2 - 1',
          status: 'Đã kết thúc',
          stadium: `${s.name} Intl Stadium`,
          channel: '',
          id: idInt,
          sport: s.name,
          type: 'Quốc tế'
        }
      ]
    };

    newGroups.push(groupDom, groupInt);

    // prepare detailed entries
    matchDetail[idDom] = {
      league: `${s.name} - Trận trong nước`,
      round: 'Giao hữu',
      dateLabel: `${displayDate} | 19:00`,
      stadium: `${s.name} Stadium`,
      home: { name: `${s.name} Home`, logo: '' },
      away: { name: `${s.name} Away`, logo: '' },
      score: '1 - 0',
      status: 'Đã kết thúc',
      channel: '',
      liveUpdates: [],
      referee: '',
      weather: '',
      attendance: '',
      stadiumInfo: '',
      stats: {},
      events: [],
      lineups: { home: [], away: [] },
      comments: [],
      sport: s.name,
      type: 'Trong nước'
    };

    matchDetail[idInt] = {
      league: `${s.name} - Trận quốc tế`,
      round: 'Giao hữu quốc tế',
      dateLabel: `${displayDate} | 21:00`,
      stadium: `${s.name} Intl Stadium`,
      home: { name: `${s.name} Intl Home`, logo: '' },
      away: { name: `${s.name} Intl Away`, logo: '' },
      score: '2 - 1',
      status: 'Đã kết thúc',
      channel: '',
      liveUpdates: [],
      referee: '',
      weather: '',
      attendance: '',
      stadiumInfo: '',
      stats: {},
      events: [],
      lineups: { home: [], away: [] },
      comments: [],
      sport: s.name,
      type: 'Quốc tế'
    };
  });

  // Insert newGroups at front of MATCHES for visibility
  if (!Array.isArray(schedule.MATCHES)) schedule.MATCHES = [];
  schedule.MATCHES = newGroups.concat(schedule.MATCHES);

  fs.writeFileSync(matchDetailPath, JSON.stringify(matchDetail, null, 2), 'utf8');
  fs.writeFileSync(schedulePath, JSON.stringify(schedule, null, 2), 'utf8');

  console.log('Added groups and match details for', date);
}

addEntries();
