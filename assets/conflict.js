// Поиск пересечений зон работ по месту и срокам
const R = 6371000;
const rad = (d) => (d * Math.PI) / 180;
function dist(a, b) {
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const hasCoords = (a) => a.coords && Number.isFinite(a.coords.lat) && Number.isFinite(a.coords.lon);

// null = даты неизвестны
function overlap(a, b) {
  if (!a.start_date || !a.end_date || !b.start_date || !b.end_date) return null;
  return a.start_date <= b.end_date && b.start_date <= a.end_date;
}

function evaluateConflicts(apps) {
  const statuses = {};
  const conflicts = [];
  const unlocated_ids = [];
  const rank = { no_conflicts_found: 0, unverified: 1, warning: 2, conflict: 3 };
  const bump = (id, st) => { if (rank[st] > rank[statuses[id].status]) statuses[id].status = st; };

  for (const a of apps) {
    statuses[a.id] = { status: a.needs_human_review ? "unverified" : "no_conflicts_found" };
    if (!hasCoords(a)) unlocated_ids.push(a.id);
  }
  for (let i = 0; i < apps.length; i++) {
    for (let j = i + 1; j < apps.length; j++) {
      const a = apps[i], b = apps[j];
      if (!hasCoords(a) || !hasCoords(b)) continue;
      const d = dist(a.coords, b.coords);
      const reach = (a.estimated_radius_m || 150) + (b.estimated_radius_m || 150);
      if (d > reach) continue;
      const o = overlap(a, b);
      if (o === false) continue;
      const status = o ? "conflict" : "warning";
      conflicts.push({ ids: [a.id, b.id], distance_m: Math.round(d), status });
      bump(a.id, status); bump(b.id, status);
    }
  }
  return { statuses, conflicts, unlocated_ids };
}

// Один файл для сервера (require) и браузера (<script>)
if (typeof module !== "undefined" && module.exports) module.exports = { evaluateConflicts };
