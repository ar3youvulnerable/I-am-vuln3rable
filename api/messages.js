// Vercel serverless function: shared message feed stored in Upstash Redis.
// Needs the Upstash Redis integration connected to the project (Vercel -> Storage).
const U = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const T = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

async function r(cmds){
  const res = await fetch(U + "/pipeline", {
    method: "POST",
    headers: { Authorization: "Bearer " + T, "Content-Type": "application/json" },
    body: JSON.stringify(cmds)
  });
  if(!res.ok) throw new Error("redis");
  return (await res.json()).map(x => x.result);
}
const norm = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const clip = (s, n) => String(s == null ? "" : s).trim().slice(0, n);
const HOSTS = ["open.spotify.com", "youtu.be", "youtube.com", "music.youtube.com"];
const THEMES = ["black", "white", "pink", "lavender", "sky", "mint", "peach", "christmas"];
const okTheme = t => THEMES.includes(t) ? t : "black";   // unknown or missing = original black
function okLink(l){            // "" = none, null = invalid
  if(!l) return "";
  try{
    const u = new URL(l);
    const h = u.hostname.replace(/^www\./, "").replace(/^m\./, "");
    return /^https?:$/.test(u.protocol) && HOSTS.includes(h) ? l : null;
  }catch(e){ return null; }
}
const pub = (m, rd, lk) => ({ id: m.id, from: m.anon ? "" : m.from, to: m.to, anon: m.anon, link: m.link, msg: m.msg, theme: okTheme(m.theme), ts: m.ts, reads: +rd || 0, likes: +lk || 0 });

async function load(){
  const [ids] = await r([["LRANGE", "ids", 0, 499]]);
  if(!ids || !ids.length) return [];
  const [js, rd, lk] = await r([["HMGET", "msgs", ...ids], ["HMGET", "reads", ...ids], ["HMGET", "likes", ...ids]]);
  return ids.map((id, i) => { try{ return { m: JSON.parse(js[i]), rd: rd[i], lk: lk[i] }; }catch(e){ return null; } }).filter(Boolean);
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if(!U || !T) return res.status(503).json({ error: "no-db" });
  try{
    if(req.method === "GET"){
      const { owner, id, q } = req.query;
      const all = await load();
      if(owner) return res.json(all.filter(x => x.m.owner === owner).map(x => ({ ...pub(x.m, x.rd, x.lk), private: !!x.m.private, archived: !!x.m.archived })));
      let list = all.filter(x => !x.m.private && !x.m.archived);
      if(id) list = list.filter(x => x.m.id === id);
      else if(q) list = list.filter(x => norm(x.m.to).includes(norm(q)));
      return res.json(list.slice(0, 100).map(x => pub(x.m, x.rd, x.lk)));
    }

    const b = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});

    if(req.method === "POST"){
      const ip = String(req.headers["x-forwarded-for"] || "x").split(",")[0].trim();
      const [ok] = await r([["SET", "rl:" + ip, "1", "EX", 10, "NX"]]);
      if(!ok) return res.status(429).json({ error: "slow" });
      const owner = clip(b.owner, 64), msg = clip(b.msg, 400), link = okLink(clip(b.link, 300)), from = clip(b.from, 30);
      if(!/^[a-f0-9]{16,64}$/.test(owner) || !msg || link === null) return res.status(400).json({ error: "bad" });
      const m = { id: Date.now() + "-" + Math.random().toString(36).slice(2, 7), from, to: clip(b.to, 30), anon: !!b.anon || !from, link, msg, theme: okTheme(b.theme), ts: Date.now(), owner };
      await r([["HSET", "msgs", m.id, JSON.stringify(m)], ["LPUSH", "ids", m.id], ["LTRIM", "ids", 0, 499]]);
      return res.status(201).json(pub(m, 0, 0));
    }

    if(req.method === "PATCH"){
      const id = clip(b.id, 40);
      const [js] = await r([["HGET", "msgs", id]]);
      if(!js) return res.status(404).json({ error: "none" });
      const m = JSON.parse(js);
      if(b.action === "read"){ await r([["HINCRBY", "reads", id, 1]]); return res.json({ ok: 1 }); }
      if(b.action === "like" || b.action === "unlike"){
        const [n] = await r([["HINCRBY", "likes", id, b.action === "like" ? 1 : -1]]);
        if(n < 0) await r([["HSET", "likes", id, 0]]);
        return res.json({ likes: Math.max(0, n) });
      }
      if(m.owner !== b.owner) return res.status(403).json({ error: "owner" });
      if(b.action === "archive") m.archived = !!b.value;
      else if(b.action === "private") m.private = !!b.value;
      else return res.status(400).json({ error: "bad" });
      await r([["HSET", "msgs", id, JSON.stringify(m)]]);
      return res.json({ ok: 1 });
    }

    res.status(405).end();
  }catch(e){
    res.status(500).json({ error: "server" });
  }
};