const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'data', 'matchDetailData.json');
const raw = fs.readFileSync(file, 'utf8');
const data = JSON.parse(raw);
let changed = 0;

Object.keys(data).forEach((id) => {
  if (id === '_default') return;
  const m = data[id];
  if (!m || typeof m !== 'object') return;

  const league = (m.league || '').toLowerCase();
  const isBadminton = /badminton|bwf|cầu lông|bd/i.test(m.league || id);
  const isTennis = /tennis|atp|wta|davis|laver|ten/i.test(m.league || id);
  // also check id patterns
  const idIsBD = /-bd-/.test(id);
  const idIsTEN = /-ten-/.test(id);

  if (isBadminton || isTennis || idIsBD || idIsTEN) {
    const homeName = (m.home && m.home.name) ? m.home.name : 'Home';
    const awayName = (m.away && m.away.name) ? m.away.name : 'Away';
    // set lineups to single-player arrays
    m.lineups = { home: [homeName], away: [awayName] };
    changed += 1;
  }
});

fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
console.log(`Updated ${changed} badminton/tennis lineups in ${file}`);
