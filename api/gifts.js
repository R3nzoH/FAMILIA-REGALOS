import { Redis } from "@upstash/redis";
import { createClient } from "redis";

// Busca una variable por su nombre exacto o con un prefijo (ej: STORAGE_KV_REST_API_URL).
function buscarEnv(nombres) {
  const claves = Object.keys(process.env);
  for (const n of nombres) {
    const k = claves.find((c) => c === n) || claves.find((c) => c.endsWith(`_${n}`));
    if (k && process.env[k]) return process.env[k];
  }
  return "";
}

const restUrl = buscarEnv(["KV_REST_API_URL", "UPSTASH_REDIS_REST_URL"]);
const restToken = buscarEnv(["KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_TOKEN"]);
const redisUrl = buscarEnv(["REDIS_URL", "KV_URL"]);

const upstash = restUrl && restToken ? new Redis({ url: restUrl, token: restToken }) : null;
let tcp = null;

// Devuelve un "almacén" con las 4 operaciones que usa la API,
// usando Upstash (REST) o una conexión Redis normal (REDIS_URL).
async function almacen() {
  if (upstash) {
    return {
      hgetall: (k) => upstash.hgetall(k),
      hset: (k, f, v) => upstash.hset(k, { [f]: v }),
      hget: (k, f) => upstash.hget(k, f),
      hdel: (k, f) => upstash.hdel(k, f),
    };
  }
  if (redisUrl) {
    if (!tcp) {
      tcp = createClient({
        url: redisUrl,
        socket: {
          connectTimeout: 5000,
          // Reintenta pocas veces y luego falla, en vez de quedarse colgado.
          reconnectStrategy: (intentos) => (intentos >= 2 ? new Error("No se pudo conectar a Redis") : 300),
        },
      });
      tcp.on("error", (e) => console.error("Redis:", e.message));
    }
    if (!tcp.isOpen) {
      try {
        await tcp.connect();
      } catch (e) {
        tcp = null; // el próximo intento crea una conexión nueva
        throw e;
      }
    }
    return {
      hgetall: (k) => tcp.hGetAll(k),
      hset: (k, f, v) => tcp.hSet(k, f, v),
      hget: (k, f) => tcp.hGet(k, f),
      hdel: (k, f) => tcp.hDel(k, f),
    };
  }
  return null;
}

const leer = (v) => (typeof v === "string" ? JSON.parse(v) : v);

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

  try {
    const redis = await almacen();
    if (!redis) {
      // Solo nombres (nunca valores) para ayudar a diagnosticar.
      const vistas = Object.keys(process.env).filter((k) => /REDIS|KV_|UPSTASH/i.test(k));
      return res.status(500).json({
        error:
          "Falta conectar la base de datos (Upstash Redis) en Vercel. " +
          (vistas.length
            ? `Variables encontradas: ${vistas.join(", ")}.`
            : "No se encontró ninguna variable de base de datos: conecta la base al proyecto y haz Redeploy."),
      });
    }

    if (req.method === "GET") {
      const data = (await redis.hgetall(KEY)) || {};
      const lista = Object.values(data)
        .map(leer)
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
      await redis.hset(KEY, item.id, JSON.stringify(item));
      return res.status(201).json(item);
    }

    if (req.method === "PATCH") {
      // Reservar / liberar un regalo ("yo lo compro")
      const { id, reservadoPor } = req.body || {};
      const actual = await redis.hget(KEY, String(id));
      if (!actual) return res.status(404).json({ error: "Regalo no encontrado." });
      const item = leer(actual);
      item.reservadoPor = limpiar(reservadoPor, 40);
      await redis.hset(KEY, item.id, JSON.stringify(item));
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
