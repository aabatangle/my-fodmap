const STORAGE_KEY = "my_fodmap_phase3_v1";
const SUBTYPES = ["fructans", "gos", "lactose", "fructose", "sorbitol", "mannitol"];

const defaultUserData = () => ({
  version: 1,
  triggers: [],
  overrides: {},
  customFoods: []
});

function loadUserData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultUserData();
    const parsed = JSON.parse(raw);
    return {
      version: 1,
      triggers: Array.isArray(parsed.triggers) ? parsed.triggers.map(String) : [],
      overrides: parsed.overrides && typeof parsed.overrides === "object" ? parsed.overrides : {},
      customFoods: Array.isArray(parsed.customFoods) ? parsed.customFoods : []
    };
  } catch {
    return defaultUserData();
  }
}

function saveUserData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (err) {
    els.status.textContent = `Storage save failed (${err.name}). Export a JSON backup.`;
    return false;
  }
}

const state = {
  baseline: [],
  user: loadUserData(),
  query: "",
  rating: "all",
  category: "all",
  personal: "all"
};

const els = {
  search: document.getElementById("searchInput"),
  rating: document.getElementById("ratingFilter"),
  category: document.getElementById("categoryFilter"),
  personal: document.getElementById("personalFilter"),
  triggerChecks: document.getElementById("triggerChecks"),
  clearTriggers: document.getElementById("clearTriggersBtn"),
  toggleAdd: document.getElementById("toggleAddBtn"),
  cancelForm: document.getElementById("cancelFormBtn"),
  formPanel: document.getElementById("customFormPanel"),
  formTitle: document.getElementById("formTitle"),
  form: document.getElementById("customFoodForm"),
  cfId: document.getElementById("cfId"),
  cfName: document.getElementById("cfName"),
  cfCategory: document.getElementById("cfCategory"),
  cfLevel: document.getElementById("cfLevel"),
  cfServing: document.getElementById("cfServing"),
  cfSubtypes: document.getElementById("cfSubtypes"),
  cfSwaps: document.getElementById("cfSwaps"),
  cfNotes: document.getElementById("cfNotes"),
  exportBtn: document.getElementById("exportBtn"),
  importInput: document.getElementById("importInput"),
  list: document.getElementById("foodList"),
  status: document.getElementById("statusText")
};

function makeKey(prefix, item, idx) {
  const base = String(item.id || item.name || idx)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${prefix}:${base || idx}`;
}

function normalizeRating(item) {
  const raw = String(item.level ?? item.rating ?? item.traffic_light ?? "").trim().toLowerCase();
  if (raw === "low" || raw.startsWith("low") || raw === "green") return "low";
  if (raw === "high" || raw.startsWith("high") || raw === "red") return "high";
  return "moderate";
}

function getCategoryLabel(item) {
  return item.category_title || item.category || "Uncategorized";
}

function getAllItems() {
  const base = state.baseline.map((item, i) => ({
    ...item,
    _isCustom: false,
    _key: item._key || makeKey("base", item, i)
  }));
  const custom = state.user.customFoods.map((item, i) => ({
    ...item,
    _isCustom: true,
    _key: item._key || makeKey("custom", item, i)
  }));
  return [...custom, ...base];
}

function populateCategories(items) {
  const prev = state.category;
  els.category.replaceChildren(new Option("All categories", "all"));
  const cats = [...new Set(items.map(getCategoryLabel).filter(Boolean))].sort();
  for (const cat of cats) {
    els.category.appendChild(new Option(cat, cat));
  }
  state.category = cats.includes(prev) ? prev : "all";
  els.category.value = state.category;
}

function renderTriggerChecks() {
  els.triggerChecks.replaceChildren();
  for (const sub of SUBTYPES) {
    const label = document.createElement("label");
    label.className = "trigger-chip";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = state.user.triggers.includes(sub);
    cb.addEventListener("change", () => {
      if (cb.checked) {
        if (!state.user.triggers.includes(sub)) state.user.triggers.push(sub);
      } else {
        state.user.triggers = state.user.triggers.filter(t => t !== sub);
      }
      saveUserData(state.user);
      render();
    });
    label.append(cb, sub);
    els.triggerChecks.appendChild(label);
  }
}

function formatPortions(item) {
  const p = item.portions ?? item.portions_g;
  if (typeof p === "string" && p.trim()) return `Portions: ${p}`;
  if (Array.isArray(p) && p.length) {
    const parts = p.map(e => (e && typeof e === "object" ? Object.entries(e).map(([k, v]) => `${k}: ${v}`).join(", ") : String(e)));
    return `Portions: ${parts.join(" · ")}`;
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

function openForm(existing = null) {
  els.formPanel.hidden = false;
  if (existing) {
    els.formTitle.textContent = "Edit Custom Food";
    els.cfId.value = existing._key;
    els.cfName.value = existing.name || "";
    els.cfCategory.value = getCategoryLabel(existing);
    els.cfLevel.value = normalizeRating(existing);
    els.cfServing.value = existing.serving || "";
    els.cfSubtypes.value = (existing.fodmap_types || []).join(", ");
    els.cfSwaps.value = (existing.alternatives || []).join(", ");
    els.cfNotes.value = existing.reasons || existing.notes || "";
  } else {
    els.formTitle.textContent = "Add Custom Food";
    els.form.reset();
    els.cfId.value = "";
  }
  els.cfName.focus();
}

function closeForm() {
  els.formPanel.hidden = true;
  els.form.reset();
  els.cfId.value = "";
}

function getSearchTier(item, ov, category, q) {
  if (!q) return null;

  const name = String(item.name || "").toLowerCase().trim();
  const cat = String(category || "").toLowerCase();
  const subtypes = (item.fodmap_types || []).map(t => String(t).toLowerCase());
  const note = String((ov && ov.note) || "").toLowerCase();
  const swaps = (item.alternatives || item.substitutes || []).map(s => String(s).toLowerCase());
  const notesText = item.reasons || item.notes || item.reason;
  const notes = (Array.isArray(notesText) ? notesText.join(" ") : String(notesText || "")).toLowerCase();

  if (name === q) return 0;
  if (name.startsWith(q)) return 1;
  if (name.includes(q)) return 2;
  if (
    cat.includes(q) ||
    subtypes.some(t => t.includes(q)) ||
    note.includes(q)
  ) {
    return 3;
  }
  if (
    swaps.some(s => s.includes(q)) ||
    notes.includes(q)
  ) {
    return 4;
  }

  return null;
}

function getTieScore(item, ov, q) {
  if (!q) return 0;
  let tie = 0;
  if (item._isCustom || item._custom || item.custom) tie += 2;
  if (String((ov && ov.note) || "").toLowerCase().includes(q)) tie += 1;
  return tie;
}

function render() {
  const all = getAllItems();
  populateCategories(all);

  const q = state.query.trim().toLowerCase();
  const activeTriggers = new Set(state.user.triggers.map(t => t.toLowerCase()));

  const ranked = all
    .map(item => {
      const rating = normalizeRating(item);
      const category = getCategoryLabel(item);
      const ov = state.user.overrides[item._key] || { status: "default", note: "" };
      const status = ov.status || "default";

      if (state.rating !== "all" && rating !== state.rating) return null;
      if (state.category !== "all" && category !== state.category) return null;
      if (state.personal !== "all" && status !== state.personal) return null;

      if (activeTriggers.size > 0) {
        const types = (item.fodmap_types || []).map(t => String(t).toLowerCase());
        if (types.some(t => activeTriggers.has(t))) return null;
      }

      if (!q) {
        return { item, tier: 99, tie: 0 };
      }

      const tier = getSearchTier(item, ov, category, q);
      if (tier === null) return null;

      return { item, tier, tie: getTieScore(item, ov, q) };
    })
    .filter(Boolean);

  if (q) {
    ranked.sort((a, b) =>
      a.tier - b.tier ||
      b.tie - a.tie ||
      String(a.item.name || "").localeCompare(String(b.item.name || ""))
    );
  }

  const filtered = ranked.map(entry => entry.item);

  const customCount = state.user.customFoods.length;
  const overrideCount = Object.values(state.user.overrides).filter(o => (o && o.status && o.status !== "default") || (o && o.note)).length;
  els.status.textContent = `${filtered.length} of ${all.length} shown · ${customCount} custom · ${overrideCount} overrides`;

  els.list.replaceChildren();
  for (const item of filtered) {
    const rating = normalizeRating(item);
    const category = getCategoryLabel(item);
    const ov = state.user.overrides[item._key] || { status: "default", note: "" };

    const card = document.createElement("article");
    card.className = "card";

    const top = document.createElement("div");
    top.className = "card-top";

    const title = document.createElement("strong");
    title.textContent = `${item.emoji ? item.emoji + " " : ""}${item.name || "Unnamed"}`;

    const badges = document.createElement("div");
    badges.className = "badges";

    const baseBadge = document.createElement("span");
    baseBadge.className = `badge ${rating}`;
    baseBadge.textContent = rating;
    badges.appendChild(baseBadge);

    if (item._isCustom) {
      const cBadge = document.createElement("span");
      cBadge.className = "p-badge";
      cBadge.textContent = "Custom";
      badges.appendChild(cBadge);
    }

    if (ov.status && ov.status !== "default") {
      const pBadge = document.createElement("span");
      pBadge.className = `p-badge ${ov.status}`;
      pBadge.textContent = `Me: ${ov.status}`;
      badges.appendChild(pBadge);
    }

    top.append(title, badges);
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

    if (ov.note) {
      const pNote = document.createElement("p");
      pNote.className = "personal-note";
      pNote.textContent = `My note: ${ov.note}`;
      card.appendChild(pNote);
    }

    const ovBox = document.createElement("div");
    ovBox.className = "override-box";

    const row = document.createElement("div");
    row.className = "override-row";

    const sel = document.createElement("select");
    for (const [val, text] of [
      ["default", "Override: Default"],
      ["safe", "Safe for me"],
      ["caution", "Caution"],
      ["trigger", "Trigger"],
      ["untested", "Untested"]
    ]) {
      const opt = new Option(text, val);
      opt.selected = (ov.status || "default") === val;
      sel.appendChild(opt);
    }

    const noteInput = document.createElement("input");
    noteInput.type = "text";
    noteInput.className = "override-note";
    noteInput.placeholder = "Personal tolerance note…";
    noteInput.value = ov.note || "";

    const saveOv = () => {
      const nextStatus = sel.value;
      const nextNote = noteInput.value.trim();
      if (nextStatus === "default" && !nextNote) {
        delete state.user.overrides[item._key];
      } else {
        state.user.overrides[item._key] = { status: nextStatus, note: nextNote };
      }
      saveUserData(state.user);
      render();
    };

    sel.addEventListener("change", saveOv);
    noteInput.addEventListener("change", saveOv);
    row.append(sel, noteInput);
    ovBox.appendChild(row);

    if (item._isCustom) {
      const actions = document.createElement("div");
      actions.className = "card-actions";
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "btn btn-secondary";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => openForm(item));

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "btn btn-danger";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", () => {
        state.user.customFoods = state.user.customFoods.filter(c => c._key !== item._key);
        delete state.user.overrides[item._key];
        saveUserData(state.user);
        render();
      });
      actions.append(editBtn, delBtn);
      ovBox.appendChild(actions);
    }

    card.appendChild(ovBox);
    els.list.appendChild(card);
  }
}

function exportBackup() {
  const payload = {
    app: "my-fodmap",
    exportedAt: new Date().toISOString(),
    ...state.user
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `my-fodmap-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function importBackup(file) {
  const text = await file.text();
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== "object") throw new Error("Invalid backup structure");

  const importedCustom = Array.isArray(parsed.customFoods) ? parsed.customFoods : [];
  const importedOverrides = parsed.overrides && typeof parsed.overrides === "object" ? parsed.overrides : {};
  const importedTriggers = Array.isArray(parsed.triggers) ? parsed.triggers.map(String) : [];

  const replace = confirm(
    "Replace current local overrides/custom foods with this backup?\nOK = Replace · Cancel = Merge"
  );

  if (replace) {
    state.user = {
      version: 1,
      triggers: importedTriggers,
      overrides: importedOverrides,
      customFoods: importedCustom
    };
  } else {
    state.user.triggers = [...new Set([...state.user.triggers, ...importedTriggers])];
    state.user.overrides = { ...state.user.overrides, ...importedOverrides };
    const byKey = new Map(state.user.customFoods.map(c => [c._key, c]));
    for (const c of importedCustom) byKey.set(c._key || makeKey("custom", c, byKey.size), c);
    state.user.customFoods = [...byKey.values()];
  }

  saveUserData(state.user);
  renderTriggerChecks();
  render();
}

async function init() {
  renderTriggerChecks();
  try {
    const res = await fetch("./fodmap.json", { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    state.baseline = (Array.isArray(data) ? data : (data.foods || [])).map((item, i) => ({
      ...item,
      _key: makeKey("base", item, i)
    }));
    render();
  } catch (err) {
    els.status.textContent = `Could not load fodmap.json (${err.message}); custom foods still available.`;
    render();
  }
}

els.search.addEventListener("input", e => { state.query = e.target.value; render(); });
els.rating.addEventListener("change", e => { state.rating = e.target.value; render(); });
els.category.addEventListener("change", e => { state.category = e.target.value; render(); });
els.personal.addEventListener("change", e => { state.personal = e.target.value; render(); });
els.clearTriggers.addEventListener("click", () => {
  state.user.triggers = [];
  saveUserData(state.user);
  renderTriggerChecks();
  render();
});

els.toggleAdd.addEventListener("click", () => openForm(null));
els.cancelForm.addEventListener("click", closeForm);

els.form.addEventListener("submit", e => {
  e.preventDefault();
  const name = els.cfName.value.trim();
  if (!name) return;

  const existingKey = els.cfId.value;
  const record = {
    _key: existingKey || `custom:${Date.now()}`,
    name,
    category_title: els.cfCategory.value.trim() || "Custom Pantry",
    level: els.cfLevel.value,
    serving: els.cfServing.value.trim(),
    fodmap_types: els.cfSubtypes.value.split(",").map(s => s.trim().toLowerCase()).filter(Boolean),
    alternatives: els.cfSwaps.value.split(",").map(s => s.trim()).filter(Boolean),
    notes: els.cfNotes.value.trim()
  };

  if (existingKey) {
    state.user.customFoods = state.user.customFoods.map(c => (c._key === existingKey ? record : c));
  } else {
    state.user.customFoods.unshift(record);
  }

  saveUserData(state.user);
  closeForm();
  render();
});

els.exportBtn.addEventListener("click", exportBackup);
els.importInput.addEventListener("change", async e => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    await importBackup(file);
  } catch (err) {
    els.status.textContent = `Import failed: ${err.message}`;
  } finally {
    e.target.value = "";
  }
});

init();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
