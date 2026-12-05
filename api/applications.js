const store = require("../lib/store");
const apps = require("../lib/apps");
const { requireUser, getUserFromRequest } = require("../lib/auth");

// GET — все заявки для карты (без email владельцев)
// POST { application } — подать заявку (нужен вход)
// DELETE ?id= — удалить свою заявку (нужен вход)
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method === "GET") {
      const user = await getUserFromRequest(req).catch(() => null);
      const { rows, conflicts } = apps.withStatuses(await apps.readAll());
      return res.status(200).json({
        shared: store.shared,
        conflicts,
        apps: rows.map((r) => ({
          application: r.application, status: r.status, created_at: r.created_at,
          mine: Boolean(user) && r.owner === user.email,
        })),
      });
    }

    if (req.method === "POST") {
      const user = await requireUser(req, res);
      if (!user) return;
      let count = 0;
      try { count = await store.hit(`rl:apps:${apps.ownerKey(user.email)}`, 3600); } catch (e) { console.error("apps limit: " + e.message); }
      if (count > 30) return res.status(429).json({ error: "limit" });
      const row = await apps.create(req.body?.application, user.email);
      return res.status(201).json({ application: row.application, shared: store.shared });
    }

    if (req.method === "DELETE") {
      const user = await requireUser(req, res);
      if (!user) return;
      const id = Number(req.query?.id);
      if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: "id" });
      await apps.remove(id, user.email);
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: "method" });
  } catch (e) {
    if (!e.status) console.error("applications: " + e.message);
    return res.status(e.status || 500).json({ error: e.status ? e.message : "server" });
  }
};
