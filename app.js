(() => {
  const API = "/api/gifts";
  const CATEGORIAS = [
    ["Ropa", "👕"], ["Calzado", "👟"], ["Tecnología", "🎧"], ["Juguetes", "🧸"],
    ["Libros", "📚"], ["Hogar", "🏠"], ["Belleza", "💄"], ["Deportes", "⚽"], ["Otro", "✨"],
  ];
  const ICONO = Object.fromEntries(CATEGORIAS);
  const TALLAS = {
    Ropa: ["XS", "S", "M", "L", "XL", "XXL", "4", "6", "8", "10", "12", "14", "16"],
    Calzado: ["34", "35", "36", "37", "38", "39", "40", "41", "42", "43", "44"],
  };
  const COLORES = ["#a3303f", "#1f5c46", "#c9973f", "#3c5a99", "#8b4a9c", "#d0613b", "#2f7f86", "#6b5b3e"];

  const $ = (id) => document.getElementById(id);
  const form = $("giftForm");
  const nombreInput = $("nombre");
  const tallaInput = $("talla");
  const tallaBox = $("tallaBox");

  let regalos = [];
  let categoria = "Ropa";
  let filtro = "Todos";

  // ---------- utilidades ----------
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
  const miNombre = () => nombreInput.value.trim() || localStorage.getItem("miNombre") || "";
  const esMio = (nombre) => miNombre() && norm(nombre) === norm(miNombre());
  const colorDe = (nombre) => {
    let h = 0;
    for (const c of norm(nombre)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return COLORES[h % COLORES.length];
  };

  let toastTimer;
  function toast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
  }

  async function api(method, body, query = "") {
    const res = await fetch(API + query, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Algo salió mal. Intenta de nuevo.");
    return data;
  }

  // ---------- formulario ----------
  function pintarCategorias() {
    $("categorias").innerHTML = CATEGORIAS.map(([c, i]) =>
      `<button type="button" class="chip" role="radio" aria-checked="${c === categoria}" data-cat="${c}">${i} ${c}</button>`
    ).join("");
    const conTalla = !!TALLAS[categoria];
    tallaBox.hidden = !conTalla;
    if (conTalla) {
      $("tallaLabel").textContent = categoria === "Calzado" ? "Talla de calzado *" : "Talla de ropa *";
      tallaInput.placeholder = categoria === "Calzado" ? "O escribe tu número (ej: 38.5)" : "O escribe tu talla (ej: 32, M/L)";
      pintarTallas();
    }
  }

  function pintarTallas() {
    const actual = tallaInput.value.trim().toUpperCase();
    $("tallaChips").innerHTML = TALLAS[categoria].map((t) =>
      `<button type="button" class="chip" role="radio" aria-checked="${t === actual}" data-talla="${t}">${t}</button>`
    ).join("");
  }

  $("categorias").addEventListener("click", (e) => {
    const b = e.target.closest("[data-cat]");
    if (!b) return;
    if (b.dataset.cat !== categoria) tallaInput.value = "";
    categoria = b.dataset.cat;
    pintarCategorias();
  });

  $("tallaChips").addEventListener("click", (e) => {
    const b = e.target.closest("[data-talla]");
    if (!b) return;
    tallaInput.value = b.dataset.talla;
    pintarTallas();
  });
  tallaInput.addEventListener("input", pintarTallas);

  nombreInput.value = localStorage.getItem("miNombre") || "";
  nombreInput.addEventListener("change", () => {
    localStorage.setItem("miNombre", nombreInput.value.trim());
    pintarListas();
  });

  function mostrarError(msg) {
    const el = $("formError");
    el.textContent = msg;
    el.hidden = !msg;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const datos = {
      nombre: nombreInput.value.trim(),
      regalo: $("regalo").value.trim(),
      categoria,
      talla: TALLAS[categoria] ? tallaInput.value.trim() : "",
      color: $("color").value.trim(),
      link: $("link").value.trim(),
      notas: $("notas").value.trim(),
    };
    if (!datos.nombre) { mostrarError("Escribe tu nombre."); nombreInput.focus(); return; }
    if (!datos.regalo) { mostrarError("Escribe qué regalo te gustaría."); $("regalo").focus(); return; }
    if (TALLAS[categoria] && !datos.talla) { mostrarError("Elige o escribe tu talla."); tallaInput.focus(); return; }
    mostrarError("");

    const btn = $("submitBtn");
    btn.disabled = true;
    btn.textContent = "Guardando…";
    try {
      const nuevo = await api("POST", datos);
      regalos.push(nuevo);
      localStorage.setItem("miNombre", datos.nombre);
      ["regalo", "color", "link", "notas", "talla"].forEach((id) => ($(id).value = ""));
      pintarCategorias();
      filtro = "Todos";
      pintarListas();
      toast("¡Regalo agregado a tu lista! 🎁");
    } catch (err) {
      mostrarError(err.message);
    } finally {
      btn.disabled = false;
      btn.textContent = "Agregar a mi lista";
    }
  });

  // ---------- listas ----------
  function pintarListas() {
    const grupos = new Map();
    for (const r of regalos) {
      const k = norm(r.nombre);
      if (!grupos.has(k)) grupos.set(k, { nombre: r.nombre, items: [] });
      grupos.get(k).items.push(r);
    }
    // Mi lista primero, luego orden alfabético
    const personas = [...grupos.values()].sort((a, b) =>
      (esMio(b.nombre) - esMio(a.nombre)) || a.nombre.localeCompare(b.nombre, "es"));

    $("count").textContent = regalos.length
      ? `${personas.length} ${personas.length === 1 ? "persona" : "personas"} · ${regalos.length} ${regalos.length === 1 ? "regalo" : "regalos"}`
      : "";

    if (filtro !== "Todos" && !grupos.has(filtro)) filtro = "Todos";
    $("filtros").innerHTML = personas.length > 1
      ? [["Todos", "Todos"], ...personas.map((p) => [norm(p.nombre), p.nombre])].map(([k, n]) =>
          `<button type="button" class="chip" aria-pressed="${k === filtro}" data-filtro="${esc(k)}">${esc(n)}</button>`).join("")
      : "";

    const visibles = filtro === "Todos" ? personas : personas.filter((p) => norm(p.nombre) === filtro);

    if (!visibles.length) {
      $("listas").innerHTML = `<p class="empty">Todavía no hay regalos.<br/>¡Sé el primero en agregar tu lista! 🎄</p>`;
      return;
    }

    $("listas").innerHTML = visibles.map((p) => {
      const mio = esMio(p.nombre);
      return `
      <article class="persona">
        <div class="persona-head">
          <div class="avatar" style="background:${colorDe(p.nombre)}">${esc(p.nombre.charAt(0).toUpperCase())}</div>
          <div>
            <h3>${esc(p.nombre)}${mio ? " (tú)" : ""}</h3>
            <small>${p.items.length} ${p.items.length === 1 ? "regalo" : "regalos"}</small>
          </div>
        </div>
        <ul class="items">${p.items.map((r) => pintarItem(r, mio)).join("")}</ul>
      </article>`;
    }).join("");
  }

  function pintarItem(r, mio) {
    // El dueño de la lista no ve quién le regala qué (¡es sorpresa!)
    const reservado = !mio && r.reservadoPor;
    const reservadoPorMi = reservado && norm(r.reservadoPor) === norm(miNombre());
    let acciones = "";
    if (mio) {
      acciones = `<span></span><button class="btn small borrar" data-borrar="${esc(r.id)}" aria-label="Eliminar ${esc(r.regalo)}">🗑️ Eliminar</button>`;
    } else if (reservadoPorMi) {
      acciones = `<span class="reserva-info">✅ Tú lo regalas</span><button class="btn small reservado" data-liberar="${esc(r.id)}">Cancelar</button>`;
    } else if (reservado) {
      acciones = `<span class="reserva-info">🎀 Ya lo regala ${esc(r.reservadoPor)}</span>`;
    } else {
      acciones = `<span></span><button class="btn small reservar" data-reservar="${esc(r.id)}">🎁 Yo lo regalo</button>`;
    }

    return `
    <li class="item${reservado ? " esta-reservado" : ""}">
      <div class="item-top">
        <span class="item-titulo">${ICONO[r.categoria] || "✨"} ${esc(r.regalo)}</span>
      </div>
      <div class="tags">
        <span class="tag">${esc(r.categoria)}</span>
        ${r.talla ? `<span class="tag talla">Talla ${esc(r.talla)}</span>` : ""}
        ${r.color ? `<span class="tag color">${esc(r.color)}</span>` : ""}
      </div>
      ${r.notas ? `<p class="item-notas">${esc(r.notas)}</p>` : ""}
      ${r.link ? `<a class="item-link" href="${esc(r.link)}" target="_blank" rel="noopener noreferrer">Ver producto ↗</a>` : ""}
      <div class="item-actions">${acciones}</div>
    </li>`;
  }

  $("filtros").addEventListener("click", (e) => {
    const b = e.target.closest("[data-filtro]");
    if (!b) return;
    filtro = b.dataset.filtro;
    pintarListas();
  });

  $("listas").addEventListener("click", async (e) => {
    const borrar = e.target.closest("[data-borrar]");
    const reservar = e.target.closest("[data-reservar]");
    const liberar = e.target.closest("[data-liberar]");

    try {
      if (borrar) {
        if (!confirm("¿Eliminar este regalo de tu lista?")) return;
        await api("DELETE", null, `?id=${encodeURIComponent(borrar.dataset.borrar)}`);
        regalos = regalos.filter((r) => r.id !== borrar.dataset.borrar);
        pintarListas();
        toast("Regalo eliminado");
      } else if (reservar) {
        let nombre = miNombre();
        if (!nombre) {
          nombre = (prompt("¿Cuál es tu nombre? (para que nadie más compre lo mismo)") || "").trim();
          if (!nombre) return;
          nombreInput.value = nombre;
          localStorage.setItem("miNombre", nombre);
        }
        await actualizarReserva(reservar.dataset.reservar, nombre);
        toast("¡Listo! Nadie más lo comprará 🎀");
      } else if (liberar) {
        await actualizarReserva(liberar.dataset.liberar, "");
        toast("Reserva cancelada");
      }
    } catch (err) {
      toast(err.message);
    }
  });

  async function actualizarReserva(id, reservadoPor) {
    const item = await api("PATCH", { id, reservadoPor });
    regalos = regalos.map((r) => (r.id === id ? item : r));
    pintarListas();
  }

  async function cargar(silencioso) {
    try {
      regalos = await api("GET");
      pintarListas();
    } catch (err) {
      if (!silencioso) $("listas").innerHTML = `<p class="empty">⚠️ ${esc(err.message)}</p>`;
    }
  }

  pintarCategorias();
  cargar();
  // Actualiza cada 30 s para ver lo que agrega el resto de la familia
  setInterval(() => document.visibilityState === "visible" && cargar(true), 30000);
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && cargar(true));
})();
