const fs = require('fs');
const path = require('path');

const scheduleFile = path.join(__dirname, '..', 'data', 'scheduleData.json');
const detailsFile = path.join(__dirname, '..', 'data', 'matchDetailData.json');

const schedule = JSON.parse(fs.readFileSync(scheduleFile, 'utf8'));
const details = JSON.parse(fs.readFileSync(detailsFile, 'utf8'));

function randInt(min, max) { return Math.floor(Math.random()*(max-min+1))+min; }

function genFootballScore() {
  const a = randInt(0,4);
  const b = randInt(0,4);
  return `${a} - ${b}`;
}
function genVolleyballScore() {
  // best of 5
  const a = randInt(0,3);
  const b = a === 3 ? randInt(0,2) : (3 - a === 0 ?  randInt(0,2) : randInt(0,3));
  return `${a} - ${b}`;
}
function genBadmintonScore() {
  // best of 3
  const a = randInt(0,2);
  const b = a === 2 ? randInt(0,1) : (2 - a === 0 ? randInt(0,1) : randInt(0,2));
  return `${a} - ${b}`;
}
function genTennisScore() {
  const a = randInt(0,3);
  const b = a === 3 ? randInt(0,2) : (3 - a === 0 ? randInt(0,2) : randInt(0,3));
  return `${a} - ${b}`;
}
function genBasketballScore() {
  const a = randInt(80,120);
  const b = Math.max(60, a + randInt(-12,12));
  return `${a} - ${b}`;
}

let updated = 0;
Object.keys(details).forEach((id) => {
  if (id === '_default') return;
  const m = details[id];
  if (!m || typeof m !== 'object') return;
  if (m.status !== 'Đã kết thúc') return;

  // find schedule match for more context
  let sched = null;
  for (const g of schedule.MATCHES) {
    const found = (g.matches || []).find((x) => x.id === id);
    if (found) { sched = { group: g, match: found }; break; }
  }

  // infer sport
  const league = (m.league || '').toLowerCase();
  let sport = 'football';
  if (/volley|v\.league volley|v\.league volley|vleague volley|vleague volley|bóng chuyền|vc/i.test(m.league || '') || id.includes('-vc-')) sport = 'volleyball';
  else if (/cầu lông|badminton|bwf|bd/i.test(m.league || '') || id.includes('-bd-')) sport = 'badminton';
  else if (/tennis|atp|wta|davis|laver|ten/i.test(m.league || '') || id.includes('-ten-')) sport = 'tennis';
  else if (/basket|nba|vba|cba|br/i.test(m.league || '') || id.includes('-br-')) sport = 'basketball';

  // score
  if (!m.score || m.score === 'VS') {
    if (sport === 'volleyball') m.score = genVolleyballScore();
    else if (sport === 'badminton') m.score = genBadmintonScore();
    else if (sport === 'tennis') m.score = genTennisScore();
    else if (sport === 'basketball') m.score = genBasketballScore();
    else m.score = genFootballScore();
  }

  // referee
  if (!m.referee || m.referee === 'Chưa có') {
    m.referee = `Ref ${String(id).slice(-3).toUpperCase()}`;
  }

  // attendance
  if (!m.attendance || m.attendance === '0') {
    m.attendance = String(randInt(1000, 30000));
  }

  // stadiumInfo
  if (!m.stadiumInfo || m.stadiumInfo === 'Chưa có thông tin') {
    m.stadiumInfo = m.stadium || (sched && sched.group && sched.group.type) || 'Chưa có thông tin';
  }

  // stats & events generation for football-like matches
  if (!m.stats || Object.keys(m.stats || {}).length === 0) {
    if (sport === 'basketball') {
      m.stats = { points: m.score };
    } else if (sport === 'volleyball') {
      m.stats = { sets: m.score };
    } else if (sport === 'badminton' || sport === 'tennis') {
      m.stats = { sets: m.score };
    } else {
      // football-like
      const parts = m.score.split('-').map(s => parseInt((s||'0').trim(),10)||0);
      const possA = randInt(40,65);
      const possB = 100 - possA;
      m.stats = { possession: `${possA}% - ${possB}%`, shotsOnTarget: `${randInt(1,12)}/${randInt(5,20)} - ${randInt(0,10)}/${randInt(5,18)}` };
      // events
      if (!m.events || m.events.length === 0) {
        const goals = [];
        const totalGoals = parts[0] + parts[1];
        for (let i=0;i<totalGoals;i++) {
          const side = i < parts[0] ? (m.home && m.home.name ? m.home.name : 'Home') : (m.away && m.away.name ? m.away.name : 'Away');
          const minute = randInt(1,90);
          goals.push(`Phút ${minute}: [${side}] Ghi bàn - Cầu thủ ${String(i+1)}`);
        }
        m.events = goals;
      }
    }
  }

  // lineups: if empty and home/away present generate simple lists depending on sport
  if (!m.lineups || (!m.lineups.home || m.lineups.home.length === 0) || (!m.lineups.away || m.lineups.away.length === 0)) {
    const makeLineup = (teamName, count) => {
      const arr = [];
      for (let i=1;i<=count;i++) arr.push(`${i}. ${teamName} Player ${i}`);
      return arr;
    };
    if (sport === 'basketball') {
      m.lineups = { home: makeLineup(m.home?.name || 'Home', 5), away: makeLineup(m.away?.name || 'Away', 5) };
    } else if (sport === 'volleyball') {
      m.lineups = { home: makeLineup(m.home?.name || 'Home', 6), away: makeLineup(m.away?.name || 'Away', 6) };
    } else {
      m.lineups = { home: makeLineup(m.home?.name || 'Home', 11), away: makeLineup(m.away?.name || 'Away', 11) };
    }
  }

  // ensure comments array exists
  if (!Array.isArray(m.comments)) m.comments = [];

  updated += 1;
});

fs.writeFileSync(detailsFile, JSON.stringify(details, null, 2), 'utf8');
console.log(`Enriched ${updated} finished match detail entries in ${detailsFile}`);
