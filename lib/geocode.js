const geoCache = new Map();

async function geocodeKyzylorda(locationText, city = "Кызылорда") {
  if (!locationText || typeof locationText !== "string") return null;
  const targetCity = (city || "Кызылорда").trim();
  const cleanLoc = locationText.trim();
  const key = `${targetCity.toLowerCase()}|${cleanLoc.toLowerCase()}`;

  if (geoCache.has(key)) return geoCache.get(key);

  const params = new URLSearchParams({
    q: `${cleanLoc}, ${targetCity}, Казахстан`,
    format: "json",
    limit: "1",
    countrycodes: "kz",
    viewbox: "65.40,44.95,65.65,44.75",
    bounded: "1",
  });

  const res = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
    headers: { "User-Agent": "StreetWorks-Kyzylorda/1.0" },
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) return null;

  const data = await res.json();
  const coords = data[0]
    ? {
        lat: Number(data[0].lat),
        lon: Number(data[0].lon),
        precision: "street",
      }
    : null;

  geoCache.set(key, coords);
  return coords;
}

module.exports = { geocodeKyzylorda };
