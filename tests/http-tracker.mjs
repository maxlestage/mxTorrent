// Tracker HTTP minimal (BEP 3, réponses compactes BEP 23), IPv4 : de quoi relier
// Transmission et la passerelle.
import http from "node:http";
const swarms = new Map(); // info_hash hex → Map("ip:port" → [ip, port])
// Les octets d'un paramètre : info_hash n'est pas du texte, URLSearchParams l'abîmerait.
const bytes = (query, name) => {
  const v = query.split("&").find((p) => p.startsWith(`${name}=`))?.slice(name.length + 1) ?? "";
  return Buffer.from(v.replace(/%([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))), "latin1");
};
const refuse = (reason) => Buffer.from(`d14:failure reason${reason.length}:${reason}e`, "latin1");
const announce = (query, ip) => {
  const params = new URLSearchParams(query);
  const hash = bytes(query, "info_hash"), port = Number(params.get("port")), left = params.get("left");
  if (hash.length !== 20 || !(port > 0 && port < 65536)) return refuse("invalid announce");
  const ih = hash.toString("hex"), me = `${ip}:${port}`;
  const sw = swarms.get(ih) || new Map(); swarms.set(ih, sw);
  const others = [...sw.entries()].filter(([k]) => k !== me).map(([, v]) => v);
  if (params.get("event") === "stopped") sw.delete(me);
  else if (left === "0") sw.set(me, [ip, port]); // seuls les partageurs sont gardés
  console.log(`annonce ${ih.slice(0, 8)} de ${me} (reste ${left}) → ${others.length} pairs`);
  const peers = Buffer.alloc(6 * others.length);
  others.forEach(([a, p], i) => { a.split(".").forEach((o, j) => peers.writeUInt8(+o, 6 * i + j)); peers.writeUInt16BE(p, 6 * i + 4); });
  return Buffer.concat([Buffer.from(`d8:completei${sw.size}e10:incompletei0e8:intervali60e5:peers${peers.length}:`), peers, Buffer.from("e")]);
};
http.createServer((req, res) => {
  const [path, query = ""] = req.url.split("?");
  if (path !== "/announce") return res.writeHead(404).end();
  const body = announce(query, req.socket.remoteAddress);
  res.writeHead(200, { "Content-Type": "text/plain", "Content-Length": body.length }).end(body);
}).listen(8970, "127.0.0.1", () => console.log("tracker HTTP sur 127.0.0.1:8970"));
