import { Redis } from "@upstash/redis";

// Vercel + Upstash crea estas variables al conectar la base de datos.
const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = url && token ? new Redis({ url, token }) : null;

const KEY = "regalos";
const CATEGORIAS = ["Ropa", "Calzado", "Tecnología", "Juguetes", "Libros", "Hogar", "Belleza", "Deportes", "Otro"];
const CON_TALLA = ["Ropa", "Calzado"];

function limpiar(valor, max) {
  return String(valor ?? "").trim().slice(0, max);
}

function urlValida(valor) {
  const v = limpiar(valor, 500);
  if (!v) return "";
  try {
    const u = new URL(v.startsWith("http") ? v : `https://${v}`);
    return u.protocol === "http:" || u.protocol === "https:" ? u.href : "";
  } catch {
    return "";
  }
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (!redis) {
    return res.status(500).json({
      error: "Falta conectar la base de datos (Upstash Redis) en Vercel.",
    });
  }

  try {
    if (req.method === "GET") {
      const data = (await redis.hgetall(KEY)) || {};
      const lista = Object.values(data)
        .map((v) => (typeof v === "string" ? JSON.parse(v) : v))
        .sort((a, b) => a.creado - b.creado);
      return res.status(200).json(lista);
    }

    if (req.method === "POST") {
      const b = req.body || {};
      const nombre = limpiar(b.nombre, 40);
      const regalo = limpiar(b.regalo, 120);
      const categoria = CATEGORIAS.includes(b.categoria) ? b.categoria : "Otro";
      const talla = CON_TALLA.includes(categoria) ? limpiar(b.talla, 20) : "";

      if (!nombre || !regalo) {
        return res.status(400).json({ error: "El nombre y el regalo son obligatorios." });
      }
      if (CON_TALLA.includes(categoria) && !talla) {
        return res.status(400).json({ error: "Indica la talla para ropa o calzado." });
      }

      const item = {
        id: crypto.randomUUID(),
        nombre,
        regalo,
        categoria,
        talla,
        color: limpiar(b.color, 40),
        link: urlValida(b.link),
        notas: limpiar(b.notas, 300),
        reservadoPor: "",
        creado: Date.now(),
      };
      await redis.hset(KEY, { [item.id]: JSON.stringify(item) });
      return res.status(201).json(item);
    }

    if (req.method === "PATCH") {
      // Reservar / liberar un regalo ("yo lo compro")
      const { id, reservadoPor } = req.body || {};
      const actual = await redis.hget(KEY, String(id));
      if (!actual) return res.status(404).json({ error: "Regalo no encontrado." });
      const item = typeof actual === "string" ? JSON.parse(actual) : actual;
      item.reservadoPor = limpiar(reservadoPor, 40);
      await redis.hset(KEY, { [item.id]: JSON.stringify(item) });
      return res.status(200).json(item);
    }

    if (req.method === "DELETE") {
      const id = String(req.query.id || "");
      if (!id) return res.status(400).json({ error: "Falta el id." });
      await redis.hdel(KEY, id);
      return res.status(200).json({ ok: true });
    }

    res.setHeader("Allow", "GET, POST, PATCH, DELETE");
    return res.status(405).json({ error: "Método no permitido." });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Error del servidor. Intenta de nuevo." });
  }
}
