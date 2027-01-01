const state = {
  items: [],
  query: "",
  rating: "all",
  category: "all"
};

const els = {
  search: document.getElementById("searchInput"),
  rating: document.getElementById("ratingFilter"),
  category: document.getElementById("categoryFilter"),
  list: document.getElementById("foodList"),
  status: document.getElementById("statusText")
};

function normalizeRating(item) {
  const raw = String(
    item.level ??
    item.rating ??
    item.traffic_light ??
    ""
  )
    .trim()
    .toLowerCase();

  if (raw === "low" || raw.startsWith("low") || raw === "green") return "low";
  if (raw === "high" || raw.startsWith("high") || raw === "red") return "high";
  return "moderate";
}

function getCategoryLabel(item) {
  return item.category_title || item.category || "Uncategorized";
}

function populateCategories(items) {
  els.category.replaceChildren(new Option("All categories", "all"));
  const categories = [...new Set(items.map(getCategoryLabel).filter(Boolean))].sort();
  for (const cat of categories) {
    els.category.appendChild(new Option(cat, cat));
  }
}

function formatPortions(item) {
  const p = item.portions ?? item.portions_g;
  if (typeof p === "string" && p.trim()) return `Portions: ${p}`;
  if (Array.isArray(p) && p.length) {
    const formatted = p.map(entry =>
      typeof entry === "object" && entry !== null
        ? Object.entries(entry).map(([k, v]) => `${k}: ${v}`).join(", ")
        : String(entry)
    );
    return `Portions: ${formatted.join(" · ")}`;
  }
  if (p && typeof p === "object") {
    const parts = [
      p.low != null ? `Low: ${p.low}` : null,
      p.moderate != null ? `Mod: ${p.moderate}` : null,
      p.high != null ? `High: ${p.high}` : null
    ].filter(Boolean);
    if (parts.length) return `Portions — ${parts.join(" · ")}`;
  }
  if (item.serving) return `Serving: ${item.serving}`;
  return "Portions: Not listed in dataset";
}

function render() {
  const q = state.query.trim().toLowerCase();
  const filtered = state.items.filter(item => {
    const rating = normalizeRating(item);
    const category = getCategoryLabel(item);

    if (state.rating !== "all" && rating !== state.rating) return false;
    if (state.category !== "all" && category !== state.category) return false;
    if (!q) return true;

    const hay = [
      item.name,
      item.category,
      category,
      item.serving,
      item.reasons,
      item.notes,
      item.reason,
      ...(item.fodmap_types || []),
      ...(item.alternatives || item.substitutes || [])
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return hay.includes(q);
  });

  els.status.textContent = `${filtered.length} of ${state.items.length} foods shown`;
  els.list.replaceChildren();

  for (const item of filtered) {
    const rating = normalizeRating(item);
    const category = getCategoryLabel(item);

    const card = document.createElement("article");
    card.className = "card";

    const top = document.createElement("div");
    top.className = "card-top";

    const title = document.createElement("strong");
    title.textContent = `${item.emoji ? item.emoji + " " : ""}${item.name || "Unnamed"}`;

    const badge = document.createElement("span");
    badge.className = `badge ${rating}`;
    badge.textContent = rating;

    top.append(title, badge);
    card.appendChild(top);

    const meta = document.createElement("p");
    meta.className = "meta";
    const subtypes = (item.fodmap_types || []).join(", ") || "None listed";
    meta.textContent = `${category} · Subtypes: ${subtypes}`;
    card.appendChild(meta);

    const portions = document.createElement("p");
    portions.className = "portions";
    portions.textContent = formatPortions(item);
    card.appendChild(portions);

    const swaps = item.alternatives || item.substitutes || [];
    if (swaps.length) {
      const swapEl = document.createElement("p");
      swapEl.className = "swaps";
      swapEl.textContent = `Swaps: ${swaps.join(", ")}`;
      card.appendChild(swapEl);
    }

    const notesText = item.reasons || item.notes || item.reason;
    if (notesText) {
      const notesEl = document.createElement("p");
      notesEl.className = "notes";
      notesEl.textContent = Array.isArray(notesText) ? notesText.join(" ") : notesText;
      card.appendChild(notesEl);
    }

    els.list.appendChild(card);
  }
}

async function init() {
  try {
    const res = await fetch("./fodmap.json", { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    state.items = Array.isArray(data) ? data : (data.foods || []);
    populateCategories(state.items);
    render();
  } catch (err) {
    els.status.textContent = `Could not load fodmap.json (${err.message}).`;
  }
}

els.search.addEventListener("input", e => { state.query = e.target.value; render(); });
els.rating.addEventListener("change", e => { state.rating = e.target.value; render(); });
els.category.addEventListener("change", e => { state.category = e.target.value; render(); });

init();
