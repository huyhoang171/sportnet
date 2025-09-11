const fs = require('fs');
const path = require('path');

function detectSport(league, homeName, awayName) {
  const l = (league || '').toLowerCase();
  const h = (homeName || '').toLowerCase();
  const a = (awayName || '').toLowerCase();
  if (/nba|euroleague|eurocup|cba|vba|basketball|points/.test(l)) return 'Bóng rổ';
  if (/atp|wta|davis|laver|tennis/.test(l)) return 'Tennis';
  // fallback: if team names look like tennis single players (first last) use Tennis heuristic
  if (/(novak|djokovic|alcaraz|nadal|federer|djokov|serena|iga|sabalenka|medvedev|sinner|zverev)/.test(h + ' ' + a)) return 'Tennis';
  return 'Bóng đá';
}

function detectType(league, sport, homeName, awayName) {
  const l = (league || '').toLowerCase();
  // Domestic Vietnamese competitions
  if (/v[\.]?league|c\u00fap qu\u1ed1c gia|vba|v[\.]league 1|v[\.]league 2/.test(l)) return 'Trong nước';
  // If sport is Tennis or Basketball, many leagues are international by default (NBA, ATP, WTA, EuroLeague, etc.)
  if (sport === 'Tennis') return 'Quốc tế';
  if (sport === 'Bóng rổ') {
    if (/vba/.test(l)) return 'Trong nước';
    return 'Quốc tế';
  }
  // For football/other: assume international unless Vietnamese league
  return 'Quốc tế';
}

function processMatchDetail(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const data = JSON.parse(raw);
  Object.keys(data).forEach(key => {
    const entry = data[key];
    if (typeof entry === 'object' && entry !== null) {
      const league = entry.league || '';
      const homeName = (entry.home && entry.home.name) || (entry.home && entry.home.team) || '';
      const awayName = (entry.away && entry.away.name) || (entry.away && entry.away.team) || '';
      const sport = detectSport(league, homeName, awayName);
      const type = detectType(league, sport, homeName, awayName);
      // Only add if missing or different
      entry.sport = sport;
      entry.type = type;
    }
  });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  console.log('Updated', filePath);
}

function processSchedule(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const data = JSON.parse(raw);
  if (Array.isArray(data.MATCHES)) {
    data.MATCHES.forEach(group => {
      if (!group || !Array.isArray(group.matches)) return;
      // Determine sport from first match
      const first = group.matches[0] || {};
      const league = first.league || '';
      const homeName = (first.home && first.home.name) || '';
      const awayName = (first.away && first.away.name) || '';
      const sport = detectSport(league, homeName, awayName);
      // determine group type via league/sport
      const groupType = detectType(league, sport, homeName, awayName);
      // set group's type to standardized Trong nước or Quốc tế
      group.type = groupType;
      // add sport to every match
      group.matches.forEach(m => {
        m.sport = detectSport(m.league || league, (m.home&&m.home.name)||'', (m.away&&m.away.name)||'');
        // If match already had type (badly used), override with standardized
        m.type = detectType(m.league || league, m.sport, (m.home&&m.home.name)||'', (m.away&&m.away.name)||'');
      });
    });
  }
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
  console.log('Updated', filePath);
}

const base = path.join(__dirname, '..', 'data');
const matchDetailPath = path.join(base, 'matchDetailData.json');
const schedulePath = path.join(base, 'scheduleData.json');

processMatchDetail(matchDetailPath);
processSchedule(schedulePath);

console.log('All done');
