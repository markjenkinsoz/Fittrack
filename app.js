/* FitTrack — on-device calorie, protein, and workout tracker */
(() => {
  "use strict";

  const STORAGE_KEY = "fittrack-v1";
  const APP_VERSION = 1;

  function pad(n) {
    return String(n).padStart(2, "0");
  }
  function dateKey(d = new Date()) {
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  function parseKey(key) {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  function addDays(key, n) {
    const d = parseKey(key);
    d.setDate(d.getDate() + n);
    return dateKey(d);
  }
  function isToday(key) {
    return key === dateKey();
  }
  function formatDate(key, style = "medium") {
    if (style === "title") {
      if (isToday(key)) return "Today";
      if (key === addDays(dateKey(), -1)) return "Yesterday";
    }
    const opts =
      style === "full"
        ? { weekday: "long", month: "long", day: "numeric" }
        : style === "short"
          ? { month: "short", day: "numeric" }
          : { weekday: "short", month: "short", day: "numeric" };
    return parseKey(key).toLocaleDateString("en-US", opts);
  }
  function weekdayNarrow(key) {
    return parseKey(key).toLocaleDateString("en-US", { weekday: "narrow" });
  }
  function weekStartSunday(keyOrDate) {
    const d = typeof keyOrDate === "string" ? parseKey(keyOrDate) : new Date(keyOrDate);
    const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    copy.setDate(copy.getDate() - copy.getDay());
    return dateKey(copy);
  }
  function uid() {
    return crypto.randomUUID
      ? crypto.randomUUID()
      : "id-" + Date.now().toString(36) + Math.random().toString(36).slice(2);
  }
  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  function fmtNum(n, digits = 0) {
    const x = Number(n);
    if (!Number.isFinite(x)) return "0";
    return x.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
  }
  function clamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
  }
  function numOrZero(v) {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }

  function emptyData() {
    return {
      version: APP_VERSION,
      settings: {
        calorieGoal: 2200,
        proteinGoal: 160,
        weightGoal: null,
        carbGoal: null,
        fiberGoal: null,
        fatGoal: null,
        planLevel: 1,
        levelSnoozeAt: 0,
        lastBackupAt: 0,
        usdaKey: "",
      },
      days: {},
      favorites: [],
      recents: [],
      exerciseNames: [],
      workouts: [],
      weights: {},
      foodUses: {},
      foodCache: [],
      upcFoods: {},
      planChecks: {},
    };
  }

  function normalize(raw) {
    const data = emptyData();
    if (!raw || typeof raw !== "object") return data;
    if (raw.settings) {
      const c = Number(raw.settings.calorieGoal);
      const p = Number(raw.settings.proteinGoal);
      if (c > 0) data.settings.calorieGoal = Math.round(c);
      if (p > 0) data.settings.proteinGoal = p;
      const w = Number(raw.settings.weightGoal);
      if (w > 0) data.settings.weightGoal = Math.round(w * 10) / 10;
      const level = Number(raw.settings.planLevel);
      if (level >= 1 && level <= 5) data.settings.planLevel = Math.round(level);
      const snooze = Number(raw.settings.levelSnoozeAt);
      if (snooze > 0) data.settings.levelSnoozeAt = Math.round(snooze);
      const backed = Number(raw.settings.lastBackupAt);
      if (backed > 0) data.settings.lastBackupAt = Math.round(backed);
      if (typeof raw.settings.usdaKey === "string") data.settings.usdaKey = raw.settings.usdaKey.trim().slice(0, 80);
      ["carbGoal", "fiberGoal", "fatGoal"].forEach((key) => {
        const n = Number(raw.settings[key]);
        data.settings[key] = n > 0 ? Math.round(n * 10) / 10 : null;
      });
    }
    if (raw.upcFoods && typeof raw.upcFoods === "object") {
      Object.keys(raw.upcFoods).forEach((code) => {
        const item = raw.upcFoods[code];
        const digits = String(code || "").replace(/\D/g, "");
        if (!item || !digits || !item.name) return;
        data.upcFoods[digits.slice(0, 14)] = {
          name: String(item.name).slice(0, 140),
          serving: item.serving ? String(item.serving).slice(0, 80) : "",
          calories: numOrZero(item.calories),
          protein: numOrZero(item.protein),
          carb: item.carb == null || item.carb === "" ? null : numOrZero(item.carb),
          fat: item.fat == null || item.fat === "" ? null : numOrZero(item.fat),
          fiber: item.fiber == null || item.fiber === "" ? null : numOrZero(item.fiber),
          ingredients: item.ingredients ? String(item.ingredients).slice(0, 1200) : "",
          savedAt: Number(item.savedAt) || 0,
        };
      });
    }
    if (raw.planChecks && typeof raw.planChecks === "object") {
      Object.keys(raw.planChecks).forEach((date) => {
        if (/^\d{4}-\d{2}-\d{2}$/.test(date) && raw.planChecks[date]) data.planChecks[date] = true;
      });
    }
    if (Array.isArray(raw.foodCache)) data.foodCache = raw.foodCache.slice(0, 120);
    if (raw.days && typeof raw.days === "object") data.days = raw.days;
    if (Array.isArray(raw.favorites)) data.favorites = raw.favorites;
    if (Array.isArray(raw.recents)) data.recents = raw.recents;
    if (Array.isArray(raw.exerciseNames)) data.exerciseNames = raw.exerciseNames;
    if (Array.isArray(raw.workouts)) data.workouts = raw.workouts;
    if (raw.weights && typeof raw.weights === "object") {
      Object.keys(raw.weights).forEach((date) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
        const entry = raw.weights[date];
        const lb = Number(entry && entry.lb);
        if (!(lb > 0)) return;
        data.weights[date] = {
          lb: Math.round(lb * 10) / 10,
          note: entry.note ? String(entry.note).slice(0, 140) : "",
          updatedAt: Number(entry.updatedAt) || 0,
        };
      });
    }
    if (raw.foodUses && typeof raw.foodUses === "object") {
      Object.keys(raw.foodUses).forEach((key) => {
        const use = raw.foodUses[key];
        const amount = Number(use && use.amount);
        if (!(amount > 0) || !use.unit) return;
        data.foodUses[String(key).slice(0, 180)] = {
          amount,
          unit: String(use.unit).slice(0, 24),
        };
      });
    }
    return data;
  }

  const store = {
    data: emptyData(),
    load() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        this.data = raw ? normalize(JSON.parse(raw)) : emptyData();
      } catch (err) {
        console.warn("FitTrack: could not read saved data", err);
        this.data = emptyData();
      }
    },
    save() {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      rememberSnapshot();
    },
    exportPayload() {
      return Object.assign({}, this.data, {
        exportedAt: new Date().toISOString(),
        version: APP_VERSION,
      });
    },
    importPayload(obj) {
      this.data = normalize(obj);
      this.save();
    },
    foodsOn(date) {
      return (this.data.days[date] && this.data.days[date].foods) || [];
    },
    totals(date) {
      return this.foodsOn(date).reduce(
        (acc, food) => ({
          calories: acc.calories + numOrZero(food.calories),
          protein: acc.protein + numOrZero(food.protein),
          carb: acc.carb + loggedMacro(food, "carb"),
          fat: acc.fat + loggedMacro(food, "fat"),
          fiber: acc.fiber + loggedMacro(food, "fiber"),
        }),
        { calories: 0, protein: 0, carb: 0, fat: 0, fiber: 0 }
      );
    },
    addFood(date, food) {
      if (!this.data.days[date]) this.data.days[date] = { foods: [] };
      const item = {
        id: uid(),
        name: String(food.name || "").trim(),
        calories: numOrZero(food.calories),
        protein: numOrZero(food.protein),
        createdAt: Date.now(),
      };
      const items = copyFoodItems(food.items);
      if (items && items.length) {
        item.items = items;
        item.meal = true;
      } else if (food.qty && food.qty.quantityLabel) {
        item.qty = {
          amount: numOrZero(food.qty.amount),
          unit: String(food.qty.unit || ""),
          unitLabel: String(food.qty.unitLabel || ""),
          quantityLabel: String(food.qty.quantityLabel || ""),
          grams: numOrZero(food.qty.grams),
        };
      }
      if (food.organic) item.organic = true;
      if (food.ingredients) item.ingredients = String(food.ingredients).slice(0, 1200);
      if (food.nova) item.nova = Number(food.nova);
      if (food.manualNutrients && typeof food.manualNutrients === "object") {
        item.manualNutrients = copyManual(food.manualNutrients);
      }
      ["carb", "fat", "fiber"].forEach((key) => {
        if (food[key] != null && food[key] !== "") item[key] = numOrZero(food[key]);
      });
      if (food.meal) item.meal = String(food.meal).slice(0, 20);
      if (food.drink) item.drink = true;
      if (food.recipeServings) item.recipeServings = Math.max(1, Math.round(numOrZero(food.recipeServings)));
      if (food.loggedServings) item.loggedServings = numOrZero(food.loggedServings);
      this.data.days[date].foods.push(item);
      this._touchRecent(item);
      if (food.favorite) this._ensureFavorite(perServingCopy(item));
      this.save();
      return item;
    },
    rememberCatalog(record) {
      if (!record || !record.name) return;
      const item = {
        name: String(record.name).slice(0, 160),
        brand: record.brand ? String(record.brand).slice(0, 80) : "",
        upc: record.upc ? String(record.upc).replace(/\D/g, "").slice(0, 14) : "",
        source: record.source ? String(record.source).slice(0, 240) : "",
        badge: record.badge ? String(record.badge).slice(0, 40) : "",
        serving: record.serving ? String(record.serving).slice(0, 80) : "",
        ingredients: record.ingredients ? String(record.ingredients).slice(0, 1200) : "",
        nova: Number(record.nova) || 0,
        organic: !!record.organic,
        calories: record.calories == null ? null : Number(record.calories),
        protein: record.protein == null ? null : Number(record.protein),
        kcal100: record.kcal100 == null ? null : Number(record.kcal100),
        pro100: record.pro100 == null ? null : Number(record.pro100),
        portions: record.portions || null,
        nut: record.nut || null,
        menu: record.menu || null,
        fixed: !!record.fixed,
        savedAt: Date.now(),
      };
      const key = item.upc || item.name.toLowerCase();
      const rest = (this.data.foodCache || []).filter((food) => (food.upc || food.name.toLowerCase()) !== key);
      this.data.foodCache = [item].concat(rest).slice(0, 120);
      this.save();
    },
    rememberFoodUse(name, use) {
      const key = String(name || "").trim().toLowerCase();
      const amount = Number(use && use.amount);
      if (!key || !(amount > 0) || !use.unit) return;
      const ordered = {};
      ordered[key] = { amount, unit: String(use.unit) };
      Object.keys(this.data.foodUses).forEach((item) => {
        if (item !== key && Object.keys(ordered).length < 200) ordered[item] = this.data.foodUses[item];
      });
      this.data.foodUses = ordered;
      this.save();
    },
    updateFood(date, id, patch) {
      const item = this.foodsOn(date).find((food) => food.id === id);
      if (!item) return;
      if (patch.name != null) item.name = String(patch.name).trim();
      if (patch.calories != null) item.calories = numOrZero(patch.calories);
      if (patch.protein != null) item.protein = numOrZero(patch.protein);
      if (patch.organic != null) item.organic = !!patch.organic;
      if (patch.ingredients != null) item.ingredients = String(patch.ingredients).slice(0, 1200);
      if (patch.nova) item.nova = Number(patch.nova);
      if (patch.manualNutrients) {
        const manual = copyManual(patch.manualNutrients);
        if (Object.keys(manual).length) item.manualNutrients = manual;
        else delete item.manualNutrients;
      }
      this.save();
    },
    deleteFood(date, id) {
      const day = this.data.days[date];
      if (!day) return;
      day.foods = day.foods.filter((food) => food.id !== id);
      this.save();
    },
    _touchRecent(item) {
      const rec = { name: item.name, calories: item.calories, protein: item.protein };
      if (item.items) rec.items = item.items;
      if (item.qty) rec.qty = item.qty;
      if (item.organic) rec.organic = true;
      if (item.ingredients) rec.ingredients = item.ingredients;
      if (item.manualNutrients) rec.manualNutrients = item.manualNutrients;
      if (item.recipeServings) rec.recipeServings = item.recipeServings;
      if (item.drink) rec.drink = true;
      ["carb", "fat", "fiber"].forEach((key) => {
        if (item[key] != null) rec[key] = item[key];
      });
      this.data.recents = [
        rec,
        ...this.data.recents.filter((r) => r.name.toLowerCase() !== rec.name.toLowerCase()),
      ].slice(0, 16);
    },
    _ensureFavorite(item) {
      const key = item.name.toLowerCase();
      const existing = this.data.favorites.find((f) => f.name.toLowerCase() === key);
      if (existing) {
        existing.calories = item.calories;
        existing.protein = item.protein;
        if (item.items) existing.items = item.items;
        else delete existing.items;
        if (item.qty) existing.qty = item.qty;
        existing.organic = !!item.organic;
        existing.ingredients = item.ingredients || "";
        if (item.manualNutrients) existing.manualNutrients = item.manualNutrients;
        else delete existing.manualNutrients;
        if (item.recipeServings) existing.recipeServings = item.recipeServings;
        existing.drink = !!item.drink;
        ["carb", "fat", "fiber"].forEach((key) => {
          if (item[key] != null) existing[key] = item[key];
        });
      } else {
        const fav = {
          id: uid(),
          name: item.name,
          calories: item.calories,
          protein: item.protein,
        };
        if (item.items) fav.items = item.items;
        if (item.qty) fav.qty = item.qty;
        if (item.organic) fav.organic = true;
        if (item.ingredients) fav.ingredients = item.ingredients;
        if (item.manualNutrients) fav.manualNutrients = item.manualNutrients;
        if (item.recipeServings) fav.recipeServings = item.recipeServings;
        if (item.drink) fav.drink = true;
        ["carb", "fat", "fiber"].forEach((key) => {
          if (item[key] != null) fav[key] = item[key];
        });
        this.data.favorites.push(fav);
      }
    },
    isFavorite(name) {
      return this.data.favorites.some((f) => f.name.toLowerCase() === name.toLowerCase());
    },
    toggleFavorite(item) {
      const key = item.name.toLowerCase();
      const idx = this.data.favorites.findIndex((f) => f.name.toLowerCase() === key);
      if (idx >= 0) this.data.favorites.splice(idx, 1);
      else this._ensureFavorite(item);
      this.save();
    },
    setGoals(calorieGoal, proteinGoal, weightGoal) {
      this.data.settings.calorieGoal = Math.max(1, Math.round(numOrZero(calorieGoal) || 2200));
      this.data.settings.proteinGoal = Math.max(1, numOrZero(proteinGoal) || 160);
      if (weightGoal === "" || weightGoal == null) this.data.settings.weightGoal = null;
      else {
        const w = Math.round(Number(weightGoal) * 10) / 10;
        this.data.settings.weightGoal = w > 0 ? w : null;
      }
      this.save();
    },
    setPlanLevel(level) {
      const n = Math.round(Number(level));
      this.data.settings.planLevel = Math.min(5, Math.max(1, n || 1));
      this.save();
    },
    setLevelSnooze(streak) {
      this.data.settings.levelSnoozeAt = Math.max(0, Math.round(Number(streak) || 0));
      this.save();
    },
    logWeight(date, lb, note) {
      const n = Math.round(Number(lb) * 10) / 10;
      if (!date || !(n > 0)) return;
      this.data.weights[date] = {
        lb: n,
        note: String(note || "").trim().slice(0, 140),
        updatedAt: Date.now(),
      };
      this.save();
    },
    deleteWeight(date) {
      if (!this.data.weights[date]) return;
      delete this.data.weights[date];
      this.save();
    },
    weightEntries() {
      return Object.keys(this.data.weights)
        .sort()
        .map((date) => Object.assign({ date }, this.data.weights[date]));
    },
    createPlannedWorkout(date, built) {
      const w = {
        id: uid(),
        date,
        notes: built.notes,
        exercises: built.exercises.map((ex) => ({
          id: uid(),
          name: ex.name,
          cue: ex.cue || "",
          target: ex.target || "",
          sets: ex.sets.map((set) => ({ id: uid(), reps: set.reps, weight: 0 })),
        })),
        planId: built.sessionId,
        planName: built.planName,
        caughtUpFrom: built.caughtUpFrom || "",
        completed: false,
        level: built.level,
        rpe: null,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      this.data.workouts.push(w);
      built.exercises.forEach((ex) => this.rememberExercise(ex.name));
      this.save();
      return w;
    },
    setRpe(id, rpe) {
      const w = this.getWorkout(id);
      if (!w) return;
      if (rpe !== "easy" && rpe !== "right" && rpe !== "hard") return;
      w.rpe = rpe;
      w.updatedAt = Date.now();
      this.save();
    },
    rememberExercise(name) {
      const n = String(name || "").trim();
      if (!n) return;
      this.data.exerciseNames = [
        n,
        ...this.data.exerciseNames.filter((x) => x.toLowerCase() !== n.toLowerCase()),
      ].slice(0, 80);
    },
    getWorkout(id) {
      return this.data.workouts.find((w) => w.id === id) || null;
    },
    listWorkouts() {
      return this.data.workouts.slice().sort((a, b) => {
        if (a.date !== b.date) return a.date < b.date ? 1 : -1;
        return (b.updatedAt || 0) - (a.updatedAt || 0);
      });
    },
    createWorkout(date) {
      const w = {
        id: uid(),
        date,
        notes: "",
        exercises: [],
        completed: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      this.data.workouts.push(w);
      this.save();
      return w;
    },
    updateWorkout(id, patch) {
      const w = this.getWorkout(id);
      if (!w) return;
      if (patch.notes != null) w.notes = patch.notes;
      if (patch.date != null) w.date = patch.date;
      if (patch.weightsUsed != null) w.weightsUsed = String(patch.weightsUsed).slice(0, 500);
      if (patch.feltOff != null) w.feltOff = String(patch.feltOff).slice(0, 500);
      if (patch.completed != null) w.completed = !!patch.completed;
      if (patch.completedAt != null) w.completedAt = patch.completedAt;
      w.updatedAt = Date.now();
      this.save();
    },
    deleteWorkout(id) {
      this.data.workouts = this.data.workouts.filter((w) => w.id !== id);
      this.save();
    },
    addExercise(workoutId, name) {
      const w = this.getWorkout(workoutId);
      if (!w) return null;
      const ex = { id: uid(), name: String(name || "").trim(), sets: [] };
      if (!ex.name) return null;
      w.exercises.push(ex);
      w.updatedAt = Date.now();
      this.rememberExercise(ex.name);
      this.save();
      return ex;
    },
    deleteExercise(workoutId, exId) {
      const w = this.getWorkout(workoutId);
      if (!w) return;
      w.exercises = w.exercises.filter((e) => e.id !== exId);
      w.updatedAt = Date.now();
      this.save();
    },
    addSet(workoutId, exId, set) {
      const w = this.getWorkout(workoutId);
      if (!w) return;
      const ex = w.exercises.find((e) => e.id === exId);
      if (!ex) return;
      ex.sets.push({
        id: uid(),
        reps: numOrZero(set && set.reps),
        weight: numOrZero(set && set.weight),
        done: false,
      });
      w.updatedAt = Date.now();
      this.save();
    },
    updateSet(workoutId, exId, setId, patch) {
      const w = this.getWorkout(workoutId);
      if (!w) return;
      const ex = w.exercises.find((e) => e.id === exId);
      if (!ex) return;
      const s = ex.sets.find((x) => x.id === setId);
      if (!s) return;
      if (patch.reps != null) s.reps = numOrZero(patch.reps);
      if (patch.weight != null) s.weight = numOrZero(patch.weight);
      if (patch.done != null) s.done = !!patch.done;
      w.updatedAt = Date.now();
      this.save();
    },
    deleteSet(workoutId, exId, setId) {
      const w = this.getWorkout(workoutId);
      if (!w) return;
      const ex = w.exercises.find((e) => e.id === exId);
      if (!ex) return;
      ex.sets = ex.sets.filter((s) => s.id !== setId);
      w.updatedAt = Date.now();
      this.save();
    },
    lastTimeFor(exerciseName, beforeWorkoutId) {
      const key = String(exerciseName || "").trim().toLowerCase();
      if (!key) return null;
      const current = this.getWorkout(beforeWorkoutId);
      const currentDate = current ? current.date : dateKey();
      const currentCreated = current ? current.createdAt : Date.now();
      const matches = this.data.workouts
        .filter((w) => w.id !== beforeWorkoutId)
        .map((w) => {
          const ex = (w.exercises || []).find((e) => e.name.toLowerCase() === key);
          return ex && ex.sets && ex.sets.length ? { workout: w, exercise: ex } : null;
        })
        .filter(Boolean)
        .sort((a, b) => {
          if (a.workout.date !== b.workout.date) return a.workout.date < b.workout.date ? 1 : -1;
          return (b.workout.createdAt || 0) - (a.workout.createdAt || 0);
        });
      return (
        matches.find(
          (m) =>
            m.workout.date < currentDate ||
            (m.workout.date === currentDate && (m.workout.createdAt || 0) < currentCreated)
        ) ||
        matches[0] ||
        null
      );
    },
    applyLastSets(workoutId, exId) {
      const w = this.getWorkout(workoutId);
      if (!w) return;
      const ex = w.exercises.find((e) => e.id === exId);
      if (!ex) return;
      const last = this.lastTimeFor(ex.name, workoutId);
      if (!last) return;
      ex.sets = last.exercise.sets.map((s) => ({
        id: uid(),
        reps: s.reps,
        weight: s.weight,
      }));
      w.updatedAt = Date.now();
      this.save();
    },
    workoutsInRange(startKey, endKey) {
      return this.data.workouts.filter((w) => w.date >= startKey && w.date <= endKey);
    },
    copyFoods(fromDate, toDate) {
      const foods = this.foodsOn(fromDate).slice();
      foods.forEach((food) => {
        this.addFood(toDate, Object.assign({}, food, { favorite: false }));
      });
      return foods.length;
    },
    setPlanCheck(date, done) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
      if (done) this.data.planChecks[date] = true;
      else delete this.data.planChecks[date];
      this.save();
    },
    saveLabelFood(code, food) {
      const key = canonicalUpc(code);
      if (!key || !food || !String(food.name || "").trim()) return null;
      this.data.upcFoods[key] = {
        name: String(food.name).trim().slice(0, 140),
        serving: String(food.serving || "").slice(0, 80),
        calories: numOrZero(food.calories),
        protein: numOrZero(food.protein),
        carb: food.carb == null || food.carb === "" ? null : numOrZero(food.carb),
        fat: food.fat == null || food.fat === "" ? null : numOrZero(food.fat),
        fiber: food.fiber == null || food.fiber === "" ? null : numOrZero(food.fiber),
        ingredients: String(food.ingredients || "").slice(0, 1200),
        savedAt: Date.now(),
      };
      this.save();
      return this.data.upcFoods[key];
    },
    deleteLabelFood(code) {
      const key = canonicalUpc(code);
      if (this.data.upcFoods[key]) delete this.data.upcFoods[key];
      this.save();
    },
    setMacroGoals(carb, fiber, fat) {
      const parse = (value) => {
        if (value === "" || value == null) return null;
        const n = Number(value);
        return n > 0 ? Math.round(n * 10) / 10 : null;
      };
      this.data.settings.carbGoal = parse(carb);
      this.data.settings.fiberGoal = parse(fiber);
      this.data.settings.fatGoal = parse(fat);
      this.save();
    },
  };

  const ui = {
    tab: "today",
    date: dateKey(),
    workoutId: null,
    historyRange: 7,
    weightRange: "30",
    workoutsMode: "list",
    planSession: null,
    sheet: null,
    foodBase: null,
  };

  const PLAN_LEVELS = [
    { id: 1, name: "Level 1", label: "Beginner", sets: 2, reps: 8, repLabel: "8", rest: "90s", tempo: "3-1-1", rounds: 2, bikeSteady: 12, intervals: "4 rounds · 1 min harder / 2 min easy", intervalRounds: 4 },
    { id: 2, name: "Level 2", label: "Easy", sets: 2, reps: 10, repLabel: "10", rest: "75s", tempo: "3-1-1", rounds: 3, bikeSteady: 18, intervals: "5 rounds · 1 min harder / 2 min easy", intervalRounds: 5 },
    { id: 3, name: "Level 3", label: "Moderate", sets: 3, reps: 10, repLabel: "8–12", rest: "75s", tempo: "3-1-2", rounds: 3, bikeSteady: 25, intervals: "5 rounds · 2 min harder / 2 min easy", intervalRounds: 5 },
    { id: 4, name: "Level 4", label: "Steady", sets: 3, reps: 8, repLabel: "8–10", rest: "60s", tempo: "3-1-1", rounds: 4, bikeSteady: 30, intervals: "6 rounds · 2 min harder / 1 min easy", intervalRounds: 6 },
    { id: 5, name: "Level 5", label: "Advanced", sets: 4, reps: 8, repLabel: "6–10", rest: "60s", tempo: "2-1-1", rounds: 5, bikeSteady: 40, intervals: "6 rounds · 3 min harder / 1 min easy", intervalRounds: 6 },
  ];
  const OFF_QUERY =
    "app_name=FitTrack&app_version=1.0&app_url=" + encodeURIComponent("https://markjenkinsoz.github.io/Fittrack/");

  const els = {
    main: document.getElementById("main"),
    overlay: document.getElementById("overlay"),
    sheet: document.getElementById("sheet"),
    toast: document.getElementById("toast"),
    importFile: document.getElementById("import-file"),
  };

  let toastTimer = 0;
  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, 2200);
  }

  let scanStop = null;
  function stopScan() {
    const stop = scanStop;
    scanStop = null;
    if (!stop) return;
    try {
      stop();
    } catch (err) {
      /* camera already stopped */
    }
  }

  function closeSheet() {
    stopScan();
    ui.sheet = null;
    ui.foodBase = null;
    els.sheet.classList.remove("portion-open");
    els.sheet.hidden = true;
    els.sheet.innerHTML = "";
    els.overlay.hidden = true;
  }

  function openSheet(innerHtml) {
    els.sheet.classList.remove("portion-open");
    els.sheet.innerHTML = `<div class="sheet-handle"></div>${innerHtml}`;
    els.sheet.hidden = false
    els.overlay.hidden = false;
    const first = els.sheet.querySelector("input, textarea, select, button.btn");
    if (first && first.tagName !== "BUTTON") {
      setTimeout(() => {
        if (!els.sheet.contains(document.activeElement)) first.focus();
      }, 50);
    }
  }

  function chevron(dir) {
    if (dir === "left") {
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5 1.5-1.5L11 12l5-5-1.5-1.5Z"/></svg>';
    }
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 5.5 8 7l5 5-5 5 1.5 1.5L16 12 9.5 5.5Z"/></svg>';
  }

  function ringCard(kind, value, goal, unit) {
    const r = 46;
    const c = 2 * Math.PI * r;
    const pct = goal > 0 ? clamp(value / goal, 0, 1) : 0;
    const offset = c * (1 - pct);
    const over = value > goal + 0.049;
    const left = goal - value;
    const color = kind === "cal" ? "var(--cal)" : "var(--pro)";
    const label = kind === "cal" ? "Calories" : "Protein";
    const digits = kind === "cal" ? 0 : 1;
    let metaClass = over ? "over" : kind === "cal" ? "left-cal" : "left-pro";
    let meta = over
      ? `${fmtNum(value - goal, digits)} over`
      : `${fmtNum(left, digits)}${kind === "pro" ? " g" : ""} left`;
    return `
      <article class="ring-card" data-testid="ring-${kind}">
        <div class="ring-wrap">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle class="track" cx="60" cy="60" r="${r}"></circle>
            <circle class="value" cx="60" cy="60" r="${r}"
              stroke="${color}"
              stroke-dasharray="${c.toFixed(2)}"
              stroke-dashoffset="${offset.toFixed(2)}"></circle>
          </svg>
          <div class="ring-center">
            <div class="num">${fmtNum(value, digits)}</div>
            <div class="unit">of ${fmtNum(goal, digits)}${unit}</div>
          </div>
        </div>
        <div class="ring-label">${label}</div>
        <div class="ring-meta ${metaClass}">${esc(meta)}</div>
      </article>`;
  }

  function quickAdds() {
    const favIds = new Set(store.data.favorites.map((f) => f.name.toLowerCase()));
    const merged = [];
    const seen = new Set();
    for (const item of [...store.data.favorites, ...store.data.recents]) {
      const key = item.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push({ item, fav: favIds.has(key) });
    }
    if (!merged.length) return "";
    return `
      <div class="section-head"><h3>Quick add</h3></div>
      <div class="chip-row" data-testid="quick-add">
        ${merged
          .map(
            ({ item, fav }) => `
          <button type="button" class="chip ${fav ? "fav" : ""}" data-act="quick-add"
            data-name="${esc(item.name)}" data-calories="${esc(item.calories)}" data-protein="${esc(item.protein)}">
            <span class="name">${esc(item.name)}</span>
            <span class="meta">${fmtNum(item.calories)} cal · ${fmtNum(item.protein, 1)} g</span>
          </button>`
          )
          .join("")}
      </div>`;
  }

  function copyFoodItems(items) {
    if (!Array.isArray(items) || !items.length) return null;
    return items.map((item) => ({
      name: String(item.name || ""),
      amount: numOrZero(item.amount),
      unit: String(item.unit || ""),
      unitLabel: String(item.unitLabel || ""),
      quantityLabel: String(item.quantityLabel || ""),
      grams: numOrZero(item.grams),
      calories: numOrZero(item.calories),
      protein: numOrZero(item.protein),
      organic: !!item.organic,
      ingredients: item.ingredients ? String(item.ingredients).slice(0, 1200) : "",
      manualNutrients: item.manualNutrients || null,
    }));
  }

  const GRAMS_PER_OZ = 28.3495;

  function fmtLb(n) {
    return (Math.round(Number(n) * 10) / 10).toFixed(1);
  }
  function round1(n) {
    return Math.round(Number(n) * 10) / 10;
  }
  function finiteOrNull(v) {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  function daysBetween(a, b) {
    return Math.round((parseKey(b) - parseKey(a)) / 86400000);
  }
  function planLevel() {
    return PLAN_LEVELS.find((level) => level.id === store.data.settings.planLevel) || PLAN_LEVELS[0];
  }
  function easyStreak() {
    const rated = store.data.workouts
      .filter((w) => w.planId && w.rpe)
      .slice()
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    let streak = 0;
    for (const workout of rated) {
      if (workout.rpe !== "easy") break;
      streak += 1;
    }
    return streak;
  }
  function hardStreak() {
    const rated = store.data.workouts
      .filter((w) => w.planId && w.rpe)
      .slice()
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    let streak = 0;
    for (const workout of rated) {
      if (workout.rpe !== "hard") break;
      streak += 1;
    }
    return streak;
  }

  const GRADE_CUTS = [
    [97, "A+"],
    [93, "A"],
    [90, "A-"],
    [87, "B+"],
    [83, "B"],
    [80, "B-"],
    [77, "C+"],
    [73, "C"],
    [70, "C-"],
    [67, "D+"],
    [63, "D"],
    [60, "D-"],
  ];
  const ADDITIVE_RE = /high fructose|hydrogenated|artificial|maltodextrin|\bmsg\b|monosodium glutamate|red 40|yellow 5|yellow 6|blue 1|blue 2|sucralose|aspartame|acesulfame|saccharin|sodium benzoate|potassium sorbate|\bbha\b|\bbht\b|polysorbate|carrageenan|\bdatem\b|interesterified|sodium nitrite|sodium nitrate|caramel color|natural flavor/i;
  const ADDED_SUGAR_RE = /\b(sugar|syrup|dextrose|maltose|fructose|honey|molasses|cane juice|fruit juice concentrate)\b/i;
  const SEED_OIL_RE = /soybean oil|canola oil|rapeseed|corn oil|cottonseed|sunflower oil|safflower oil|grapeseed|rice bran oil|vegetable oil/i;
  const MANUAL_KEYS = ["fat", "sat", "trans", "carb", "fiber", "sugar", "added", "na", "chol"];
  function copyManual(source) {
    const manual = {};
    MANUAL_KEYS.forEach((key) => {
      const n = Number(source[key]);
      if (Number.isFinite(n)) manual[key] = n;
    });
    return manual;
  }

  let nutritionByName = {};
  let foodByName = new Map();

  function letterFor(score) {
    const n = Number(score);
    for (let i = 0; i < GRADE_CUTS.length; i++) {
      if (n >= GRADE_CUTS[i][0]) return GRADE_CUTS[i][1];
    }
    return "F";
  }
  function gradeBand(letter) {
    const c = String(letter || "F").charAt(0).toLowerCase();
    return "g-" + ("abcdf".includes(c) ? c : "f");
  }
  function novaFromName(name) {
    const d = String(name || "").toLowerCase();
    if (
      /fast food|candy|candies|carbonated|soft drink|cookie|doughnut|donut|toaster pastry|frosted|fruit drink|sports drink|energy drink|milk\s?shake|nugget|breaded|frozen novelt|ice cream|pudding|ready-to-eat|sweetened|chocolate coated|candy coated|honey roasted|breakfast bar|granola bar|snack bar|potato chips|tortilla chips|cracker|frankfurter|bologna|luncheon|hot dog|margarine|shortening|whipped topping|coffee creamer|fruit punch|lemonade|artificially sweetened|low calorie|with sugar/.test(
        d
      ) ||
      /\bdiet\b/.test(d)
    ) {
      return 4;
    }
    if (
      /(^|,\s*)oil\b|\bbutter\b|sugars,|honey|syrup|flour|salt,|vinegar|spices,/.test(d) &&
      !/margarine|sweetened/.test(d)
    ) {
      return 2;
    }
    if (/canned|cheese|bread|yogurt|sausage|\bham\b|bacon|smoked|cured|pickled|salted|\bjams?\b|sauce,|dressing/.test(d)) {
      if (/yogurt, greek, plain|yogurt, plain/.test(d)) return 1;
      if (/breaded|sweetened/.test(d)) return 4;
      return 3;
    }
    return 1;
  }
  function restaurantNova(name) {
    const d = String(name || "").toLowerCase();
    if (
      /broccoli|apple|banana|pickle|black coffee|unsweetened|bottled water|tap water|garden side salad|side salad|fruit cup/.test(d) &&
      !/sauce|dressing|chocolate|candy|syrup|shake/.test(d)
    ) {
      return 1;
    }
    if (/\bmilk\b/.test(d) && !/shake|malt|chocolate/.test(d)) return 1;
    return 4;
  }
  function decodeNutrition(row) {
    if (!row || !row.length) return null;
    return {
      src: row[0],
      fdc: row[1],
      nova: Number(row[2]) || 1,
      how: row[3] || "name",
      simple: row[4] === 1 || row[4] === true,
      fat: row[5],
      sat: row[6],
      trans: row[7],
      carb: row[8],
      fiber: row[9],
      sugar: row[10],
      added: row[11],
      na: row[12],
      chol: row[13],
      k: row[14],
      ca: row[15],
      fe: row[16],
      vd: row[17],
    };
  }
  function sourceLabel(src) {
    if (src === "fd") return "USDA Foundation Foods, December 2025";
    if (src === "sr") return "USDA SR Legacy, April 2018";
    if (src === "off") return "Open Food Facts";
    return "USDA FoodData Central";
  }
  function scoreFood(input) {
    const kcal = Number(input.kcal);
    const reasons = [];
    const cleanReasons = [];
    let nutrient = null;
    let limited = false;
    const parts = [];
    const pushPart = (value, weight) => {
      if (value == null || !Number.isFinite(value)) return;
      parts.push({ value: clamp(value, 0, 100), weight });
    };
    if (!(kcal > 0)) {
      reasons.push("There are almost no calories, so there is no nutrient-density score.");
      limited = true;
    } else {
      const per = 100 / kcal;
      if (input.pro != null && Number.isFinite(Number(input.pro))) {
        const density = Number(input.pro) * per;
        const value = clamp((density / 8) * 100, 0, 100);
        pushPart(value, 3);
        reasons.push(
          value >= 80
            ? "Protein is high for the calories."
            : value >= 45
              ? "Protein is moderate for the calories."
              : "Protein is low for the calories."
        );
      }
      const carb = input.carb == null ? null : Number(input.carb);
      const fiber = input.fiber == null ? null : Number(input.fiber);
      if (fiber != null && Number.isFinite(fiber) && !(carb != null && carb < 5)) {
        const value = clamp(((fiber * per) / 3.5) * 100, 0, 100);
        pushPart(value, 2);
        reasons.push(
          value >= 70
            ? "Fiber is high for the calories."
            : value >= 30
              ? "Fiber is moderate for the calories."
              : "Fiber is low for the calories."
        );
      } else if (carb != null && carb < 5 && fiber != null) {
        reasons.push("Fiber is not scored because this food has almost no carbohydrate.");
      }
      if (input.sat != null && Number.isFinite(Number(input.sat))) {
        const value = clamp(100 - ((Number(input.sat) * per) / 5) * 100, 0, 100);
        pushPart(value, 2);
        reasons.push(
          value >= 80
            ? "Saturated fat is low for the calories."
            : value >= 50
              ? "Saturated fat is moderate for the calories."
              : "Saturated fat is high for the calories."
        );
      }
      if (input.na != null && Number.isFinite(Number(input.na))) {
        const value = clamp(100 - ((Number(input.na) * per) / 600) * 100, 0, 100);
        pushPart(value, 2);
        reasons.push(
          value >= 80
            ? "Sodium is low for the calories."
            : value >= 50
              ? "Sodium is moderate for the calories."
              : "Sodium is high for the calories."
        );
      }
      if (input.added != null && Number.isFinite(Number(input.added))) {
        const value = clamp(100 - ((Number(input.added) * per) / 15) * 100, 0, 100);
        pushPart(value, 2);
        reasons.push(
          value >= 80
            ? "Added sugar is low or none."
            : value >= 50
              ? "Added sugar is moderate for the calories."
              : "Added sugar is high for the calories."
        );
      } else if (input.sugar != null) {
        reasons.push("Added sugar was not published, so total sugar is shown and not scored.");
      }
      if (input.trans != null && Number.isFinite(Number(input.trans))) {
        const value = clamp(100 - ((Number(input.trans) * per) / 0.5) * 100, 0, 100);
        pushPart(value, 2);
        if (Number(input.trans) > 0 && value < 90) reasons.push("Trans fat is on the record.");
      }
      if (parts.length < 3) {
        limited = true;
        reasons.unshift("Only some nutrients are on file, so this nutrient score is partial.");
      }
      if (parts.length) {
        const weight = parts.reduce((sum, part) => sum + part.weight, 0);
        nutrient = parts.reduce((sum, part) => sum + part.value * part.weight, 0) / weight;
        const bonus = (amount, goal, cap, label) => {
          if (amount == null || !Number.isFinite(Number(amount)) || !(goal > 0)) return 0;
          const points = Math.min(cap, ((Number(amount) * per) / goal) * cap);
          if (points >= cap * 0.7) reasons.push(label);
          return points;
        };
        nutrient = Math.min(
          100,
          nutrient +
            bonus(input.k, 340, 3, "Potassium is high for the calories.") +
            bonus(input.ca, 130, 1.5, "Calcium is high for the calories.") +
            bonus(input.fe, 1.8, 1.5, "Iron is high for the calories.") +
            bonus(input.vd, 2, 2, "Vitamin D is high for the calories.")
        );
      }
    }
    const nova = input.nova || novaFromName(input.name);
    const bases = { 1: 90, 2: 72, 3: 56, 4: 30 };
    let clean = bases[nova] || 58;
    if (input.how === "restaurant") {
      cleanReasons.push(
        nova === 1
          ? "This menu item is grouped as a plain food, not a mixed restaurant dish."
          : "Restaurant items are grouped as ultra-processed unless they are a plain side, milk, coffee, tea, or fruit."
      );
    } else if (nova === 1) cleanReasons.push("Grouped as a whole or minimally processed food.");
    else if (nova === 2) cleanReasons.push("Grouped as a culinary ingredient such as an oil, sweetener, or flour.");
    else if (nova === 3) cleanReasons.push("Grouped as a processed food, such as cheese, bread, or cured meat.");
    else cleanReasons.push("Grouped as ultra-processed.");
    if (input.how === "name") cleanReasons.push("The processing group was estimated from the name.");
    const ingredients = String(input.ingredients || "").trim();
    if (ingredients) {
      const list = ingredients.split(/[,;\n]/).map((part) => part.trim()).filter(Boolean);
      const additives = list.filter((part) => ADDITIVE_RE.test(part)).length;
      const sugars = list.filter((part) => ADDED_SUGAR_RE.test(part) && !ADDITIVE_RE.test(part)).length;
      const seedOils = list.filter((part) => SEED_OIL_RE.test(part)).length;
      cleanReasons.push("Ingredient list has " + list.length + (list.length === 1 ? " item." : " items."));
      if (list.length && list.length <= 3 && !additives) {
        clean += 6;
        cleanReasons.push("The ingredient list is short.");
      } else if (list.length >= 8) {
        clean -= 8;
        cleanReasons.push("The ingredient list is long.");
      }
      if (additives) {
        clean -= Math.min(18, additives * 6);
        cleanReasons.push("The ingredient list includes additives, colors, or sweeteners.");
      }
      if (sugars) {
        clean -= Math.min(12, sugars * 4);
        cleanReasons.push("The ingredient list includes added sugars.");
      }
      if (seedOils) {
        clean -= Math.min(8, seedOils * 4);
        cleanReasons.push("The ingredient list includes a seed oil.");
      }
      if (input.nova === 4) cleanReasons.push("Marked as ultra-processed (NOVA 4).");
      else if (input.nova) cleanReasons.push("Processing group NOVA " + input.nova + ".");
    } else if (input.simple) {
      clean += 6;
      cleanReasons.push("It is a single food, not a blend.");
    }
    if (input.organic) {
      clean += 8;
      cleanReasons.push("Marked organic. That adds 8 points to the clean score and does not change the nutrients.");
    }
    clean = clamp(clean, 0, 100);
    let overall;
    if (nutrient == null) overall = clean;
    else if (limited) overall = nutrient * 0.4 + clean * 0.6;
    else overall = nutrient * 0.5 + clean * 0.5;
    return {
      nutrient,
      clean,
      overall,
      letter: letterFor(overall),
      limited,
      noEnergy: !(kcal > 0),
      reasons,
      cleanReasons,
      nova,
    };
  }
  function gradeFoodRecord(food, extras) {
    const extra = extras || {};
    if (food && food.club) {
      return scoreFood({
        name: food.name,
        kcal: food.calories,
        pro: food.protein,
        fat: food.fat,
        sat: food.sat,
        trans: food.trans,
        carb: food.carb,
        fiber: food.fiber,
        sugar: food.sugar,
        added: food.added,
        na: food.na,
        chol: food.chol,
        nova: food.nova || novaFromName(food.name),
        how: food.ingredients ? "listed" : "name",
        simple: false,
        organic: !!(extra.organic || food.organic),
        ingredients: extra.ingredients || food.ingredients || "",
      });
    }
    if (food && food.restaurant) {
      return scoreFood({
        name: food.restaurant + " " + food.name,
        kcal: food.calories,
        pro: food.protein,
        fat: food.fat,
        sat: food.sat,
        trans: food.trans,
        carb: food.carb,
        fiber: food.fiber,
        sugar: food.sugar,
        na: food.na,
        chol: food.chol,
        nova: restaurantNova(food.name),
        how: "restaurant",
        simple: false,
        organic: !!extra.organic,
        ingredients: extra.ingredients || "",
      });
    }
    const nut = (food && food.nut) || null;
    return scoreFood({
      name: food ? food.name : "",
      kcal: food ? food.kcal100 : 0,
      pro: food ? food.pro100 : 0,
      fat: nut ? nut.fat : null,
      sat: nut ? nut.sat : null,
      trans: nut ? nut.trans : null,
      carb: nut ? nut.carb : null,
      fiber: nut ? nut.fiber : null,
      sugar: nut ? nut.sugar : null,
      added: nut ? nut.added : null,
      na: nut ? nut.na : null,
      chol: nut ? nut.chol : null,
      k: nut ? nut.k : null,
      ca: nut ? nut.ca : null,
      fe: nut ? nut.fe : null,
      vd: nut ? nut.vd : null,
      nova: nut ? nut.nova : novaFromName(food && food.name),
      how: nut ? nut.how : "name",
      simple: !!(nut && nut.simple),
      organic: !!extra.organic,
      ingredients: extra.ingredients || (food && food.ingredients) || "",
    });
  }
  function findCachedFood(name) {
    if (!name) return null;
    return foodByName.get(String(name).toLowerCase()) || null;
  }
  function gradeLogFood(food) {
    if (!food) return scoreFood({ name: "", kcal: 0, nova: 1, how: "name" });
    if (food.items && food.items.length) {
      const graded = food.items.map(gradeLogFood);
      const weights = food.items.map((item) => Math.max(numOrZero(item.calories), 20));
      const weight = weights.reduce((sum, n) => sum + n, 0) || 1;
      const overall = graded.reduce((sum, grade, i) => sum + grade.overall * weights[i], 0) / weight;
      const clean = graded.reduce((sum, grade, i) => sum + grade.clean * weights[i], 0) / weight;
      const withNutrient = graded.map((grade, i) => (grade.nutrient == null ? null : [grade.nutrient, weights[i]])).filter(Boolean);
      const nutrientWeight = withNutrient.reduce((sum, pair) => sum + pair[1], 0);
      const nutrient = nutrientWeight
        ? withNutrient.reduce((sum, pair) => sum + pair[0] * pair[1], 0) / nutrientWeight
        : null;
      return {
        nutrient,
        clean,
        overall,
        letter: letterFor(overall),
        limited: graded.some((grade) => grade.limited),
        reasons: ["This meal grade is the calorie-weighted average of its foods."],
        cleanReasons: [],
        nova: null,
      };
    }
    if (food.manualNutrients) {
      const manual = food.manualNutrients;
      const restaurantLike = /culver|braum|chipotle|panera/.test(String(food.name || "").toLowerCase());
      return scoreFood({
        name: food.name,
        kcal: numOrZero(food.calories),
        pro: numOrZero(food.protein),
        fat: manual.fat,
        sat: manual.sat,
        trans: manual.trans,
        carb: manual.carb,
        fiber: manual.fiber,
        sugar: manual.sugar,
        added: manual.added,
        na: manual.na,
        chol: manual.chol,
        nova: food.nova || (restaurantLike ? restaurantNova(food.name) : novaFromName(food.name)),
        how: restaurantLike ? "restaurant" : food.ingredients ? "listed" : "name",
        simple: false,
        organic: !!food.organic,
        ingredients: food.ingredients || "",
      });
    }
    const cached = findCachedFood(food.name);
    if (cached) return gradeFoodRecord(cached, food);
    const restaurantLike = /culver|braum|chipotle|panera/.test(String(food.name || "").toLowerCase());
    return scoreFood({
      name: food.name,
      kcal: numOrZero(food.calories),
      pro: numOrZero(food.protein),
      nova: food.nova || (restaurantLike ? restaurantNova(food.name) : novaFromName(food.name)),
      how: restaurantLike ? "restaurant" : food.ingredients ? "listed" : "name",
      simple: false,
      organic: !!food.organic,
      ingredients: food.ingredients || "",
    });
  }
  function gradeDay(foods) {
    if (!foods || !foods.length) return null;
    const graded = foods.map((food) => ({
      grade: gradeLogFood(food),
      weight: Math.max(numOrZero(food.calories), 20),
    }));
    const weight = graded.reduce((sum, item) => sum + item.weight, 0) || 1;
    const overall = graded.reduce((sum, item) => sum + item.grade.overall * item.weight, 0) / weight;
    const clean = graded.reduce((sum, item) => sum + item.grade.clean * item.weight, 0) / weight;
    const withNutrient = graded.filter((item) => item.grade.nutrient != null);
    const nutrientWeight = withNutrient.reduce((sum, item) => sum + item.weight, 0);
    const nutrient = nutrientWeight
      ? withNutrient.reduce((sum, item) => sum + item.grade.nutrient * item.weight, 0) / nutrientWeight
      : null;
    return { nutrient, clean, overall, letter: letterFor(overall), limited: graded.some((item) => item.grade.limited) };
  }
  function gradeHelpHtml() {
    return `
      <p>Every food gets a letter from F up to A+. The letter is half nutrient density and half how processed the food is. It is a shopping guide, not a medical score.</p>
      <p><strong>Nutrient score.</strong> Published numbers are compared per calorie. Protein and fiber raise it. Saturated fat, sodium, added sugar, and trans fat lower it. Potassium, calcium, iron, and vitamin D can raise it a little when they are high for the calories. A missing number is skipped. It is not treated as zero. Cholesterol is shown and not scored. Fiber is skipped when a food is almost all protein or fat, so chicken is not punished for having no fiber. Total sugar in fruit and milk is not penalized. Only published added sugar is.</p>
      <p><strong>Clean score.</strong> Whole foods start at 90. Culinary ingredients such as oil, butter, and sugar start at 72. Processed foods such as cheese, bread, and cured meat start at 56. Ultra-processed foods such as soda, chips, and fast food start at 30. A single food or a short ingredient list adds 6. A long list or additives such as hydrogenated oil, artificial sweeteners, artificial colors, or high-fructose corn syrup lowers it. Marking a food organic adds 8 points to this score only. USDA generic foods are not assumed to be organic.</p>
      <p><strong>Letter.</strong> 97 A+, 93 A, 90 A-, 87 B+, 83 B, 80 B-, 77 C+, 73 C, 70 C-, 67 D+, 63 D, 60 D-, and below 60 is F. When only a few nutrients are on file, the letter leans toward the clean score (40% nutrient, 60% clean). Otherwise the two scores count equally.</p>
      <p>A day’s grade is the calorie-weighted average of what you logged. Items under 20 calories still count a little. A meal is the calorie-weighted average of its foods. Restaurant items use the chain’s published panel. A nutrient the chain did not publish stays blank and is not treated as zero. Prepared restaurant food is scored as ultra-processed unless it is a plain side, milk, coffee, tea, or fruit.</p>`;
  }

  let restaurantsCache = null;
  let restaurantsLoading = null;
  function ensureRestaurants() {
    if (restaurantsCache) return Promise.resolve(restaurantsCache);
    if (!restaurantsLoading) {
      restaurantsLoading = fetch("./data/restaurants.json")
        .then((res) => {
          if (!res.ok) throw new Error("restaurants");
          return res.json();
        })
        .then((data) => {
          restaurantsCache = data.restaurants || [];
          return restaurantsCache;
        })
        .catch((err) => {
          restaurantsLoading = null;
          throw err;
        });
    }
    return restaurantsLoading;
  }

  let demosCache = null;
  let demosLoading = null;
  function ensureDemos() {
    if (demosCache) return Promise.resolve(demosCache);
    if (!demosLoading) {
      demosLoading = fetch("./data/exercise-demos.json")
        .then((res) => {
          if (!res.ok) throw new Error("demos");
          return res.json();
        })
        .then((data) => {
          demosCache = data;
          return data;
        })
        .catch((err) => {
          demosLoading = null;
          throw err;
        });
    }
    return demosLoading;
  }

  function demoFrames(demo) {
    if (demo.frames && demo.frames.length) return demo.frames;
    const webp = demo.webp || String(demo.image).replace(/\.jpe?g$/, ".webp");
    return [{ image: demo.image, webp, cue: "" }];
  }

  function exerciseFigure(name, collapsed) {
    if (!demosCache || !name) return "";
    const demoId = demosCache.names && demosCache.names[name];
    const demo = demoId && demosCache.demos[demoId];
    if (!demo) return "";
    const frames = demoFrames(demo);
    const total = frames.length;
    const frame = frames[0];
    let figure = "";
    const webp = frame.webp || String(frame.image).replace(/\.jpe?g$/, ".webp");
    const video = demo.video
      ? `<a class="demo-link" href="${esc(demo.video)}" target="_blank" rel="noopener noreferrer">Watch demo</a>`
      : `<span class="hint">Illustration only</span>`;
    const credit = demo.videoTitle ? `<span class="hint">${esc(demo.videoTitle)}</span>` : "";
    const dots = frames
      .map(
        (_, i) =>
          `<button type="button" class="frame-dot${i === 0 ? " on" : ""}" data-act="frame-dot" data-index="${i}" aria-label="Step ${i + 1} of ${total}"${i === 0 ? ' aria-current="step"' : ""}></button>`
      )
      .join("");
    figure = `<figure class="demo" data-testid="exercise-demo" data-demo-id="${esc(demoId)}" data-step="0">
      <div class="demo-stage">
        <button type="button" class="demo-shot" data-act="frame-next" aria-label="Next step">
          <picture>
            <source srcset="${esc(webp)}" type="image/webp" />
            <img src="${esc(frame.image)}" alt="${esc(demo.title)}. Step 1 of ${total}. ${esc(frame.cue)}" width="720" height="720" loading="lazy" decoding="async" data-fallback-src="${esc("images/exercises/" + demoId + "-1.jpg")}" onerror="if(this.dataset.fallbackUsed)return;this.dataset.fallbackUsed='1';var pic=this.parentElement;var source=pic&&pic.querySelector('source');if(source)source.removeAttribute('srcset');if(this.dataset.fallbackSrc)this.src=this.dataset.fallbackSrc;" />
          </picture>
        </button>
      </div>
      <div class="frame-nav">
        <button type="button" class="icon-btn" data-act="frame-prev" aria-label="Previous step">${chevron("left")}</button>
        <div class="frame-meta">
          <span class="frame-count">Step 1 of ${total}</span>
          <span class="frame-dots">${dots}</span>
        </div>
        <button type="button" class="icon-btn" data-act="frame-next" aria-label="Next step">${chevron("right")}</button>
      </div>
      <p class="frame-cue">${esc(frame.cue)}</p>
      <figcaption>${video}${credit}</figcaption>
    </figure>`;
    if (!collapsed) return figure;
    return `<button type="button" class="btn secondary slim" data-act="toggle-demo">Show demo</button><div class="demo-wrap" hidden>${figure}</div>`;
  }

  function paintDemoFrame(fig, step) {
    if (!fig || !demosCache) return;
    const demo = demosCache.demos[fig.getAttribute("data-demo-id")];
    if (!demo) return;
    const frames = demoFrames(demo);
    const total = frames.length;
    const index = ((step % total) + total) % total;
    const frame = frames[index];
    const webp = frame.webp || String(frame.image).replace(/\.jpe?g$/, ".webp");
    fig.setAttribute("data-step", String(index));
    const img = fig.querySelector("img");
    const source = fig.querySelector("source");
    if (img) {
      img.dataset.fallbackUsed = "";
      img.src = frame.image;
      img.alt = `${demo.title}. Step ${index + 1} of ${total}. ${frame.cue}`;
    }
    if (source) source.srcset = webp;
    const count = fig.querySelector(".frame-count");
    if (count) count.textContent = `Step ${index + 1} of ${total}`;
    const cue = fig.querySelector(".frame-cue");
    if (cue) cue.textContent = frame.cue || "";
    fig.querySelectorAll(".frame-dot").forEach((dot, i) => {
      const on = i === index;
      dot.classList.toggle("on", on);
      if (on) dot.setAttribute("aria-current", "step");
      else dot.removeAttribute("aria-current");
    });
  }

  let foodsCache = null;
  let foodsLoading = null;
  function ensureFoods() {
    if (foodsCache) return Promise.resolve(foodsCache);
    if (!foodsLoading) {
      const nutritionPromise = fetch("./data/nutrition.json")
        .then((res) => (res.ok ? res.json() : { foods: {} }))
        .catch(() => ({ foods: {} }));
      foodsLoading = fetch("./data/foods/index.json")
        .then((res) => {
          if (!res.ok) throw new Error("foods");
          return res.json();
        })
        .then((index) =>
          Promise.all([
            Promise.all(
              (index.shards || []).map((shard) =>
                fetch("./data/foods/" + shard + ".json").then((res) => {
                  if (!res.ok) throw new Error("shard");
                  return res.json().then((data) => {
                    data.shard = shard;
                    return data;
                  });
                })
              )
            ),
            nutritionPromise,
          ])
        )
        .then((loaded) => {
          const parts = loaded[0];
          const nutritionDoc = loaded[1] || {};
          nutritionByName = nutritionDoc.foods || {};
          const list = [];
          const byName = new Map();
          parts.forEach((part) => {
            (part.f || []).forEach((row) => {
              const portions = (row[3] || []).map((portion) => ({
                label: portion[0],
                grams: Number(portion[1]) || 0,
              }));
              const food = {
                name: row[0],
                kcal100: Number(row[1]) || 0,
                pro100: Number(row[2]) || 0,
                portions,
                nut: decodeNutrition(nutritionByName[row[0]]),
                hay: String(row[0]).toLowerCase(),
                common: part.shard === "common",
              };
              list.push(food);
              byName.set(food.hay, food);
            });
          });
          foodsCache = list;
          foodByName = byName;
          cacheFoodPack(list);
          return list;
        })
        .catch((err) => {
          foodsLoading = null;
          throw err;
        });
    }
    return foodsLoading;
  }

  let plansCache = null;
  let plansLoading = null;
  function ensurePlans() {
    if (plansCache) return Promise.resolve(plansCache);
    if (!plansLoading) {
      plansLoading = fetch("./data/plans.json")
        .then((res) => {
          if (!res.ok) throw new Error("plans");
          return res.json();
        })
        .then((data) => {
          plansCache = data;
          return data;
        })
        .catch((err) => {
          plansLoading = null;
          throw err;
        });
    }
    return plansLoading;
  }

  const SEARCH_WORDS = {
    egg: ["egg", "eggs"],
    eggs: ["egg", "eggs"],
    banana: ["banana", "bananas"],
    bananas: ["banana", "bananas"],
    oatmeal: ["oatmeal", "oat", "oats"],
    oats: ["oatmeal", "oat", "oats"],
    oat: ["oatmeal", "oat", "oats"],
  };
  function tokenAlts(token) {
    return SEARCH_WORDS[token] || [token];
  }
  function searchFoods(query, list) {
    const tokens = foldSearch(query).split(" ").filter(Boolean);
    if (!tokens.length || !list) return [];
    const hits = [];
    for (const food of list) {
      const hay = foldSearch(food.hay || food.name);
      if (!tokens.every((token) => tokenAlts(token).some((alt) => tokenHitsHay(foldSearch(alt), hay)) || tokenHitsHay(token, hay))) continue;
      if (tokens.length === 1 && tokens[0] === "egg" && /\beggnog\b/.test(hay)) continue;
      let score = 0;
      const words = food.hay.split(/[^a-z0-9]+/).filter(Boolean);
      if (tokenAlts(tokens[0]).some((alt) => food.hay.startsWith(alt))) score += 6;
      if (tokens.every((token) => tokenAlts(token).some((alt) => words.includes(alt)))) score += 4;
      const asks = tokens.join(" ");
      if (food.hay === asks || food.hay.startsWith(asks + " ") || food.hay.startsWith(asks + ",")) score += 8;
      if (food.common) score += 2;
      if (/\bns as to\b/.test(food.hay) && !asks.includes("ns")) score -= 4;
      if (/with cheese|with meat|with vegetable/.test(food.hay) && !/cheese|meat|vegetable/.test(asks)) score -= 3;
      if (/fast food|restaurant/.test(food.hay) && !/restaurant|fast/.test(asks)) score -= 1;
      if (/no added fat/.test(food.hay) && !/butter|oil|margarine|fat/.test(asks)) score += 4;
      if (food.nut && food.nut.how === "listed") score += 3;
      score -= food.name.length / 90;
      hits.push({ food, score });
    }
    hits.sort((a, b) => b.score - a.score || a.food.name.localeCompare(b.food.name));
    return hits.slice(0, 16).map((hit) => hit.food);
  }

  function productToBase(product) {
    if (!product || typeof product !== "object") return null;
    const nutriments = product.nutriments || {};
    const brand = String(product.brands || "").split(",")[0].trim();
    const productName = String(product.product_name || product.product_name_en || "").trim();
    const name = (brand && productName ? brand + " " + productName : productName || brand).slice(0, 140);
    if (!name) return null;
    const grams = finiteOrNull(product.serving_quantity);
    let calories = finiteOrNull(nutriments["energy-kcal_serving"]);
    let protein = finiteOrNull(nutriments["proteins_serving"]);
    let serving = product.serving_size ? String(product.serving_size) : "";
    let gramOut = grams && grams > 0 ? grams : 0;
    if (!(calories > 0)) {
      const per100 = finiteOrNull(nutriments["energy-kcal_100g"]);
      if (!(per100 > 0)) return null;
      if (!(gramOut > 0)) gramOut = 100;
      calories = (per100 * gramOut) / 100;
      const protein100 = finiteOrNull(nutriments["proteins_100g"]);
      protein = protein100 == null ? 0 : (protein100 * gramOut) / 100;
      if (!serving) serving = gramOut + " g";
    } else if (protein == null) {
      const protein100 = finiteOrNull(nutriments["proteins_100g"]);
      protein = gramOut > 0 && protein100 != null ? (protein100 * gramOut) / 100 : 0;
    }
    const gramsEach = gramOut ? gramOut : 100;
    const kcal100 = gramsEach > 0 ? (calories * 100) / gramsEach : calories;
    const pro100 = gramsEach > 0 ? ((protein || 0) * 100) / gramsEach : protein || 0;
    const per100 = (key) => finiteOrNull(nutriments[key]);
    const sodiumG = per100("sodium_100g");
    const novaGroup = Number(product.nova_group);
    return {
      name,
      upc: product.code ? String(product.code) : "",
      kcal100,
      pro100,
      portions: [{ label: serving || "1 serving", grams: Math.round(gramsEach) }],
      calories: Math.round(calories),
      protein: round1(protein || 0),
      grams: Math.round(gramsEach),
      serving: serving || "1 serving",
      ingredients: product.ingredients_text ? String(product.ingredients_text).slice(0, 800) : "",
      organic: Array.isArray(product.labels_tags) && product.labels_tags.some((tag) => /organic/i.test(String(tag))),
      nut: {
        src: "off",
        fdc: "",
        nova: novaGroup >= 1 && novaGroup <= 4 ? novaGroup : novaFromName(name),
        how: novaGroup >= 1 && novaGroup <= 4 ? "listed" : "name",
        simple: false,
        fat: per100("fat_100g"),
        sat: per100("saturated-fat_100g"),
        trans: per100("trans-fat_100g"),
        carb: per100("carbohydrates_100g"),
        fiber: per100("fiber_100g"),
        sugar: per100("sugars_100g"),
        added: per100("added-sugars_100g"),
        na: sodiumG == null ? null : sodiumG * 1000,
        chol: per100("cholesterol_100g"),
        k: per100("potassium_100g"),
        ca: per100("calcium_100g"),
        fe: per100("iron_100g"),
        vd: per100("vitamin-d_100g"),
      },
    };
  }

  function unitsFor(food) {
    const units = [];
    (food.portions || []).forEach((portion, index) => {
      if (portion.grams > 0) units.push({ key: "p" + index, label: portion.label, gramsEach: portion.grams });
    });
    units.push({ key: "g", label: "g", gramsEach: 1 });
    units.push({ key: "oz", label: "oz", gramsEach: GRAMS_PER_OZ });
    units.push({ key: "lb", label: "lb", gramsEach: GRAMS_PER_OZ * 16 });
    const cup = (food.portions || []).find((portion) => /\bcups?\b/i.test(portion.label) && !/fl oz/i.test(portion.label));
    const floz = (food.portions || []).find((portion) => /fl oz/i.test(portion.label));
    const tbsp = (food.portions || []).find((portion) => /\btbsp\b|tablespoon/i.test(portion.label) && portion.grams > 0);
    const scoop = (food.portions || []).find((portion) => /scoop/i.test(portion.label) && portion.grams > 0);
    if (cup && cup.grams > 0) units.push({ key: "cup", label: "cup", gramsEach: cup.grams });
    if (tbsp) {
      units.push({ key: "tbsp", label: "tbsp", gramsEach: tbsp.grams });
      units.push({ key: "tsp", label: "tsp", gramsEach: tbsp.grams / 3 });
    }
    if (scoop) units.push({ key: "scoop", label: "scoop", gramsEach: scoop.grams });
    if (floz && floz.grams > 0) {
      units.push({ key: "floz", label: "fl oz", gramsEach: floz.grams });
      units.push({ key: "ml", label: "ml", gramsEach: floz.grams / 29.5735 });
    }
    else if (cup && cup.grams > 0 && /milk|juice|broth|beverage|drink|coffee|tea|water|wine|beer|soda|egg white/i.test(food.name || "")) {
      units.push({ key: "floz", label: "fl oz", gramsEach: cup.grams / 8 });
    }
    return units;
  }

  function quantityLabel(amount, unit) {
    if (!unit) return String(amount);
    if (unit.key === "g") return trimAmount(amount) + " g";
    if (unit.key === "oz") return trimAmount(amount) + " oz";
    if (unit.key === "lb") return trimAmount(amount) + " lb";
    if (unit.key === "tsp") return trimAmount(amount) + " tsp";
    if (unit.key === "ml") return trimAmount(amount) + " ml";
    if (unit.key === "floz") return trimAmount(amount) + " fl oz";
    if (unit.key === "cup") return trimAmount(amount) + " cup";
    if (unit.key === "tbsp") return trimAmount(amount) + " tbsp";
    if (unit.key === "scoop") return trimAmount(amount) + " scoop";
    return trimAmount(amount) + " × " + unit.label;
  }
  function trimAmount(amount) {
    const rounded = round1(amount);
    return String(rounded);
  }

  function defaultPortion(food) {
    return (food.portions && food.portions[0]) || { label: "100 g", grams: 100 };
  }
  function foodHitButton(food, source, index) {
    const grade = gradeFoodRecord(food);
    const pill = `<span class="grade-pill ${gradeBand(grade.letter)}" data-testid="grade-pill" aria-hidden="true">${esc(grade.letter)}</span>`;
    const info = `<button type="button" class="info-btn" data-act="food-info" data-source="${esc(source)}" data-index="${index}">Details</button>`;
    if (food.restaurant) {
      const label = food.restaurant + " " + food.name;
      return `<div class="hit-row"><button type="button" class="food-hit" data-act="pick-food" data-source="restaurant" data-fixed="1"
        data-name="${esc(label)}" data-cal="${esc(food.calories)}" data-pro="${esc(food.protein)}"
        data-serving="${esc(food.serving || "1 serving")}">
        <span class="tag">${esc(food.restaurant)}</span>
        <span class="hit-top"><span class="name">${esc(food.name)}</span>${pill}</span>
        <span class="meta">${esc(food.serving || "1 serving")} · ${fmtNum(food.calories)} cal · ${fmtNum(food.protein, 1)} g protein</span>
      </button>${info}</div>`;
    }
    const portion = defaultPortion(food);
    const calories = Math.round((food.kcal100 * portion.grams) / 100);
    const protein = round1((food.pro100 * portion.grams) / 100);
    return `<div class="hit-row"><button type="button" class="food-hit" data-act="pick-food" data-source="${esc(source)}"
      data-name="${esc(food.name)}" data-kcal100="${esc(food.kcal100)}" data-pro100="${esc(food.pro100)}"
      data-cal="${esc(calories)}" data-pro="${esc(protein)}" data-grams="${esc(portion.grams)}"
      data-serving="${esc(portion.label)}" data-portions="${esc(JSON.stringify(food.portions || []))}">
      ${food.badge ? `<span class="tag">${esc(food.badge)}</span>` : ""}
      <span class="hit-top"><span class="name">${esc(food.name)}</span>${pill}</span>
      <span class="meta">${esc(portion.label)} · ${esc(portion.grams)} g · ${fmtNum(calories)} cal · ${fmtNum(protein, 1)} g</span>
    </button><button type="button" class="btn primary slim add-hit" data-act="log-default" aria-label="Quick add"
      data-name="${esc(food.name)}" data-cal="${esc(calories)}" data-pro="${esc(protein)}"
      data-grams="${esc(portion.grams)}" data-serving="${esc(portion.label)}">+</button>${info}</div>`;
  }

  let searchTimer = 0;
  let searchSeq = 0;
  let usdaSeq = 0;
  let templatesCache = null;
  function foldSearch(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/['’`]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }
  function stemWord(word) {
    if (word.length > 4 && word.endsWith("ies")) return word.slice(0, -3) + "y";
    if (word.length > 4 && word.endsWith("ves")) return word.slice(0, -3) + "f";
    if (word.length > 4 && /(ches|shes|sses|xes)$/.test(word)) return word.slice(0, -2);
    if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1);
    return word;
  }
  function editDistance(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    const prev = [];
    for (let j = 0; j <= b.length; j++) prev[j] = j;
    for (let i = 1; i <= a.length; i++) {
      let diag = prev[0];
      prev[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const next = a[i - 1] === b[j - 1] ? diag : Math.min(diag, prev[j], prev[j - 1]) + 1;
        diag = prev[j];
        prev[j] = next;
      }
    }
    return prev[b.length];
  }
  function tokenHitsHay(token, hay) {
    const words = hay.split(" ").filter(Boolean);
    const stemmed = stemWord(token);
    if (words.some((word) => word === token || stemWord(word) === stemmed || word.startsWith(token))) return true;
    if (token.length < 4) return false;
    const limit = token.length >= 7 ? 2 : 1;
    return words.some((word) => Math.abs(word.length - token.length) <= limit && editDistance(token, word) <= limit);
  }
  function queryMatches(query, hay) {
    const tokens = foldSearch(query).split(" ").filter(Boolean);
    const folded = foldSearch(hay);
    if (!tokens.length) return false;
    if (tokens.length === 1 && tokens[0] === "egg" && /\beggnog\b/.test(folded) && !/\beggs?\b/.test(folded.replace(/eggnog/g, ""))) return false;
    return tokens.every((token) => tokenHitsHay(token, folded));
  }
  function ensureTemplates() {
    if (templatesCache) return Promise.resolve(templatesCache);
    return fetch("./data/templates.json")
      .then((res) => (res.ok ? res.json() : { templates: [] }))
      .then((data) => {
        templatesCache = data.templates || [];
        return templatesCache;
      })
      .catch(() => {
        templatesCache = [];
        return templatesCache;
      });
  }
  function scheduleFoodSearch(value) {
    const query = String(value || "").trim();
    const recents = document.getElementById("sheet-recents");
    if (recents) recents.hidden = true;
    renderUnifiedSearch(query);
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      searchBrands(query);
      searchUsdaLive(query);
    }, 250);
  }
  function historyHits(query) {
    const seen = new Set();
    const rows = [];
    store.data.favorites.concat(store.data.recents).forEach((item) => {
      const key = foldSearch(item.name);
      if (!key || seen.has(key)) return;
      if (query && !queryMatches(query, item.name + " " + (item.ingredients || ""))) return;
      seen.add(key);
      rows.push(item);
    });
    return rows.slice(0, 8);
  }
  async function renderUnifiedSearch(query) {
    const box = document.getElementById("search-results");
    if (!box) return;
    const seq = ++searchSeq;
    const text = String(query || "").trim();
    if (text.length < 2 && !ui.drinksOnly) {
      const recent = historyHits("");
      ui.searchHits = recent.map((item) => ({ kind: "history", item }));
      box.innerHTML = recent.length
        ? `<p class="result-label">Recent and favorites</p>${recent.map((item, index) => historyHitButton(item, index)).join("")}`
        : `<p class="hint">Search a food, or scan a barcode.</p>`;
      return;
    }
    box.innerHTML = `<p class="hint">Searching…</p>`;
    try {
      const list = await ensureFoods();
      await Promise.all([ensureClubs().catch(() => []), ensureRestaurants().catch(() => []), ensureDrinks().catch(() => []), ensureTemplates()]);
      if (seq !== searchSeq) return;
      const current = document.getElementById("food-search");
      if (current && current.value.trim() !== text) return;
      const hits = [];
      historyHits(text).forEach((item) => hits.push({ kind: "history", tier: 1, score: 20, item, name: item.name }));
      (templatesCache || []).forEach((template) => {
        const hay = [template.name].concat(template.synonyms || []).join(" ");
        if (text.length >= 2 && queryMatches(text, hay)) hits.push({ kind: "template", tier: 2, score: 30, item: template, name: template.name });
      });
      if (!ui.drinksOnly) {
        searchFoods(text, list).forEach((food, index) => {
          hits.push({ kind: "usda", tier: food.common ? 2 : 4, score: 12 - index, item: food, name: food.name });
        });
      }
      const place = document.getElementById("food-place");
      const placeId = place ? place.value : "";
      const storeEl = document.getElementById("food-store");
      const storeId = storeEl ? storeEl.value : "";
      (restaurantsCache || []).forEach((restaurant) => {
        if (placeId && restaurant.id !== placeId) return;
        restaurant.items.forEach((food) => {
          const hay = restaurant.name + " " + food.name;
          if (text.length >= 2 && queryMatches(text, hay)) {
            hits.push({
              kind: "restaurant",
              tier: 3,
              score: 10,
              item: Object.assign({ restaurant: restaurant.name, estimate: !!food.estimate || !!restaurant.estimate }, food),
              name: restaurant.name + " " + food.name,
            });
          }
        });
      });
      (clubsCache || []).forEach((storeRow) => {
        if (storeId && storeRow.id !== storeId) return;
        (storeRow.items || []).forEach((food) => {
          const hay = storeRow.name + " " + (food.brand || "") + " " + food.name;
          if ((text.length >= 2 || storeId) && queryMatches(text || storeRow.name, hay)) {
            hits.push({ kind: "club", tier: 3, score: 8, item: Object.assign({ storeName: storeRow.name, club: true }, food), name: food.name });
          }
        });
      });
      (drinksCache || []).forEach((drink) => {
        if (text.length >= 2 && (ui.drinksOnly || queryMatches(text, drinkHay(drink)))) {
          if (!ui.drinksOnly && !queryMatches(text, drinkHay(drink))) return;
          hits.push({ kind: "drink", tier: 2, score: drinkScore(drink, foldSearch(text)), item: drink, name: drink.name });
        }
      });
      if (ui.drinksOnly && text.length < 2) {
        hits.length = 0;
        (drinksCache || []).forEach((drink) => hits.push({ kind: "drink", tier: 2, score: drink.name === "Michelob Ultra" ? 50 : 0, item: drink, name: drink.name }));
      }
      const asks = foldSearch(text);
      hits.forEach((hit) => {
        const hay = foldSearch(hit.name);
        if (asks === "steak" && /sauce|tartare|seasoning/.test(hay)) hit.score -= 20;
        if (asks === "toast" && /toaster|pastry/.test(hay)) hit.score -= 20;
        if (asks === "salad" && /dressing/.test(hay)) hit.score -= 20;
        if ((asks === "whey" || asks === "protein powder") && /gold standard|whey|protein/.test(hay)) hit.score += 15;
        if (asks === "steak" && /steak/.test(hay) && /cooked|broiled|grilled/.test(hay)) hit.score += 8;
        if (asks === "toast" && /\btoast\b|\bbread\b/.test(hay)) hit.score += 6;
        if (asks === "egg" && /\beggnog\b/.test(hay)) hit.score -= 40;
      });
      hits.sort((a, b) => a.tier - b.tier || b.score - a.score || a.name.localeCompare(b.name));
      const top = hits.slice(0, 24);
      ui.searchHits = top;
      ui.usdaHits = top.filter((hit) => hit.kind === "usda").map((hit) => hit.item);
      ui.restaurantHits = top.filter((hit) => hit.kind === "restaurant").map((hit) => hit.item);
      ui.clubHits = top.filter((hit) => hit.kind === "club").map((hit) => hit.item);
      ui.drinkHits = top.filter((hit) => hit.kind === "drink").map((hit) => hit.item);
      box.innerHTML = top.length
        ? top.map((hit, index) => unifiedHitButton(hit, index)).join("")
        : `<p class="hint">No foods match.</p>`;
    } catch (err) {
      box.innerHTML = `<p class="hint">Foods could not be loaded. You can still type the food below.</p>`;
    }
  }
  function historyHitButton(item, index) {
    return `<div class="hit-row"><button type="button" class="food-hit" data-act="pick-unified" data-index="${index}">
      <span class="tag">Yours</span><span class="name">${esc(item.name)}</span>
      <span class="meta">${fmtNum(item.calories)} cal · ${fmtNum(item.protein, 1)} g protein</span>
    </button><button type="button" class="btn primary slim add-hit" data-act="log-unified" data-index="${index}" aria-label="Quick add">+</button></div>`;
  }
  function unifiedHitButton(hit, index) {
    if (hit.kind === "history") return historyHitButton(hit.item, index);
    if (hit.kind === "drink") {
      const shown = drinkDisplay(hit.item);
      return `<div class="hit-row"><button type="button" class="food-hit" data-act="pick-unified" data-index="${index}">
        <span class="tag">Drink</span><span class="name">${esc(shown.name)}</span>
        <span class="meta">${esc(shown.serving || "")} · ${fmtNum(shown.calories)} cal</span>
      </button><button type="button" class="btn primary slim add-hit" data-act="log-unified" data-index="${index}" aria-label="Quick add">+</button></div>`;
    }
    if (hit.kind === "template") {
      return `<div class="hit-row"><button type="button" class="food-hit" data-act="pick-unified" data-index="${index}">
        <span class="tag">Estimate</span><span class="name">${esc(hit.item.name)}</span>
        <span class="meta">Estimated from USDA components</span>
      </button><button type="button" class="btn primary slim add-hit" data-act="log-unified" data-index="${index}" aria-label="Quick add">+</button></div>`;
    }
    if (hit.kind === "restaurant" || hit.kind === "club") {
      const food = hit.item;
      const tag = hit.kind === "club" ? food.storeName : food.restaurant;
      const label = hit.kind === "club" ? clubTitle(food) : food.name;
      const note = food.estimate ? " · Estimate (no official nutrition guide)" : "";
      const grade = gradeFoodRecord(hit.kind === "club" ? Object.assign({ club: true }, food) : food);
      const pill = `<span class="grade-pill ${gradeBand(grade.letter)}" data-testid="grade-pill" aria-hidden="true">${esc(grade.letter)}</span>`;
      const source = hit.kind === "club" ? "club" : "restaurant";
      const sourceIndex = hit.kind === "club" ? (ui.clubHits || []).indexOf(food) : (ui.restaurantHits || []).indexOf(food);
      return `<div class="hit-row"><button type="button" class="food-hit" data-act="pick-unified" data-index="${index}">
        <span class="tag">${esc(tag)}</span><span class="hit-top"><span class="name">${esc(label)}</span>${pill}</span>
        <span class="meta">${esc(food.serving || "1 serving")} · ${fmtNum(food.calories)} cal · ${fmtNum(food.protein, 1)} g protein${note}</span>
      </button><button type="button" class="btn primary slim add-hit" data-act="log-unified" data-index="${index}" aria-label="Quick add">+</button><button type="button" class="info-btn" data-act="food-info" data-source="${source}" data-index="${sourceIndex}">Details</button></div>`;
    }
    const food = hit.item;
    const portion = sensiblePortion(food);
    const calories = Math.round((food.kcal100 * portion.grams) / 100);
    const protein = round1((food.pro100 * portion.grams) / 100);
    const sourceIndex = (ui.usdaHits || []).indexOf(food);
    const grade = gradeFoodRecord(food);
    const pill = `<span class="grade-pill ${gradeBand(grade.letter)}" data-testid="grade-pill" aria-hidden="true">${esc(grade.letter)}</span>`;
    return `<div class="hit-row"><button type="button" class="food-hit" data-act="pick-unified" data-index="${index}" data-cal="${esc(calories)}">
      <span class="hit-top"><span class="name">${esc(food.name)}</span>${pill}</span>
      <span class="meta">${esc(portion.label)} · ${fmtNum(calories)} cal · ${fmtNum(protein, 1)} g</span>
    </button><button type="button" class="btn primary slim add-hit" data-act="log-unified" data-index="${index}" aria-label="Quick add">+</button><button type="button" class="info-btn" data-act="food-info" data-source="usda" data-index="${sourceIndex}">Details</button></div>`;
  }
  function sensiblePortion(food) {
    const portions = food.portions || [];
    const natural = portions.find((portion) => portion.grams > 0 && !/^100 g$/i.test(portion.label) && !/^1 fl oz/i.test(portion.label));
    return natural || portions[0] || { label: "100 g", grams: 100 };
  }
  function usdaApiKey() {
    const key = store.data.settings && store.data.settings.usdaKey;
    return key && String(key).trim() ? String(key).trim() : "DEMO_KEY";
  }
  function normFoodName(value) {
    return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  }
  function takenFoodKeys() {
    const keys = new Set();
    (ui.clubHits || []).forEach((food) => {
      if (food.upc) keys.add("u:" + String(food.upc).replace(/\D/g, ""));
      keys.add("n:" + normFoodName((food.brand ? food.brand + " " : "") + food.name));
    });
    (ui.restaurantHits || []).forEach((food) => keys.add("n:" + normFoodName(food.restaurant + " " + food.name)));
    (ui.usdaHits || []).forEach((food) => keys.add("n:" + normFoodName(food.name)));
    return keys;
  }

  async function renderUsdaMatches(query) {
    const box = document.getElementById("usda-results");
    if (!box) return;
    if (query.length < 2) {
      box.innerHTML = "";
      return;
    }
    box.innerHTML = `<p class="hint">Looking up common foods…</p>`;
    try {
      const list = await ensureFoods();
      const current = document.getElementById("food-search");
      if (!current || current.value.trim() !== query) return;
      const place = document.getElementById("food-place");
      const placeId = place ? place.value : "";
      const hits = placeId ? [] : searchFoods(query, list);
      ui.usdaHits = hits;
      box.innerHTML = hits.length
        ? `<p class="result-label">Common foods</p>${hits.map((food, index) => foodHitButton(food, "usda", index)).join("")}`
        : placeId
          ? ""
          : `<p class="hint">No common foods match.</p>`;
      renderRestaurantMatches(query, placeId);
    } catch (err) {
      box.innerHTML = `<p class="hint">Common foods could not be loaded. You can still type the food below.</p>`;
    }
  }

  function renderRestaurantMatches(query, placeId) {
    const box = document.getElementById("restaurant-results");
    if (!box) return;
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (!restaurantsCache) {
      box.innerHTML = "";
      ensureRestaurants()
        .then(() => {
          const current = document.getElementById("food-search");
          if (current && current.value.trim().toLowerCase() === query.toLowerCase()) {
            fillRestaurantFilter();
            renderRestaurantMatches(query, placeId);
          }
        })
        .catch(() => {
          box.innerHTML = "";
        });
      return;
    }
    fillRestaurantFilter();
    const hits = [];
    restaurantsCache.forEach((restaurant) => {
      if (placeId && restaurant.id !== placeId) return;
      restaurant.items.forEach((item) => {
        const hay = (restaurant.name + " " + item.name).toLowerCase();
        if (!tokens.every((token) => hay.includes(token))) return;
        let score = 0;
        if (item.name.toLowerCase().startsWith(tokens[0])) score += 3;
        score -= item.name.length / 80;
        hits.push({ score, food: Object.assign({ restaurant: restaurant.name }, item) });
      });
    });
    hits.sort((a, b) => b.score - a.score || a.food.name.localeCompare(b.food.name));
    const top = hits.slice(0, 8).map((hit) => hit.food);
    ui.restaurantHits = top;
    box.innerHTML = top.length
      ? `<p class="result-label">Restaurant menus</p>${top.map((food, index) => foodHitButton(food, "restaurant", index)).join("")}`
      : `<p class="hint">No restaurant items match.</p>`;
  }

  function fillRestaurantFilter() {
    const select = document.getElementById("food-place");
    if (!select || select.dataset.ready === "1" || !restaurantsCache) return;
    const current = select.value;
    select.innerHTML =
      `<option value="">All restaurants and common foods</option>` +
      restaurantsCache
        .map((restaurant) => `<option value="${esc(restaurant.id)}">${esc(restaurant.name)}</option>`)
        .join("");
    select.value = current;
    select.dataset.ready = "1";
  }

  let clubsCache = null;
  let clubsLoading = null;
  function ensureClubs() {
    if (clubsCache) return Promise.resolve(clubsCache);
    if (!clubsLoading) {
      clubsLoading = fetch("./data/clubs.json")
        .then((res) => {
          if (!res.ok) throw new Error("clubs");
          return res.json();
        })
        .then((data) => {
          clubsCache = data.stores || [];
          return clubsCache;
        })
        .catch((err) => {
          clubsLoading = null;
          throw err;
        });
    }
    return clubsLoading;
  }
  function clubTitle(food) {
    const brand = String(food.brand || "").trim();
    const name = String(food.name || "").trim();
    if (!brand) return name;
    if (name.toLowerCase().indexOf(brand.toLowerCase()) === 0) return name;
    return brand + " " + name;
  }
  function clubHitButton(food, index) {
    const grade = gradeFoodRecord(Object.assign({ club: true }, food));
    const pill = `<span class="grade-pill ${gradeBand(grade.letter)}" data-testid="grade-pill" aria-hidden="true">${esc(grade.letter)}</span>`;
    const info = `<button type="button" class="info-btn" data-act="food-info" data-source="club" data-index="${index}">Details</button>`;
    return `<div class="hit-row"><button type="button" class="food-hit" data-act="pick-food" data-source="club" data-fixed="1"
      data-name="${esc(food.storeName + " " + clubTitle(food))}" data-cal="${esc(food.calories)}" data-pro="${esc(food.protein)}"
      data-serving="${esc(food.serving || "1 serving")}">
      <span class="tag">${esc(food.badge || food.storeName)}</span>
      <span class="hit-top"><span class="name">${esc(clubTitle(food))}</span>${pill}</span>
      <span class="meta">${esc(food.serving || "1 serving")} · ${fmtNum(food.calories)} cal · ${fmtNum(food.protein, 1)} g protein</span>
    </button>${info}</div>`;
  }
  function renderClubMatches(query) {
    const box = document.getElementById("club-results");
    if (!box) return;
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
    const storeEl = document.getElementById("food-store");
    const storeId = storeEl ? storeEl.value : "";
    if (query.length < 2) {
      box.innerHTML = "";
      ui.clubHits = [];
      return;
    }
    if (!clubsCache) {
      box.innerHTML = `<p class="hint">Loading club foods…</p>`;
      ensureClubs()
        .then(() => {
          const current = document.getElementById("food-search");
          if (current && current.value.trim().toLowerCase() === query.toLowerCase()) renderClubMatches(query);
        })
        .catch(() => {
          box.innerHTML = "";
        });
      return;
    }
    const hits = [];
    clubsCache.forEach((store) => {
      if (storeId && store.id !== storeId) return;
      (store.items || []).forEach((item) => {
        const hay = (store.name + " " + (item.brand || "") + " " + item.name).toLowerCase();
        if (!tokens.every((token) => hay.includes(token))) return;
        hits.push(Object.assign({ storeId: store.id, storeName: store.name, badge: store.name, club: true }, item));
      });
    });
    hits.sort((a, b) => a.name.localeCompare(b.name));
    ui.clubHits = hits.slice(0, 12);
    box.innerHTML = ui.clubHits.length
      ? `<p class="result-label">Costco and Sam's Club</p>${ui.clubHits.map((food, index) => clubHitButton(food, index)).join("")}`
      : "";
  }
  let drinksCache = null;
  let drinksLoading = null;
  function ensureDrinks() {
    if (drinksCache) return Promise.resolve(drinksCache);
    if (!drinksLoading) {
      drinksLoading = fetch("./data/drinks.json")
        .then((res) => {
          if (!res.ok) throw new Error("drinks");
          return res.json();
        })
        .then((data) => {
          drinksCache = data.items || [];
          return drinksCache;
        })
        .catch((err) => {
          drinksLoading = null;
          throw err;
        });
    }
    return drinksLoading;
  }
  function drinkHay(item) {
    return [item.name, item.brand, item.kind, item.serving].concat(item.synonyms || []).join(" ").toLowerCase();
  }
  function drinkScore(item, query) {
    const name = item.name.toLowerCase();
    let score = 0;
    if ((item.synonyms || []).some((word) => word === query)) score += 30;
    if (name === query) score += 24;
    if (name.startsWith(query)) score += 8;
    if (item.name === "Michelob Ultra" && query.indexOf("ultra") >= 0) score += 12;
    if (item.name === "My Old Fashioned" && (query === "old fashioned" || query === "my old fashioned" || query.indexOf("buffalo trace") >= 0)) score += 60;
    if (item.name === "Old Fashioned" && (query.indexOf("old") >= 0 || query === "bourbon")) score += 14;
    if (item.kind === "beer") score += 1;
    return score;
  }
  function renderDrinkMatches(query) {
    const box = document.getElementById("drink-results");
    if (!box) return;
    const text = String(query || "").trim().toLowerCase();
    const tokens = text.split(/\s+/).filter(Boolean);
    const showAll = ui.drinksOnly && text.length < 2;
    if (!showAll && text.length < 2) {
      box.innerHTML = "";
      ui.drinkHits = [];
      return;
    }
    if (!drinksCache) {
      box.innerHTML = `<p class="hint">Loading drinks…</p>`;
      ensureDrinks()
        .then(() => {
          const current = document.getElementById("food-search");
          if (current && current.value.trim().toLowerCase() === text) renderDrinkMatches(current.value);
          else if (ui.drinksOnly && !text) renderDrinkMatches("");
        })
        .catch(() => {
          box.innerHTML = "";
        });
      return;
    }
    const hits = drinksCache.filter((item) => showAll || tokens.every((token) => drinkHay(item).includes(token)));
    hits.sort((a, b) => {
      if (!text) {
        if (a.name === "Michelob Ultra") return -1;
        if (b.name === "Michelob Ultra") return 1;
        if (a.name === "My Old Fashioned") return -1;
        if (b.name === "My Old Fashioned") return 1;
        if (a.name === "Old Fashioned") return -1;
        if (b.name === "Old Fashioned") return 1;
      }
      return drinkScore(b, text) - drinkScore(a, text) || a.name.localeCompare(b.name);
    });
    ui.drinkHits = hits.slice(0, 16);
    box.innerHTML = ui.drinkHits.length
      ? `<p class="result-label">Drinks</p>${ui.drinkHits.map((drink, index) => drinkHitButton(drinkDisplay(drink), index)).join("")}`
      : "";
  }
  function drinkDisplay(drink) {
    if (!drink || !drink.builder) return drink;
    const built = composeOldFashioned(drink.defaults || {}, drink);
    return Object.assign({}, drink, {
      calories: built.calories,
      carb: built.carb,
      protein: built.protein,
      fat: built.fat,
      sugar: built.sugar,
      serving: built.serving,
    });
  }
  function drinkHitButton(drink, index) {
    const protein = drink.proteinNote ? drink.proteinNote + " g protein" : fmtNum(drink.protein, 1) + " g protein";
    const carbs = drink.carb == null ? "" : " · " + fmtNum(drink.carb, 1) + " g carbs";
    return `<div class="hit-row"><button type="button" class="food-hit" data-act="pick-drink" data-index="${index}">
      <span class="tag">Drink</span>
      <span class="hit-top"><span class="name">${esc(drink.name)}</span></span>
      <span class="meta">${esc(drink.serving)} · ${fmtNum(drink.calories)} cal${carbs} · ${protein}</span>
    </button><button type="button" class="btn primary slim add-hit" data-act="log-drink" data-index="${index}" aria-label="Quick add">+</button></div>`;
  }
  // Old Fashioned math. Spirit grams and energy are USDA. Bitters and rich-syrup density are labeled estimates.
  const OF_SPIRITS = {
    80: { kcal100: 231, fdc: "174815" },
    86: { kcal100: 250, fdc: "174819" },
    90: { kcal100: 263, fdc: "171920" },
    94: { kcal100: 275, fdc: "173663" },
    100: { kcal100: 295, fdc: "173664" },
  };
  const OF_DASH_KCAL = 0.8 * 0.447 * 0.7893 * 6.93;
  const OF_SUGAR_G = 188 / 48;
  function ofSpirit(proof, oz) {
    const row = OF_SPIRITS[proof];
    return row.kcal100 * 27.8 * oz / 100;
  }
  function ofSugarTsp() {
    return {
      kcal: OF_SUGAR_G * 385 / 100,
      carb: OF_SUGAR_G * 99.6 / 100,
      sugar: OF_SUGAR_G * 99.8 / 100,
      grams: OF_SUGAR_G,
    };
  }
  function ofSimple(oz) {
    const grams = 40 * oz;
    const kcal = grams * 184 / 100;
    return { grams, kcal, sugar: kcal * 99.8 / 385, carb: kcal * 99.6 / 385 };
  }
  function ofRich(oz) {
    const density = 1.32239 + 0.7 * (1.32852 - 1.32239);
    const mass = oz * 29.5735295625 * density;
    const sugarMass = mass * (2 / 3);
    return {
      grams: mass,
      kcal: sugarMass * 385 / 100,
      sugar: sugarMass * 99.8 / 100,
      carb: sugarMass * 99.6 / 100,
    };
  }
  function ofCherries(kind, count) {
    const row = kind === "fresh"
      ? { grams: 8.2, kcal100: 63, carb100: 16.01, sugar100: 12.82, pro100: 1.06, fat100: 0.2, label: "fresh sweet cherries" }
      : { grams: 5, kcal100: 165, carb100: 41.97, sugar100: 38.77, pro100: 0.22, fat100: 0.21, label: "jarred maraschino cherries, drained" };
    const n = Math.max(0, Number(count) || 0);
    const f = n * row.grams / 100;
    return {
      kcal: row.kcal100 * f,
      carb: row.carb100 * f,
      sugar: row.sugar100 * f,
      protein: row.pro100 * f,
      fat: row.fat100 * f,
      grams: n * row.grams,
      label: row.label,
      each: row.grams,
      count: n,
    };
  }
  function ofSweet(id) {
    if (id === "cube") {
      const tsp = ofSugarTsp();
      return Object.assign(tsp, { label: "1 sugar cube, counted as 1 tsp granulated sugar (" + round1(tsp.grams) + " g, " + round1(tsp.sugar) + " g sugar)" });
    }
    if (id === "simple-0.25" || id === "simple-0.5" || id === "simple-0.75") {
      const oz = Number(id.split("-")[1]);
      const row = ofSimple(oz);
      return Object.assign(row, { label: oz + " fl oz simple syrup (" + round1(row.grams) + " g, " + round1(row.sugar) + " g sugar)" });
    }
    if (id === "rich-0.5") {
      const row = ofRich(0.5);
      return Object.assign(row, { label: "0.5 fl oz rich syrup, 2:1 by weight (" + round1(row.grams) + " g, " + round1(row.sugar) + " g sugar)" });
    }
    const tsp = ofSugarTsp();
    return Object.assign(tsp, { label: "1 tsp granulated sugar (" + round1(tsp.grams) + " g, " + round1(tsp.sugar) + " g sugar)" });
  }
  function composeOldFashioned(spec, drink) {
    const mine = drink && drink.builder === "mine";
    const proof = Number(spec.proof) || (mine ? 90 : 80);
    const oz = Number(spec.oz) || (mine ? 2 : 2);
    const sweetId = spec.sweetener || (mine ? "simple-0.5" : "tsp");
    const dashes = Number(spec.dashes) || (mine ? 5 : 2);
    const cherryKind = spec.cherry === "fresh" ? "fresh" : "jarred";
    const cherryCount = spec.cherries == null ? (mine ? 2 : 0) : Number(spec.cherries);
    const spiritKcal = ofSpirit(proof, oz);
    const sweet = ofSweet(sweetId);
    const bittersKcal = dashes * OF_DASH_KCAL;
    const cherries = ofCherries(cherryKind, cherryCount);
    const spiritName = mine
      ? "Buffalo Trace Kentucky Straight Bourbon, " + oz + " fl oz, 90 proof"
      : "Bourbon or whiskey, " + oz + " fl oz, " + proof + " proof";
    const lines = [
      spiritName + ": " + spiritKcal.toFixed(1) + " kcal. " + (mine
        ? "Proof 90 (45%) is from buffalotracedistillery.com. Energy is the USDA 90-proof distilled spirits row, 263 kcal/100 g, 27.8 g per fl oz, FDC 171920."
        : "USDA distilled spirits, " + OF_SPIRITS[proof].kcal100 + " kcal/100 g, 27.8 g per fl oz, FDC " + OF_SPIRITS[proof].fdc + "."),
      "Sweetener, " + sweet.label + ": " + sweet.kcal.toFixed(1) + " kcal. " + (String(sweetId).indexOf("rich") === 0
        ? "Rich syrup is 2 parts USDA granulated sugar (FDC 334247, 385 kcal and 99.8 g sugar per 100 g) to 1 part water by weight. Assumption: density 1.3267 g/ml, the 20°C sucrose table between 66% and 67% w/w. Water is 0 kcal."
        : String(sweetId).indexOf("simple") === 0
          ? "USDA food Simple syrup, 184 kcal/100 g, 1 cup = 320 g so 1 fl oz = 40 g. Assumption: the calories are from granulated sugar, FDC 334247, so sugar grams are calories × 99.8/385."
          : "Granulated sugar is USDA FDC 334247, 385 kcal and 99.8 g sugar per 100 g. One teaspoon is 1/48 of the published 188 g cup. A sugar cube uses that same teaspoon because this set has no cube weight."),
      "Angostura bitters, " + dashes + " dashes: " + bittersKcal.toFixed(1) + " kcal. Estimate: 0.8 ml per dash, 44.7% ABV, ethanol 0.7893 g/ml at 20°C, and the USDA alcohol factor 6.93 kcal/g. Retail panels list 0 g carbohydrate per 1/2 teaspoon, so no sugar is added.",
      cherries.count
        ? cherries.label + ", " + cherries.count + " × " + cherries.each + " g: " + cherries.kcal.toFixed(1) + " kcal. " + (cherryKind === "fresh"
          ? "USDA Cherries, sweet, raw, FDC 171719, 63 kcal/100 g. The published cherry is 8.2 g. Jarred cherries are higher."
          : "USDA Maraschino cherries, canned, drained, FDC 167766, 165 kcal/100 g. The published cherry is 5 g. Fresh sweet cherries are lower.")
        : "Cherries: 0.",
      "Orange peel: 0 kcal. Garnish only.",
    ];
    if (mine) lines.push(spec.smoked ? "Smoked: noted, 0 kcal." : "Smoked: off, 0 kcal.");
    const sum = spiritKcal + sweet.kcal + bittersKcal + cherries.kcal;
    lines.push("Total " + Math.round(sum) + " kcal, calculated from your recipe.");
    return {
      calories: Math.round(sum),
      protein: round1(cherries.protein),
      carb: round1(sweet.carb + cherries.carb),
      fat: round1(cherries.fat),
      sugar: round1(sweet.sugar + cherries.sugar),
      serving: oz + " fl oz spirit",
      recipe: lines.join("\n"),
    };
  }
  function segButtons(key, choices, current) {
    return `<div class="seg wrap">${choices.map((choice) => {
      const value = choice.value != null ? choice.value : choice;
      const label = choice.label != null ? choice.label : choice;
      const on = String(current) === String(value);
      return `<button type="button" data-act="drink-opt" data-key="${key}" data-value="${value}" aria-pressed="${on}">${label}</button>`;
    }).join("")}</div>`;
  }
  function paintBuiltDrink() {
    const drink = ui.currentDrink;
    const spec = ui.drinkSpec || {};
    const built = composeOldFashioned(spec, drink);
    ui.drinkBuilt = built;
    const mine = drink.builder === "mine";
    ui.foodBase = {
      fixed: true,
      club: true,
      drink: true,
      name: (document.getElementById("food-name") || {}).value || drink.name,
      perCalories: built.calories,
      perProtein: built.protein,
      servingLabel: built.serving,
      grams: 0,
      ingredients: built.recipe,
      units: [{ key: "each", label: "1 drink", gramsEach: 0 }],
      menu: { carb: built.carb, fat: built.fat, sugar: built.sugar, protein: built.protein },
    };
    const name = document.getElementById("food-name");
    if (name && !ui.drinkNameEdited) name.value = drink.name;
    const box = document.getElementById("serving-adjust");
    const unitSelect = document.getElementById("food-unit");
    const amount = document.getElementById("food-servings");
    if (unitSelect) {
      unitSelect.innerHTML = `<option value="each">1 drink</option>`;
      unitSelect.disabled = false;
      unitSelect.value = "each";
    }
    if (amount && document.activeElement !== amount) {
      amount.disabled = false;
      if (!amount.value || Number(amount.value) <= 0) amount.value = "1";
    }
    if (box) box.hidden = false;
    showPortionPanel();
    const ingredients = document.getElementById("food-ingredients");
    if (ingredients) ingredients.value = built.recipe;
    const pourRow = document.getElementById("pour-row");
    if (pourRow) {
      pourRow.hidden = false;
      const sweetener = spec.sweetener || (mine ? "simple-0.5" : "tsp");
      pourRow.innerHTML = `<div class="drink-build" data-testid="drink-build">
        ${mine ? "" : `<p class="hint">Bourbon proof</p>${segButtons("proof", [80, 86, 90, 94, 100], spec.proof)}
        <p class="hint">Pour</p>${segButtons("oz", [1.5, 2, 2.5, 3], spec.oz)}
        <label class="hint" for="drink-sweet">Sweetener</label>
        <select id="drink-sweet" data-act="drink-sweet">
          <option value="tsp" ${sweetener === "tsp" ? "selected" : ""}>1 tsp sugar</option>
          <option value="cube" ${sweetener === "cube" ? "selected" : ""}>1 sugar cube</option>
          <option value="simple-0.25" ${sweetener === "simple-0.25" ? "selected" : ""}>0.25 oz simple syrup</option>
          <option value="simple-0.5" ${sweetener === "simple-0.5" ? "selected" : ""}>0.5 oz simple syrup</option>
          <option value="simple-0.75" ${sweetener === "simple-0.75" ? "selected" : ""}>0.75 oz simple syrup</option>
          <option value="rich-0.5" ${sweetener === "rich-0.5" ? "selected" : ""}>0.5 oz rich 2:1 syrup</option>
        </select>`}
        <p class="hint">Angostura dashes. The dash size is an estimate.</p>
        ${segButtons("dashes", mine ? [4, 5] : [2, 3, 4, 5, 6], spec.dashes)}
        ${mine ? "" : `<p class="hint">Cocktail cherries</p>${segButtons("cherries", [0, 1, 2, 3], spec.cherries)}`}
        <p class="hint">Cherry type. Jarred and fresh use different USDA rows.</p>
        ${segButtons("cherry", [{ value: "jarred", label: "Jarred" }, { value: "fresh", label: "Fresh" }], spec.cherry || "jarred")}
        ${mine ? `<button type="button" data-act="drink-opt" data-key="smoked" aria-pressed="${spec.smoked ? "true" : "false"}">Smoked, 0 kcal</button>` : `<button type="button" class="btn secondary" data-act="drink-preset" data-testid="bar-preset">Bar-style preset</button>`}
        <button type="button" class="btn secondary" data-act="save-drink-recipe" data-testid="save-recipe">Save recipe</button>
        <p class="breakdown hint" data-testid="drink-breakdown">${esc(built.recipe)}</p>
      </div>`;
    }
    refreshQty();
  }
  function applyDrink(drink, oz) {
    if (drink && drink.builder) {
      ui.currentDrink = drink;
      ui.drinkNameEdited = false;
      ui.drinkSpec = Object.assign({}, drink.defaults || {});
      if (oz) ui.drinkSpec.oz = Number(oz);
      paintBuiltDrink();
      return;
    }
    const pour = oz && drink.pours ? drink.pours[String(oz)] : null;
    const totals = pour || drink;
    const serving = pour ? oz + " fl oz spirit" : drink.serving;
    ui.foodBase = {
      fixed: true,
      club: true,
      drink: true,
      name: drink.name,
      perCalories: Number(totals.calories) || 0,
      perProtein: Number(totals.protein) || 0,
      servingLabel: serving,
      grams: drink.grams || 0,
      ingredients: drink.recipe || "",
      units: [{ key: "each", label: serving, gramsEach: drink.grams || 0 }],
      menu: {
        carb: totals.carb,
        fat: totals.fat,
        sugar: totals.sugar,
        na: totals.na,
        protein: totals.protein,
      },
    };
    const name = document.getElementById("food-name");
    const box = document.getElementById("serving-adjust");
    const unitSelect = document.getElementById("food-unit");
    const amount = document.getElementById("food-servings");
    if (name) name.value = drink.name;
    if (unitSelect) {
      unitSelect.innerHTML = `<option value="each">${esc(serving)}</option>`;
      unitSelect.disabled = false;
      unitSelect.value = "each";
    }
    if (amount) {
      amount.disabled = false;
      amount.value = "1";
    }
    if (box) box.hidden = false;
    showPortionPanel();
    const ingredients = document.getElementById("food-ingredients");
    if (ingredients && drink.recipe) ingredients.value = drink.recipe;
    const pourRow = document.getElementById("pour-row");
    if (pourRow) {
      pourRow.hidden = !drink.pours;
      pourRow.innerHTML = drink.pours
        ? `<p class="hint">Spirit pour. Numbers are calculated from the recipe.</p><div class="seg">${[1.5, 2, 3]
            .map(
              (choice) =>
                `<button type="button" data-act="drink-pour" data-index="${ui.drinkHits.indexOf(drink)}" data-oz="${choice}" aria-pressed="${Number(oz || drink.defaultOz) === choice}">${choice} oz</button>`
            )
            .join("")}</div>`
        : "";
    }
    refreshQty();
    ui.currentDrink = drink;
    ui.currentPour = oz || drink.defaultOz || null;
  }
  function renderSavedMatches(query) {
    const box = document.getElementById("saved-results");
    if (!box) return;
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (query.length < 2) {
      box.innerHTML = "";
      ui.savedHits = [];
      return;
    }
    const hits = (store.data.foodCache || []).filter((food) => {
      const hay = ((food.brand || "") + " " + food.name).toLowerCase();
      return tokens.every((token) => hay.includes(token));
    }).slice(0, 6);
    ui.savedHits = hits;
    box.innerHTML = hits.length
      ? `<p class="result-label">Saved on this device</p>${hits.map((food, index) => `<div class="hit-row"><button type="button" class="food-hit" data-act="pick-saved" data-index="${index}"><span class="tag">Saved</span><span class="name">${esc(food.name)}</span><span class="meta">${esc(food.serving || "")}</span></button></div>`).join("")}`
      : "";
  }
  function listed(value, unit) {
    if (value == null || !Number.isFinite(Number(value))) return "not listed";
    const text = fmtNutrient(value, unit || "");
    return unit ? text + " " + unit : text;
  }
  function finiteNut(value) {
    if (value == null || value === "") return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  function usdaNumber(food, test) {
    const rows = food.foodNutrients || [];
    let fallback = null;
    for (const row of rows) {
      const name = String(row.nutrientName || "").toLowerCase();
      const unit = String(row.unitName || "").toLowerCase();
      if (!test(name, unit)) continue;
      const value = finiteNut(row.value);
      if (value == null) continue;
      if (unit === "kcal") return value;
      fallback = value;
    }
    return fallback;
  }
  function usdaToBase(food) {
    const brand = String(food.brandName || food.brandOwner || "").trim();
    const description = String(food.description || "").trim();
    const name = (brand && description ? brand + " " + description : description || brand).slice(0, 140);
    if (!name) return null;
    const label = food.labelNutrients || {};
    const labelNum = (key) => (label[key] && finiteNut(label[key].value) != null ? Number(label[key].value) : null);
    let calories = labelNum("calories");
    let protein = labelNum("protein");
    let fat = labelNum("fat");
    let sat = labelNum("saturatedFat");
    let trans = labelNum("transFat");
    let carb = labelNum("carbohydrates");
    let fiber = labelNum("fiber");
    let sugar = labelNum("sugars");
    let added = labelNum("addedSugar");
    let na = labelNum("sodium");
    let chol = labelNum("cholesterol");
    const per100 = calories == null;
    if (per100) {
      calories = usdaNumber(food, (name, unit) => name.startsWith("energy") && unit !== "kj");
      protein = usdaNumber(food, (name) => name === "protein");
      fat = usdaNumber(food, (name) => name.indexOf("total lipid") === 0);
      sat = usdaNumber(food, (name) => name.indexOf("fatty acids, total saturated") === 0);
      trans = usdaNumber(food, (name) => name.indexOf("fatty acids, total trans") === 0);
      carb = usdaNumber(food, (name) => name.startsWith("carbohydrate"));
      fiber = usdaNumber(food, (name) => name.startsWith("fiber"));
      sugar = usdaNumber(food, (name) => name.indexOf("sugar") >= 0 && name.indexOf("added") < 0);
      added = usdaNumber(food, (name) => name.indexOf("added") >= 0 && name.indexOf("sugar") >= 0);
      na = usdaNumber(food, (name) => name.startsWith("sodium"));
      chol = usdaNumber(food, (name) => name.startsWith("cholesterol"));
    }
    if (calories == null && protein == null) return null;
    const unit = String(food.servingSizeUnit || "").toLowerCase();
    const grams = finiteNut(food.servingSize);
    const household = String(food.householdServingFullText || "").trim();
    let gramOut = 100;
    let serving = household || "100 g";
    if (!per100 && grams && grams > 0 && (unit === "g" || unit === "grm")) gramOut = grams;
    if (per100 && grams && grams > 0 && (unit === "g" || unit === "grm")) {
      const factor = grams / 100;
      const scale = (value) => (value == null ? null : value * factor);
      calories = scale(calories);
      protein = scale(protein);
      fat = scale(fat);
      sat = scale(sat);
      trans = scale(trans);
      carb = scale(carb);
      fiber = scale(fiber);
      sugar = scale(sugar);
      added = scale(added);
      na = scale(na);
      chol = scale(chol);
      gramOut = grams;
      if (!household) serving = Math.round(grams) + " g";
    }
    const kcal100 = gramOut > 0 && calories != null ? (calories * 100) / gramOut : calories;
    const pro100 = gramOut > 0 && protein != null ? (protein * 100) / gramOut : protein;
    return {
      name,
      brand,
      upc: food.gtinUpc ? String(food.gtinUpc) : "",
      badge: "USDA",
      source: "https://fdc.nal.usda.gov/food-details/" + food.fdcId + "/nutrients",
      serving,
      grams: Math.round(gramOut),
      calories: calories == null ? null : Math.round(calories),
      protein: protein == null ? null : round1(protein),
      kcal100: kcal100 == null ? 0 : kcal100,
      pro100: pro100 == null ? 0 : pro100,
      portions: [{ label: serving, grams: Math.round(gramOut) }],
      ingredients: food.ingredients ? String(food.ingredients).slice(0, 1200) : "",
      nut: {
        src: "fdc",
        fdc: food.fdcId,
        nova: novaFromName(name),
        how: food.ingredients ? "listed" : "name",
        simple: false,
        fat, sat, trans, carb, fiber, sugar, added, na, chol,
      },
    };
  }
  async function searchUsdaLive(query) {
    const box = document.getElementById("usda-live-results");
    const status = document.getElementById("live-status");
    if (!box || !status) return;
    if (query.length < 2) {
      box.innerHTML = "";
      status.textContent = "";
      return;
    }
    if (typeof navigator.onLine === "boolean" && navigator.onLine === false) {
      status.textContent = "You're offline. Club items, common foods, and foods you already opened still work.";
      box.innerHTML = "";
      return;
    }
    const seq = ++usdaSeq;
    status.textContent = "Searching USDA FoodData Central…";
    box.innerHTML = "";
    try {
      const url =
        "https://api.nal.usda.gov/fdc/v1/foods/search?api_key=" +
        encodeURIComponent(usdaApiKey()) +
        "&query=" +
        encodeURIComponent(query) +
        "&dataType=Foundation,SR%20Legacy,Branded&pageSize=8";
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      if (seq !== usdaSeq) return;
      if (!res.ok) throw new Error("usda");
      const data = await res.json();
      const taken = takenFoodKeys();
      const hits = [];
      (data.foods || []).forEach((food) => {
        const base = usdaToBase(food);
        if (!base) return;
        const upcKey = base.upc ? "u:" + String(base.upc).replace(/\D/g, "") : "";
        const nameKey = "n:" + normFoodName(base.name);
        if ((upcKey && taken.has(upcKey)) || taken.has(nameKey)) return;
        taken.add(nameKey);
        hits.push(base);
      });
      ui.usdaLiveHits = hits.slice(0, 8);
      if (!ui.usdaLiveHits.length) {
        status.textContent = "No USDA matches.";
        box.innerHTML = "";
        return;
      }
      status.textContent = "USDA FoodData Central";
      box.innerHTML = ui.usdaLiveHits.map((food, index) => foodHitButton(Object.assign({ badge: "USDA" }, food), "usda-live", index)).join("");
    } catch (err) {
      if (seq !== usdaSeq) return;
      status.textContent = "USDA search is unavailable right now. Club items, common foods, and Open Food Facts still work.";
      box.innerHTML = "";
    }
  }

  async function searchBrands(query) {
    const status = document.getElementById("brand-status");
    const box = document.getElementById("brand-results");
    if (!status || !box) return;
    if (query.length < 2) {
      status.textContent = "";
      box.innerHTML = "";
      return;
    }
    if (typeof navigator.onLine === "boolean" && navigator.onLine === false) {
      status.textContent = "You're offline. Brand search needs a connection. Common foods still work.";
      box.innerHTML = "";
      return;
    }
    const seq = ++searchSeq;
    status.textContent = "Searching brands…";
    box.innerHTML = "";
    try {
      const url =
        "https://world.openfoodfacts.org/cgi/search.pl?search_terms=" +
        encodeURIComponent(query) +
        "&search_simple=1&action=process&json=1&page_size=8&fields=code,product_name,brands,nutriments,serving_size,serving_quantity,ingredients_text,nova_group,labels_tags&" +
        OFF_QUERY;
      const res = await fetch(url, { headers: { Accept: "application/json" } });
      if (seq !== searchSeq) return;
      if (!res.ok) throw new Error("brand search");
      const data = await res.json();
      const hits = (Array.isArray(data.products) ? data.products : []).map(productToBase).filter(Boolean).slice(0, 8);
      if (!hits.length) {
        status.textContent = "No brand matches.";
        box.innerHTML = "";
        return;
      }
      status.textContent = "Brands from Open Food Facts";
      const taken = takenFoodKeys();
      ui.offHits = hits.filter((food) => {
        const upcKey = food.upc ? "u:" + String(food.upc).replace(/\D/g, "") : "";
        const nameKey = "n:" + normFoodName(food.name);
        if ((upcKey && taken.has(upcKey)) || taken.has(nameKey)) return false;
        taken.add(nameKey);
        return true;
      });
      box.innerHTML = ui.offHits.length
        ? `<p class="result-label">Open Food Facts</p>${ui.offHits.map((food, index) => foodHitButton(Object.assign({ badge: "Open Food Facts" }, food), "off", index)).join("")}`
        : "";
      if (!ui.offHits.length) status.textContent = "No brand matches.";
    } catch (err) {
      if (seq !== searchSeq) return;
      status.textContent = "Brand search is unavailable right now. Common foods and manual entry still work.";
      box.innerHTML = "";
    }
  }

  function upcCheckDigit(body) {
    const digits = String(body || "").replace(/\D/g, "").split("").map(Number);
    const width = digits.length + 1;
    let sum = 0;
    digits.forEach((digit, index) => {
      const fromLeft = index + 1;
      const weight = width % 2 === 0 ? (fromLeft % 2 === 0 ? 1 : 3) : fromLeft % 2 === 0 ? 3 : 1;
      sum += digit * weight;
    });
    return String((10 - (sum % 10)) % 10);
  }
  function expandUpcE(code) {
    const digits = String(code || "").replace(/\D/g, "");
    if (digits.length !== 8 && digits.length !== 6) return "";
    const system = digits.length === 8 ? digits.charAt(0) : "0";
    const data = digits.length === 8 ? digits.slice(1, 7) : digits;
    if (system !== "0" && system !== "1") return "";
    const d = data.split("");
    let middle = "";
    if (d[5] === "0" || d[5] === "1" || d[5] === "2") middle = d[0] + d[1] + d[5] + "0000" + d[2] + d[3] + d[4];
    else if (d[5] === "3") middle = d[0] + d[1] + d[2] + "00000" + d[3] + d[4];
    else if (d[5] === "4") middle = d[0] + d[1] + d[2] + d[3] + "00000" + d[4];
    else middle = d[0] + d[1] + d[2] + d[3] + d[4] + "0000" + d[5];
    const body = system + middle;
    return body + upcCheckDigit(body);
  }
  function barcodeVariants(raw) {
    const digits = String(raw || "").replace(/\D/g, "");
    const found = [];
    const add = (code) => {
      const clean = String(code || "").replace(/\D/g, "");
      if (clean.length < 8 || clean.length > 14 || found.indexOf(clean) !== -1) return;
      found.push(clean);
    };
    add(digits);
    let shorter = digits;
    while (shorter.length > 12 && shorter.charAt(0) === "0") {
      shorter = shorter.slice(1);
      add(shorter);
    }
    if (digits.length === 12) add("0" + digits);
    if (digits.length === 13 && digits.charAt(0) === "0") add(digits.slice(1));
    if (digits.length === 11) {
      const upc = digits + upcCheckDigit(digits);
      add(upc);
      add("0" + upc);
    }
    if (digits.length === 8 || digits.length === 6) {
      const expanded = expandUpcE(digits);
      add(expanded);
      if (expanded.length === 12) add("0" + expanded);
    }
    found.slice().forEach((code) => {
      if (code.length < 14) add(("00000000000000" + code).slice(-14));
    });
    return found;
  }
  function upcMatches(stored, scanned) {
    const left = barcodeVariants(stored);
    const right = barcodeVariants(scanned);
    return right.some((code) => left.indexOf(code) !== -1);
  }
  function setBarcodeDebug(lines) {
    const el = document.getElementById("barcode-debug");
    if (el) el.textContent = lines.filter(Boolean).join("\n");
  }
  function findBarcodeLocal(code) {
    const labelKey = Object.keys(store.data.upcFoods || {}).find((key) => upcMatches(key, code));
    if (labelKey) {
      const label = store.data.upcFoods[labelKey];
      const manual = {};
      if (label.carb != null) manual.carb = label.carb;
      if (label.fat != null) manual.fat = label.fat;
      if (label.fiber != null) manual.fiber = label.fiber;
      return {
        fixed: true,
        label: true,
        club: true,
        name: label.name,
        upc: labelKey,
        badge: "Label",
        source: "Saved from the package label",
        calories: label.calories,
        protein: label.protein,
        carb: label.carb,
        fat: label.fat,
        fiber: label.fiber,
        serving: label.serving || "1 serving",
        ingredients: label.ingredients,
        menu: manual,
      };
    }
    const saved = (store.data.foodCache || []).find((food) => food.upc && upcMatches(food.upc, code));
    if (saved) {
      return saved.fixed || saved.menu
        ? {
            fixed: true,
            club: true,
            name: saved.name,
            brand: saved.brand,
            upc: saved.upc,
            badge: saved.badge || "Saved",
            source: saved.source,
            calories: saved.calories,
            protein: saved.protein,
            serving: saved.serving,
            ingredients: saved.ingredients,
            nova: saved.nova,
            organic: saved.organic,
            menu: saved.menu,
          }
        : saved;
    }
    if (!clubsCache) return null;
    for (const store of clubsCache) {
      const hit = (store.items || []).find((item) => item.upc && upcMatches(item.upc, code));
      if (!hit) continue;
      return {
        fixed: true,
        club: true,
        name: (hit.brand ? hit.brand + " " : "") + hit.name,
        brand: hit.brand,
        upc: hit.upc,
        badge: store.name,
        source: hit.source,
        calories: hit.calories,
        protein: hit.protein,
        serving: hit.serving,
        ingredients: hit.ingredients,
        nova: hit.nova,
        organic: hit.organic,
        menu: Object.assign({ storeName: store.name, club: true }, hit),
      };
    }
    return null;
  }
  function barcodeMissMessage(code) {
    return "Read " + code + ". No product matched saved foods, Open Food Facts, or USDA. Type the food name in search, or add it by hand.";
  }
  async function lookupOffBarcode(code) {
    const urls = [
      "https://world.openfoodfacts.org/api/v2/product/" +
        encodeURIComponent(code) +
        ".json?fields=code,product_name,brands,nutriments,serving_size,serving_quantity,ingredients_text,nova_group,labels_tags,status&" +
        OFF_QUERY,
      "https://world.openfoodfacts.org/api/v0/product/" + encodeURIComponent(code) + ".json",
    ];
    let sawResponse = false;
    let sawError = false;
    for (const url of urls) {
      try {
        const res = await fetch(url, { headers: { Accept: "application/json" } });
        if (!res.ok) {
          sawError = true;
          continue;
        }
        sawResponse = true;
        const data = await res.json();
        if (!data || data.status === 0 || !data.product) continue;
        const base = productToBase(data.product);
        if (base) return base;
      } catch (err) {
        sawError = true;
      }
    }
    if (!sawResponse && sawError) throw new Error("barcode");
    return null;
  }
  function cacheFoodPack(list) {
    if (!window.indexedDB || !list || !list.length) return;
    const req = indexedDB.open("fittrack-foods", 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("pack")) db.createObjectStore("pack");
    };
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction("pack", "readwrite");
      tx.objectStore("pack").put(
        list.map((food) => ({
          name: food.name,
          kcal100: food.kcal100,
          pro100: food.pro100,
          portions: food.portions,
          hay: food.hay,
          common: !!food.common,
        })),
        "list"
      );
      tx.oncomplete = () => db.close();
    };
  }
  function mealForNow(now = new Date()) {
    const hour = now.getHours();
    if (hour < 11) return "breakfast";
    if (hour < 15) return "lunch";
    if (hour < 21) return "dinner";
    return "snack";
  }
  function mealLabel(id) {
    return { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snack: "Snacks" }[id] || "Logged";
  }
  function showInlineLabel(code) {
    offerLabelSave(true);
    const form = document.getElementById("label-form");
    if (!form) return;
    form.hidden = false;
    const hidden = form.querySelector('[name="code"]');
    const key = canonicalUpc(code) || String(code || "").replace(/\D/g, "");
    if (hidden) hidden.value = key;
    const note = form.querySelector("[data-label-code]");
    if (note) note.textContent = "Scanned " + key + ". Enter the label so the next scan finds it.";
    form.scrollIntoView({ block: "nearest" });
  }
  async function lookupUsdaBarcode(code) {
    const url =
      "https://api.nal.usda.gov/fdc/v1/foods/search?api_key=" +
      encodeURIComponent(usdaApiKey()) +
      "&query=" +
      encodeURIComponent(code) +
      "&dataType=Branded&pageSize=8";
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error("usda barcode");
    const data = await res.json();
    const foods = data.foods || [];
    const hit = foods.find((food) => food.gtinUpc && upcMatches(food.gtinUpc, code));
    return hit ? usdaToBase(hit) : null;
  }
  async function lookupBarcode(raw) {
    const status = document.getElementById("barcode-status");
    const input = document.getElementById("food-barcode");
    const variants = barcodeVariants(raw);
    const shown = variants[0] || String(raw || "").replace(/\D/g, "");
    if (input && shown) input.value = shown;
    const tried = ["Scanned: " + String(raw || "").trim(), "Codes tried: " + (variants.join(", ") || "(none)")];
    offerLabelSave(false);
    if (!variants.length) {
      if (status) status.textContent = "That is not a full barcode. Type at least 8 digits, or take a photo of the bars.";
      setBarcodeDebug(tried);
      return;
    }
    if (!clubsCache) {
      try {
        await ensureClubs();
      } catch (err) {
        tried.push("Curated foods could not be loaded.");
      }
    }
    const local = findBarcodeLocal(shown);
    tried.push(local ? "Saved or curated foods: found." : "Saved or curated foods: not found.");
    if (local) {
      applyFoodBase(local);
      if (status) status.textContent = "Filled from foods saved on this device.";
      setBarcodeDebug(tried);
      return;
    }
    if (typeof navigator.onLine === "boolean" && navigator.onLine === false) {
      if (status) status.textContent = "Read " + shown + ". You're offline, and that code is not in the saved foods. Add it from the label below.";
      showInlineLabel(shown);
      setBarcodeDebug(tried);
      return;
    }
    if (status) status.textContent = "Looking up " + shown + "…";
    let offlineApi = false;
    for (const code of variants) {
      tried.push("Open Food Facts " + code);
      try {
        const base = await lookupOffBarcode(code);
        if (base) {
          tried[tried.length - 1] += ": found.";
          applyFoodBase(base);
          if (status) status.textContent = "Filled from Open Food Facts.";
          setBarcodeDebug(tried);
          return;
        }
        tried[tried.length - 1] += ": not found.";
      } catch (err) {
        tried[tried.length - 1] += ": unavailable.";
        offlineApi = true;
      }
    }
    for (const code of variants) {
      tried.push("USDA " + code);
      try {
        const base = await lookupUsdaBarcode(code);
        if (base) {
          tried[tried.length - 1] += ": found.";
          applyFoodBase(base);
          if (status) status.textContent = "Filled from USDA.";
          setBarcodeDebug(tried);
          return;
        }
        tried[tried.length - 1] += ": not found.";
      } catch (err) {
        tried[tried.length - 1] += ": unavailable.";
        offlineApi = true;
      }
    }
    if (status) {
      status.textContent = offlineApi
        ? "Read " + shown + ". The product databases did not answer. Type the name or add it by hand."
        : barcodeMissMessage(shown);
    }
    showInlineLabel(shown);
    setBarcodeDebug(tried);
  }
  function offerLabelSave(show) {
    const addLabel = document.getElementById("add-from-label");
    if (addLabel) addLabel.hidden = !show;
  }

  function applyFoodBase(base) {
    if (base.fixed) {
      const serving = base.serving || "1 serving";
      const gramsEach = Number(base.grams) || 0;
      const units = [{ key: /scoop/i.test(serving) ? "scoop" : "each", label: serving, gramsEach }];
      ui.foodBase = {
        name: base.name,
        fixed: true,
        club: !!base.club,
        restaurant: base.club ? "" : base.restaurant || "Menu",
        perCalories: Number(base.calories) || 0,
        perProtein: Number(base.protein) || 0,
        servingLabel: serving,
        units,
        menu: base.menu || null,
        ingredients: base.ingredients || "",
        nova: base.nova || 0,
        organic: !!base.organic,
        upc: base.upc || "",
        source: base.source || "",
        badge: base.badge || "",
        brand: base.brand || "",
      };
      const name = document.getElementById("food-name");
      const box = document.getElementById("serving-adjust");
      const unitSelect = document.getElementById("food-unit");
      const amount = document.getElementById("food-servings");
      if (name) name.value = base.name;
      if (unitSelect) {
        unitSelect.innerHTML = `<option value="each">${esc(serving)}</option>`;
        unitSelect.disabled = false;
        unitSelect.value = "each";
      }
      if (amount) {
        amount.disabled = false;
        const remembered = store.data.foodUses[String(base.name).toLowerCase()];
        amount.value = remembered && remembered.unit === "each" ? String(remembered.amount) : "1";
      }
      if (box) box.hidden = false;
      showPortionPanel();
      if (base.ingredients) {
        const ingredientBox = document.getElementById("food-ingredients");
        if (ingredientBox && !ingredientBox.value) ingredientBox.value = base.ingredients;
      }
      if (base.organic) {
        const organicBox = document.getElementById("food-organic");
        if (organicBox) organicBox.checked = true;
      }
      refreshQty();
      store.rememberCatalog(base);
      return;
    }
    let portions = base.portions;
    if ((!portions || !portions.length) && base.grams) {
      portions = [{ label: base.serving || "1 serving", grams: Number(base.grams) }];
    }
    const kcal100 = base.kcal100 != null ? Number(base.kcal100) : portions && portions[0] ? (Number(base.calories) * 100) / portions[0].grams : Number(base.calories) || 0;
    const pro100 = base.pro100 != null ? Number(base.pro100) : portions && portions[0] ? (Number(base.protein) * 100) / portions[0].grams : Number(base.protein) || 0;
    const food = { name: base.name, kcal100, pro100, portions: portions || [] };
    const units = unitsFor(food);
    const cached = findCachedFood(food.name);
    ui.foodBase = {
      name: food.name,
      kcal100,
      pro100,
      units,
      nut: (cached && cached.nut) || base.nut || null,
      ingredients: base.ingredients || "",
      nova: base.nova || (base.nut && base.nut.nova) || 0,
      organic: !!base.organic,
      upc: base.upc || "",
      source: base.source || "",
      badge: base.badge || "",
      brand: base.brand || "",
      calories: base.calories,
      protein: base.protein,
      serving: base.serving || "",
    };
    store.rememberCatalog(Object.assign({}, base, { kcal100, pro100, portions: portions || [] }));
    if (base.organic) {
      const organicBox = document.getElementById("food-organic");
      if (organicBox) organicBox.checked = true;
    }
    if (base.ingredients) {
      const ingredientBox = document.getElementById("food-ingredients");
      if (ingredientBox && !ingredientBox.value) ingredientBox.value = base.ingredients;
    }
    const name = document.getElementById("food-name");
    const box = document.getElementById("serving-adjust");
    const unitSelect = document.getElementById("food-unit");
    const amount = document.getElementById("food-servings");
    if (name) name.value = food.name;
    if (unitSelect) {
      unitSelect.innerHTML = units
        .map((unit) => `<option value="${esc(unit.key)}">${esc(unit.label)}</option>`)
        .join("");
      unitSelect.disabled = false;
    }
    const remembered = store.data.foodUses[food.name.toLowerCase()];
    let unitKey = units[0] ? units[0].key : "g";
    let startAmount = 1;
    if (remembered && units.some((unit) => unit.key === remembered.unit)) {
      unitKey = remembered.unit;
      startAmount = remembered.amount;
    }
    if (unitSelect) unitSelect.value = unitKey;
    if (amount) {
      amount.disabled = false;
      amount.value = String(startAmount);
    }
    if (box) box.hidden = false;
    showPortionPanel();
    refreshQty();
  }

  function showPortionPanel() {
    const search = document.getElementById("food-search-panel");
    const portion = document.getElementById("portion-panel");
    if (search) search.hidden = true;
    if (portion) portion.hidden = false;
    const sheet = document.getElementById("sheet");
    if (sheet) {
      sheet.classList.add("portion-open");
      sheet.scrollTop = 0;
    }
    renderAddinBox();
  }
  function hidePortionPanel() {
    const search = document.getElementById("food-search-panel");
    const portion = document.getElementById("portion-panel");
    if (search) search.hidden = false;
    if (portion) portion.hidden = true;
    const sheet = document.getElementById("sheet");
    if (sheet) sheet.classList.remove("portion-open");
    const box = document.getElementById("serving-adjust");
    if (box) box.hidden = true;
  }
  function renderAddinBox() {
    const box = document.getElementById("addin-box");
    if (!box) return;
    const items = ui.mealItems || [];
    if (!items.length) {
      box.innerHTML = "";
      return;
    }
    const calories = items.reduce((sum, item) => sum + item.calories, 0);
    const protein = round1(items.reduce((sum, item) => sum + item.protein, 0));
    box.innerHTML = `<p class="hint" data-testid="addin-total">With add-ins: ${fmtNum(calories)} cal · ${fmtNum(protein, 1)} g protein</p>` +
      items.map((item) => `<div class="meta">${esc(item.quantityLabel)} · ${esc(item.name)}</div>`).join("");
  }
  function foodByExactName(name) {
    const key = String(name || "").toLowerCase();
    return (foodsCache || []).find((food) => food.name.toLowerCase() === key) || null;
  }
  function templateParts(template, choices) {
    const lb = 453.592;
    const sizeG = { quarter: lb / 4, third: lb / 3, half: lb / 2 };
    const parts = [];
    const add = (food, grams, note) => parts.push({ food, grams, note });
    if (template.id === "bacon-cheeseburger" || template.id === "cheeseburger" || template.id === "hamburger") {
      const count = Number(choices.patties) || 1;
      add("Beef, ground, 80% lean meat / 20% fat, patty, cooked, broiled", count * (sizeG[choices.size] || sizeG.quarter), "cooked patty weight treated as the menu weight");
      if (choices.bun !== "no") add("Roll, white, soft", 43, "medium sandwich roll; hamburger-bun row only publishes a miniature bun");
      const cheese = Number(choices.cheese) || 0;
      if (cheese) add("Cheese, American", 21 * cheese, "USDA slice");
      const bacon = Number(choices.bacon) || 0;
      if (bacon) add("Pork, cured, bacon, cooked, baked", 8.1 * bacon, "USDA cooked slice");
      if (choices.sauce !== "no") add("Mayonnaise, regular", 13.8, "USDA tablespoon");
    } else if (template.id === "steak") {
      const cuts = {
        ribeye: "Beef, steak, ribeye, lean and fat eaten",
        sirloin: "Beef, top sirloin, steak, separable lean only, trimmed to 0\" fat, choice, cooked, broiled",
        strip: "Beef, loin, top loin, separable lean and fat, trimmed to 1/8\" fat, select, cooked, grilled",
        filet: "Beef, tenderloin, steak, separable lean only, trimmed to 1/8\" fat, choice, cooked, broiled",
      };
      add(cuts[choices.cut] || cuts.ribeye, (Number(choices.oz) || 8) * 28.3495, "menu ounces treated as cooked weight");
      if (choices.butter === "yes") add("Butter, salted", 14.2, "USDA tablespoon");
    } else if (template.id === "scrambled-eggs") {
      add("Egg, whole, raw, fresh", 50 * (Number(choices.eggs) || 2), "USDA large egg");
      if (choices.butter !== "no") add("Butter, salted", 4.7, "1 teaspoon, one third of the USDA tablespoon");
      if (choices.cheese === "yes") add("Cheese, American", 21, "USDA slice");
      if (choices.meat === "bacon") add("Pork, cured, bacon, cooked, baked", 16.2, "2 cooked slices");
      if (choices.meat === "ham") add("Pork, cured, ham, cooked", 28, "1 oz assumption; skipped if the row is missing");
    } else if (template.id === "chicken-sandwich") {
      add(choices.style === "crispy" ? "Chicken, broilers or fryers, breast, meat only, cooked, fried" : "Chicken, broilers or fryers, breast, meat only, cooked, roasted", 86, choices.style === "crispy" ? "USDA fried half breast" : "roasted half breast stands in for grilled");
      if (choices.bun !== "no") add("Roll, white, soft", 43, "medium sandwich roll");
      if (choices.cheese === "yes") add("Cheese, American", 21, "USDA slice");
      if (choices.sauce !== "no") add("Mayonnaise, regular", 13.8, "USDA tablespoon");
    } else if (template.id === "tacos") {
      const count = Number(choices.count) || 2;
      const meat = choices.meat === "chicken"
        ? "Chicken, broilers or fryers, breast, meat only, cooked, roasted"
        : choices.meat === "pork"
          ? "Pork, fresh, loin, tenderloin, separable lean and fat, cooked, broiled"
          : "Beef, ground, 80% lean meat / 20% fat, patty, cooked, broiled";
      add(meat, 56 * count, "2 oz cooked meat per taco, assumption");
      add(choices.shell === "flour" ? "Tortilla, flour" : "Tortilla, corn", (choices.shell === "flour" ? 45 : 28) * count, "USDA medium tortilla");
      if (choices.cheese !== "no") add("Cheese, American", 10 * count, "about half a slice per taco, assumption");
      if (choices.cream === "sour") add("Sour cream, regular", 15 * count, "USDA tablespoon per taco");
      if (choices.cream === "guac") add("Avocado, raw", 30 * count, "about 2 USDA slices per taco");
    } else if (template.id === "chicken-breast") {
      const food = choices.style === "fried"
        ? "Chicken, broilers or fryers, breast, meat only, cooked, fried"
        : choices.style === "tenders"
          ? "Chicken tenders, breaded, frozen, prepared"
          : "Chicken, broilers or fryers, breast, meat only, cooked, roasted";
      add(food, (Number(choices.oz) || 4) * 28.3495, choices.style === "grilled" ? "roasted breast stands in for grilled" : "cooked weight");
      if (choices.sauce === "yes") add("Mayonnaise, regular", 13.8, "USDA tablespoon");
    } else if (template.id === "pizza") {
      const slices = Number(choices.slices) || 2;
      const crust = choices.crust === "thin"
        ? "Pizza, cheese, from frozen, thin crust"
        : choices.crust === "thick"
          ? "Pizza, cheese, from frozen, thick crust"
          : "Pizza, cheese topping, thin crust, frozen, cooked";
      const grams = choices.crust === "thin" ? 97 : choices.crust === "thick" ? 133 : 69;
      add(crust, grams * slices, "USDA slice");
      if (choices.topping === "pepperoni" || choices.topping === "meat") add("Pepperoni, beef and pork, sliced", 14 * slices, "about 1/2 oz pepperoni per slice, assumption");
    }
    return parts;
  }
  function openTemplate(template) {
    ui.template = template;
    ui.templateChoices = Object.assign({}, template.defaults || {});
    paintTemplate();
  }
  function paintTemplate() {
    const template = ui.template;
    const panel = document.getElementById("template-panel");
    if (!template || !panel) return;
    const parts = templateParts(template, ui.templateChoices || {});
    let kcal = 0;
    let pro = 0;
    const lines = [];
    parts.forEach((part) => {
      const food = foodByExactName(part.food);
      if (!food) {
        lines.push(part.food + " is not in the bundled USDA set, so it is left out.");
        return;
      }
      const partKcal = food.kcal100 * part.grams / 100;
      const partPro = food.pro100 * part.grams / 100;
      kcal += partKcal;
      pro += partPro;
      lines.push(part.food + ", " + round1(part.grams) + " g: " + round1(partKcal) + " kcal, " + round1(partPro) + " g protein. " + part.note + ".");
    });
    const name = document.getElementById("food-name");
    if (name) name.value = template.name;
    const cal = document.getElementById("food-cal");
    const protein = document.getElementById("food-pro");
    if (cal) cal.value = String(Math.round(kcal));
    if (protein) protein.value = String(round1(pro));
    ui.foodBase = {
      fixed: true,
      name: template.name,
      perCalories: Math.round(kcal),
      perProtein: round1(pro),
      servingLabel: "1 serving",
      units: [{ key: "each", label: "1 serving", gramsEach: 0 }],
      ingredients: "Estimated from USDA components. " + lines.join(" "),
    };
    const box = document.getElementById("serving-adjust");
    if (box) box.hidden = false;
    const unitSelect = document.getElementById("food-unit");
    if (unitSelect) {
      unitSelect.innerHTML = `<option value="each">1 serving</option>`;
      unitSelect.value = "each";
    }
    const amount = document.getElementById("food-servings");
    if (amount) {
      amount.disabled = false;
      amount.value = "1";
    }
    panel.hidden = false;
    panel.innerHTML = `<p class="hint">Estimated from USDA components</p>` +
      (template.options || []).map((option) => `<p class="hint">${esc(option.label)}</p><div class="seg wrap">${option.choices.map((choice) => `<button type="button" data-act="template-opt" data-key="${esc(option.key)}" data-value="${esc(choice.value)}" aria-pressed="${String((ui.templateChoices || {})[option.key]) === String(choice.value)}">${esc(choice.label)}</button>`).join("")}</div>`).join("") +
      `<p class="hint" data-testid="template-breakdown">${esc(lines.join(" "))}</p>`;
    showPortionPanel();
    refreshQty();
  }
  function selectedUnit() {
    if (!ui.foodBase || !ui.foodBase.units) return null;
    const unitSelect = document.getElementById("food-unit");
    const key = unitSelect ? unitSelect.value : "";
    return ui.foodBase.units.find((unit) => unit.key === key) || ui.foodBase.units[0] || null;
  }
  function refreshQty() {
    if (!ui.foodBase) return;
    const amountEl = document.getElementById("food-servings");
    const amount = Number(amountEl && amountEl.value);
    const unit = selectedUnit();
    const cal = document.getElementById("food-cal");
    const pro = document.getElementById("food-pro");
    const label = document.getElementById("serving-label");
    if (!(amount > 0) || !unit) return;
    if (ui.foodBase.fixed) {
      const calories = Math.round(ui.foodBase.perCalories * amount);
      const protein = round1(ui.foodBase.perProtein * amount);
      if (cal) cal.value = String(calories);
      if (pro) pro.value = String(protein);
      if (label) label.textContent = quantityLabel(amount, unit) + " · " + calories + " cal · " + protein + " g protein";
      const fixedTotal = document.getElementById("portion-total");
      if (fixedTotal) fixedTotal.textContent = calories + " cal · " + protein + " g protein";
      paintPickGrade();
      return;
    }
    const grams = unit.gramsEach * amount;
    const calories = Math.round((ui.foodBase.kcal100 * grams) / 100);
    const protein = round1((ui.foodBase.pro100 * grams) / 100);
    if (cal) cal.value = String(calories);
    if (pro) pro.value = String(protein);
    if (label) {
      label.textContent =
        quantityLabel(amount, unit) +
        " · " +
        round1(grams) +
        " g · " +
        calories +
        " cal · " +
        protein +
        " g protein";
    }
    const portionTotal = document.getElementById("portion-total");
    if (portionTotal) portionTotal.textContent = calories + " cal · " + protein + " g protein";
    paintPickGrade();
  }
  function paintPickGrade() {
    const el = document.getElementById("pick-grade");
    if (!el || !ui.foodBase) return;
    const menu = ui.foodBase.menu || {};
    const food = ui.foodBase.fixed
      ? {
          restaurant: "",
          name: ui.foodBase.name,
          calories: ui.foodBase.perCalories,
          protein: ui.foodBase.perProtein,
          fat: menu.fat,
          sat: menu.sat,
          trans: menu.trans,
          carb: menu.carb,
          fiber: menu.fiber,
          sugar: menu.sugar,
          na: menu.na,
          chol: menu.chol,
        }
      : { name: ui.foodBase.name, kcal100: ui.foodBase.kcal100, pro100: ui.foodBase.pro100, nut: ui.foodBase.nut, ingredients: ui.foodBase.ingredients || "" };
    if (ui.foodBase.fixed) {
      food.ingredients = ui.foodBase.ingredients || "";
      food.nova = ui.foodBase.nova || 0;
      food.organic = !!ui.foodBase.organic;
      if (ui.foodBase.club) food.club = true;
      else food.restaurant = ui.foodBase.restaurant || "Menu";
    }
    const grade = gradeFoodRecord(food, { organic: formOrganic(), ingredients: formIngredients() });
    el.textContent =
      "Grade " +
      grade.letter +
      " · nutrient " +
      (grade.nutrient == null ? "—" : Math.round(grade.nutrient)) +
      " · clean " +
      Math.round(grade.clean);
  }
  function currentQty() {
    if (!ui.foodBase) return null;
    const amount = Number((document.getElementById("food-servings") || {}).value);
    const unit = selectedUnit();
    if (!(amount > 0) || !unit) return null;
    if (ui.foodBase.fixed) {
      const menu = ui.foodBase.menu || {};
      const manual = {};
      ["fat", "sat", "trans", "carb", "fiber", "sugar", "na", "chol", "ca", "fe", "k"].forEach((key) => {
        const n = Number(menu[key]);
        if (Number.isFinite(n)) manual[key] = round1(n * amount);
      });
      return {
        name: ui.foodBase.name,
        amount,
        unit: unit.key,
        unitLabel: unit.label,
        quantityLabel: quantityLabel(amount, unit),
        grams: unit.gramsEach ? round1(unit.gramsEach * amount) : 0,
        calories: Math.round(ui.foodBase.perCalories * amount),
        protein: round1(ui.foodBase.perProtein * amount),
        organic: formOrganic(),
        ingredients: formIngredients(),
        nova: ui.foodBase.nova || 0,
        manualNutrients: Object.keys(manual).length ? manual : null,
      };
    }
    const grams = unit.gramsEach * amount;
    return {
      name: ui.foodBase.name,
      amount,
      unit: unit.key,
      unitLabel: unit.label,
      quantityLabel: quantityLabel(amount, unit),
      grams: round1(grams),
      calories: Math.round((ui.foodBase.kcal100 * grams) / 100),
      protein: round1((ui.foodBase.pro100 * grams) / 100),
      organic: formOrganic(),
      ingredients: formIngredients(),
    };
  }
  function currentLine() {
    const qty = currentQty();
    if (qty) return qty;
    const nameEl = document.getElementById("food-name");
    const name = nameEl ? nameEl.value.trim() : "";
    if (!name) return null;
    return {
      name,
      amount: 1,
      unit: "manual",
      unitLabel: "",
      quantityLabel: name,
      grams: 0,
      calories: numOrZero((document.getElementById("food-cal") || {}).value),
      protein: numOrZero((document.getElementById("food-pro") || {}).value),
      organic: formOrganic(),
      ingredients: formIngredients(),
      manualNutrients: readManualNutrients(),
    };
  }
  function renderMeal() {
    const box = document.getElementById("meal-lines");
    const total = document.getElementById("meal-total");
    const nameWrap = document.getElementById("meal-name-wrap");
    if (!box || !total) return;
    const items = ui.mealItems || [];
    box.innerHTML = items
      .map(
        (item, index) => `<div class="meal-line">
          <span>${esc(item.quantityLabel)} · ${esc(item.name)}</span>
          <span>${fmtNum(item.calories)} cal · ${fmtNum(item.protein, 1)} g</span>
          <button type="button" class="icon-btn" data-act="remove-meal-item" data-index="${index}" aria-label="Remove ${esc(item.name)} from meal">✕</button>
        </div>`
      )
      .join("");
    const calories = items.reduce((sum, item) => sum + item.calories, 0);
    const protein = round1(items.reduce((sum, item) => sum + item.protein, 0));
    total.hidden = items.length === 0;
    total.textContent = items.length ? "Meal total " + fmtNum(calories) + " cal · " + fmtNum(protein, 1) + " g protein" : "";
    if (nameWrap) nameWrap.hidden = items.length === 0;
  }
  function clearPicker() {
    ui.foodBase = null;
    ["food-name", "food-cal", "food-pro", "food-search"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
    const box = document.getElementById("serving-adjust");
    if (box) box.hidden = true;
    const usda = document.getElementById("usda-results");
    const brands = document.getElementById("brand-results");
    const status = document.getElementById("brand-status");
    if (usda) usda.innerHTML = "";
    if (brands) brands.innerHTML = "";
    if (status) status.textContent = "";
  }

  function loadZXing() {
    if (window.ZXing && window.ZXing.BrowserMultiFormatReader) return Promise.resolve(window.ZXing);
    if (!window.__fittrackZxing) {
      window.__fittrackZxing = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "vendor/zxing.min.js";
        script.onload = () => {
          if (window.ZXing && window.ZXing.BrowserMultiFormatReader) resolve(window.ZXing);
          else reject(new Error("zxing"));
        };
        script.onerror = () => reject(new Error("zxing"));
        document.head.appendChild(script);
      });
    }
    return window.__fittrackZxing;
  }

  function cameraErrorMessage(err) {
    const name = err && err.name;
    if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
      return "Camera permission was denied. On iPhone, allow the camera for this app in Settings, or take a photo of the barcode.";
    }
    if (name === "NotFoundError" || name === "OverconstrainedError") {
      return "No back camera was found. Take a photo of the barcode or type the number.";
    }
    return "The camera could not start. Take a photo of the barcode or type the number.";
  }
  async function openBackCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const err = new Error("no mediaDevices");
      err.name = "NotFoundError";
      throw err;
    }
    const attempts = [
      { video: { facingMode: { ideal: "environment" } }, audio: false },
      { video: { facingMode: "environment" }, audio: false },
      { video: true, audio: false },
    ];
    let last = null;
    for (const constraints of attempts) {
      try {
        return await navigator.mediaDevices.getUserMedia(constraints);
      } catch (err) {
        last = err;
        if (err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError" || err.name === "SecurityError")) throw err;
      }
    }
    throw last || new Error("camera");
  }
  function zxingHints(ZXing) {
    const hints = new Map();
    if (!ZXing.DecodeHintType || !ZXing.BarcodeFormat) return hints;
    const formats = ["UPC_A", "UPC_E", "EAN_13", "EAN_8", "CODE_128", "QR_CODE"]
      .map((name) => ZXing.BarcodeFormat[name])
      .filter((format) => format != null);
    if (formats.length) hints.set(ZXing.DecodeHintType.POSSIBLE_FORMATS, formats);
    if (ZXing.DecodeHintType.TRY_HARDER) hints.set(ZXing.DecodeHintType.TRY_HARDER, true);
    return hints;
  }
  function prepareScanVideo(video) {
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.autoplay = true;
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");
  }
  async function startScan() {
    const panel = document.getElementById("scan-panel");
    const status = document.getElementById("scan-status");
    const video = document.getElementById("scan-video");
    if (!panel || !video || !status) return;
    stopScan();
    panel.hidden = false;
    status.textContent = "Starting the camera…";
    let stream = window.FitTrackFakeStream || null;
    if (!stream) {
      try {
        stream = await openBackCamera();
      } catch (err) {
        status.textContent = cameraErrorMessage(err);
        setBarcodeDebug(["Camera: " + ((err && err.name) || "failed")]);
        return;
      }
    }
    prepareScanVideo(video);
    video.srcObject = stream;
    const playPromise = video.play();
    if (playPromise && typeof playPromise.then === "function") {
      await Promise.race([
        playPromise.catch((err) => {
          status.textContent = "The camera picture did not start. Take a photo of the barcode or type the number.";
          setBarcodeDebug(["Camera play: " + ((err && err.name) || "failed")]);
        }),
        new Promise((resolve) => setTimeout(resolve, 500)),
      ]);
    }
    const torchBtn = document.getElementById("barcode-torch");
    const track = stream.getVideoTracks ? stream.getVideoTracks()[0] : null;
    const caps = track && track.getCapabilities ? track.getCapabilities() : {};
    if (torchBtn) torchBtn.hidden = !(caps && caps.torch);
    let stopped = false;
    const stopTracks = () => {
      stopped = true;
      if (stream.getTracks) stream.getTracks().forEach((item) => item.stop());
      if (video.srcObject === stream) video.srcObject = null;
    };
    scanStop = stopTracks;
    const onCode = (raw) => {
      if (!raw || stopped) return;
      stopped = true;
      stopScan();
      panel.hidden = true;
      const input = document.getElementById("food-barcode");
      if (input) input.value = String(raw);
      setBarcodeDebug(["Camera read: " + raw]);
      lookupBarcode(raw);
    };
    const Detector = window.FitTrackBarcodeDetector || window.BarcodeDetector;
    if (!window.FitTrackForceZxing && typeof Detector === "function") {
      let detector = null;
      try {
        detector = new Detector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "qr_code"] });
      } catch (err) {
        try {
          detector = new Detector();
        } catch (err2) {
          detector = null;
        }
      }
      if (detector) {
        status.textContent = "Point the camera at the barcode.";
        const tick = async () => {
          if (stopped) return;
          try {
            const codes = await detector.detect(video);
            if (codes && codes.length && codes[0].rawValue) {
              onCode(codes[0].rawValue);
              return;
            }
          } catch (err) {
            /* keep scanning */
          }
          setTimeout(tick, 200);
        };
        tick();
        return;
      }
    }
    status.textContent = "Loading the barcode scanner…";
    try {
      const ZXing = await loadZXing();
      if (stopped) return;
      const reader = new ZXing.BrowserMultiFormatReader(zxingHints(ZXing), 250);
      status.textContent = "Point the camera at the barcode. Hold it steady.";
      const onResult = (result) => {
        if (result && result.getText) onCode(result.getText());
      };
      let controls = null;
      if (reader.decodeFromVideoElementContinuously) {
        controls = await reader.decodeFromVideoElementContinuously(video, onResult);
      } else {
        controls = await reader.decodeFromStream(stream, video, onResult);
      }
      const prev = scanStop;
      scanStop = () => {
        try {
          if (controls && controls.stop) controls.stop();
        } catch (err) {
          /* already stopped */
        }
        try {
          if (reader.reset) reader.reset();
        } catch (err) {
          /* already reset */
        }
        if (prev) prev();
      };
    } catch (err) {
      if (!stopped) {
        status.textContent = "The live scanner could not start. Take a photo of the barcode or type the number.";
        setBarcodeDebug(["Scanner: " + ((err && err.message) || "failed")]);
      }
    }
  }
  async function decodeBarcodePhoto(file) {
    const status = document.getElementById("barcode-status");
    if (!file) return;
    if (status) status.textContent = "Reading the photo…";
    try {
      if (window.FitTrackDecodeImage) {
        const text = await window.FitTrackDecodeImage(file);
        if (!text) throw new Error("empty");
        setBarcodeDebug(["Photo read: " + text]);
        lookupBarcode(text);
        return;
      }
      const ZXing = await loadZXing();
      const reader = new ZXing.BrowserMultiFormatReader(zxingHints(ZXing));
      const url = URL.createObjectURL(file);
      try {
        const result = await reader.decodeFromImageUrl(url);
        const text = result && result.getText ? result.getText() : "";
        if (!text) throw new Error("empty");
        setBarcodeDebug(["Photo read: " + text]);
        lookupBarcode(text);
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      if (status) status.textContent = "Couldn't read a barcode in that photo. Move closer so the bars fill the frame, or type the number.";
      setBarcodeDebug(["Photo: could not read a code."]);
    }
  }
  function toggleTorch() {
    const video = document.getElementById("scan-video");
    const stream = video && video.srcObject;
    const track = stream && stream.getVideoTracks && stream.getVideoTracks()[0];
    if (!track || !track.applyConstraints) return;
    const current = track.getSettings ? track.getSettings().torch : false;
    track.applyConstraints({ advanced: [{ torch: !current }] }).catch(() => {
      const status = document.getElementById("scan-status");
      if (status) status.textContent = "The light could not be turned on. The scan can still work without it.";
    });
  }

  function chosenExerciseName(ex, level) {
    if (ex.mode === "hold" || ex.mode === "minutes" || ex.mode === "intervals" || ex.mode === "fixed") return ex.name;
    if (level.id <= 1) return ex.regression || ex.name;
    if (level.id === 4) return ex.progression || ex.name;
    if (level.id >= 5) return ex.advanced || ex.progression || ex.name;
    return ex.name;
  }
  function exercisePrescription(ex, level) {
    if (ex.mode === "minutes") {
      const minutes = ex.scale === "bike-steady" ? level.bikeSteady : ex.minutes;
      return minutes + " min";
    }
    if (ex.mode === "intervals") return level.intervals;
    if (ex.mode === "rounds") return level.rounds + " rounds × " + level.repLabel + " · rest " + level.rest;
    if (ex.mode === "hold") return (ex.seconds || 30) + " seconds";
    if (ex.mode === "fixed") return (ex.sets || 1) + " × " + ex.reps;
    return level.sets + " sets × " + level.repLabel + " · rest " + level.rest + " · tempo " + level.tempo;
  }
  function exerciseSets(ex, level) {
    if (ex.mode === "minutes") {
      const minutes = ex.scale === "bike-steady" ? level.bikeSteady : ex.minutes;
      return [{ reps: minutes }];
    }
    if (ex.mode === "intervals") return [{ reps: level.intervalRounds }];
    if (ex.mode === "rounds") return Array.from({ length: level.rounds }, () => ({ reps: level.reps }));
    if (ex.mode === "hold") return [{ reps: ex.seconds || 30 }];
    if (ex.mode === "fixed") return Array.from({ length: ex.sets || 1 }, () => ({ reps: ex.reps }));
    return Array.from({ length: level.sets }, () => ({ reps: level.reps }));
  }
  function suggestionLine(ex) {
    const bits = [];
    if (ex.regression) bits.push("Easier: " + ex.regression);
    if (ex.progression) bits.push("Harder: " + ex.progression);
    if (ex.advanced) bits.push("Level 5: " + ex.advanced);
    return bits.join(" · ");
  }
  function sessionById(id) {
    if (!plansCache) return null;
    return (plansCache.sessions || []).find((session) => session.id === id) || null;
  }
  function buildPlanWorkout(session, level) {
    const exercises = (session.exercises || []).map((ex) => {
      const name = chosenExerciseName(ex, level);
      const target = exercisePrescription(ex, level);
      let cue = ex.cue || "";
      if (ex.mode === "minutes") cue = cue + " Log minutes in the reps box. Leave weight at 0.";
      if (ex.mode === "hold") cue = cue + " Log the hold in the reps box, in seconds.";
      if (ex.mode === "intervals") cue = cue + " " + level.intervals + ". Log how many rounds you finish in the reps box.";
      return { name, cue: cue.trim(), target, sets: exerciseSets(ex, level) };
    });
    return {
      sessionId: session.id,
      planName: session.plan,
      level: level.id,
      notes:
        session.plan +
        " · " +
        session.name +
        " · Level " +
        level.id +
        "\nRest " +
        level.rest +
        ". Tempo " +
        level.tempo +
        ". " +
        level.label +
        ".\nStop for sharp pain, dizziness, or unusual shortness of breath.",
      exercises,
    };
  }

  function weightTodayCard() {
    const entry = store.data.weights[ui.date];
    return `
      <section class="weight-today" data-testid="weight-today">
        <div>
          <div class="k">Weight</div>
          <div class="v">${entry ? esc(fmtLb(entry.lb)) + " lb" : "Not logged"}</div>
        </div>
        <button type="button" class="btn secondary slim" data-act="log-weight" aria-label="${entry ? "Edit today's weight" : "Log weight"}">${entry ? "Edit" : "Log"}</button>
      </section>`;
  }

  function dailyGradeCard(foods) {
    const grade = gradeDay(foods);
    if (!grade) {
      return `<section class="grade-today" data-testid="daily-grade">
        <span class="grade-pill g-n">–</span>
        <div>
          <div class="k">Today's grade</div>
          <p class="hint">Log a food to grade the day.</p>
        </div>
      </section>`;
    }
    const nut = grade.nutrient == null ? "—" : Math.round(grade.nutrient);
    return `<section class="grade-today" data-testid="daily-grade">
      <span class="grade-pill ${gradeBand(grade.letter)}">${esc(grade.letter)}</span>
      <div>
        <div class="k">Today's grade</div>
        <div class="v">Nutrient ${nut} · Clean ${Math.round(grade.clean)}</div>
        <button type="button" class="text-btn" data-act="grade-help">How grades work</button>
      </div>
    </section>`;
  }
  function foodGradeButton(food) {
    const grade = gradeLogFood(food);
    return `<button type="button" class="grade-pill ${gradeBand(grade.letter)}" data-act="food-info" data-log-id="${esc(food.id)}" aria-label="Grade ${esc(grade.letter)} for ${esc(food.name)}">${esc(grade.letter)}</button>`;
  }
  function historyGradeLetter(keys) {
    const days = (keys || []).map((key) => gradeDay(store.foodsOn(key))).filter(Boolean);
    if (!days.length) return "—";
    const overall = days.reduce((sum, grade) => sum + grade.overall, 0) / days.length;
    return letterFor(overall);
  }
  function fmtNutrient(value, unit) {
    if (value == null || !Number.isFinite(Number(value))) return "—";
    const n = Number(value);
    if (unit === "mg" || unit === "") return fmtNum(n, unit === "mg" ? 0 : n >= 100 ? 0 : 1);
    if (unit === "mcg") return fmtNum(n, 1);
    return fmtNum(n, Math.abs(n) >= 10 ? 1 : 1);
  }
  function nutrientRows(basis, scaledBasis) {
    const rows = [
      ["Calories", basis.kcal, scaledBasis && scaledBasis.kcal, ""],
      ["Protein", basis.pro, scaledBasis && scaledBasis.pro, "g"],
      ["Total fat", basis.fat, scaledBasis && scaledBasis.fat, "g"],
      ["Saturated fat", basis.sat, scaledBasis && scaledBasis.sat, "g"],
      ["Trans fat", basis.trans, scaledBasis && scaledBasis.trans, "g"],
      ["Carbs", basis.carb, scaledBasis && scaledBasis.carb, "g"],
      ["Fiber", basis.fiber, scaledBasis && scaledBasis.fiber, "g"],
      ["Total sugar", basis.sugar, scaledBasis && scaledBasis.sugar, "g"],
      ["Added sugar", basis.added, scaledBasis && scaledBasis.added, "g"],
      ["Sodium", basis.na, scaledBasis && scaledBasis.na, "mg"],
      ["Cholesterol", basis.chol, scaledBasis && scaledBasis.chol, "mg"],
      ["Potassium", basis.k, scaledBasis && scaledBasis.k, "mg"],
      ["Calcium", basis.ca, scaledBasis && scaledBasis.ca, "mg"],
      ["Iron", basis.fe, scaledBasis && scaledBasis.fe, "mg"],
      ["Vitamin D", basis.vd, scaledBasis && scaledBasis.vd, "mcg"],
    ];
    return rows
      .map((row) => {
        const unit = row[3] ? " " + row[3] : "";
        const second = scaledBasis
          ? `<span>${esc(fmtNutrient(row[2], row[3]))}${row[2] == null ? "" : esc(unit)}</span>`
          : "";
        return `<div class="nutri-line"><span>${row[0]}</span><span>${esc(fmtNutrient(row[1], row[3]))}${row[1] == null ? "" : esc(unit)}</span>${second}</div>`;
      })
      .join("");
  }
  function explainBlock(grade) {
    const nut = grade.nutrient == null ? "—" : String(Math.round(grade.nutrient));
    const blend = grade.noEnergy
      ? "The letter follows the clean score because there are no calories to compare."
      : grade.nutrient == null
        ? "Not enough published nutrients for a nutrient score, so the letter follows the clean score."
        : grade.limited
          ? "Limited nutrient data, so this letter is 40% nutrient score and 60% clean score."
          : "This letter is half the nutrient score and half the clean score.";
    const lines = (grade.reasons || []).concat(grade.cleanReasons || []);
    return `<div class="grade-explain" data-testid="grade-explain">
      <div class="grade-head">
        <span class="grade-pill ${gradeBand(grade.letter)}">${esc(grade.letter)}</span>
        <div>
          <strong>Nutrient ${esc(nut)} · Clean ${Math.round(grade.clean)}</strong>
          <p class="hint">${esc(blend)}</p>
        </div>
      </div>
      <ul>${lines.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>
    </div>`;
  }
  function scaleBasis(basis, grams) {
    if (!(grams > 0)) return null;
    const out = {};
    Object.keys(basis).forEach((key) => {
      out[key] = basis[key] == null ? null : (Number(basis[key]) * grams) / 100;
    });
    return out;
  }
  function basisFromCached(food) {
    const nut = food.nut || {};
    return {
      kcal: food.kcal100,
      pro: food.pro100,
      fat: nut.fat,
      sat: nut.sat,
      trans: nut.trans,
      carb: nut.carb,
      fiber: nut.fiber,
      sugar: nut.sugar,
      added: nut.added,
      na: nut.na,
      chol: nut.chol,
      k: nut.k,
      ca: nut.ca,
      fe: nut.fe,
      vd: nut.vd,
    };
  }
  function foodDetailHtml(model) {
    if (!model) return "";
    if (model.log) {
      const grade = gradeLogFood(model.log);
      const cached = findCachedFood(model.log.name);
      let table = "";
      if (cached && cached.nut) {
        const per = basisFromCached(cached);
        const grams = model.log.qty && model.log.qty.grams;
        table = `<p class="hint">Per 100 g${grams ? " · this log is " + esc(String(model.log.qty.quantityLabel || grams + " g")) : ""}.</p>
          <div class="nutri-table">${nutrientRows(per, grams ? scaleBasis(per, grams) : null)}</div>
          <p class="hint">${esc(sourceLabel(cached.nut.src))}${cached.nut.fdc ? " · FDC " + esc(String(cached.nut.fdc)) : ""}. Per 100 g.</p>`;
      } else if (model.log.manualNutrients || model.log.calories != null) {
        const manual = model.log.manualNutrients || {};
        table = `<p class="hint">Numbers you entered for this log. Blank means unknown.</p>
          <div class="nutri-table">${nutrientRows({
            kcal: model.log.calories,
            pro: model.log.protein,
            fat: manual.fat,
            sat: manual.sat,
            fiber: manual.fiber,
            added: manual.added,
            na: manual.na,
          }, null)}</div>`;
      }
      return `<div class="food-detail-inner">
        <h3>${esc(model.log.name)}</h3>
        ${model.log.organic ? `<p class="hint">Marked organic.</p>` : ""}
        ${model.log.ingredients ? `<p class="hint">Ingredients: ${esc(model.log.ingredients)}</p>` : ""}
        ${explainBlock(grade)}
        ${table}
      </div>`;
    }
    const grade = gradeFoodRecord(model.food, { organic: model.organic, ingredients: model.ingredients });
    if (model.food.restaurant) {
      const place = (restaurantsCache || []).find((restaurant) => restaurant.name === model.food.restaurant);
      return `<div class="food-detail-inner" data-testid="restaurant-detail">
        <h3>${esc(model.food.restaurant)} ${esc(model.food.name)}</h3>
        <p class="hint">${esc(model.food.serving || "1 serving")}${place && place.asOf ? " · guide " + esc(place.asOf) : ""}</p>
        ${explainBlock(grade)}
        <div class="nutri-table">${nutrientRows({
          kcal: model.food.calories,
          pro: model.food.protein,
          fat: model.food.fat,
          sat: model.food.sat,
          trans: model.food.trans,
          carb: model.food.carb,
          fiber: model.food.fiber,
          sugar: model.food.sugar,
          na: model.food.na,
          chol: model.food.chol,
        }, null)}</div>
        <p class="hint">${place ? esc(place.nutritionNote || "Published by the chain.") : ""}</p>
        ${place && place.source ? `<p class="hint">${esc(place.source)}</p>` : ""}
      </div>`;
    }
    if (model.food.club || model.food.badge === "USDA" || model.food.badge === "Open Food Facts" || model.food.badge === "Saved") {
      const food = model.food;
      const basis = {
        kcal: food.calories != null ? food.calories : food.kcal100,
        pro: food.protein != null ? food.protein : food.pro100,
        fat: food.fat != null ? food.fat : food.nut && food.nut.fat,
        sat: food.sat != null ? food.sat : food.nut && food.nut.sat,
        trans: food.trans != null ? food.trans : food.nut && food.nut.trans,
        carb: food.carb != null ? food.carb : food.nut && food.nut.carb,
        fiber: food.fiber != null ? food.fiber : food.nut && food.nut.fiber,
        sugar: food.sugar != null ? food.sugar : food.nut && food.nut.sugar,
        added: food.added != null ? food.added : food.nut && food.nut.added,
        na: food.na != null ? food.na : food.nut && food.nut.na,
        chol: food.chol != null ? food.chol : food.nut && food.nut.chol,
      };
      const rows = [
        ["Calories", basis.kcal, ""],
        ["Protein", basis.pro, "g"],
        ["Total fat", basis.fat, "g"],
        ["Saturated fat", basis.sat, "g"],
        ["Trans fat", basis.trans, "g"],
        ["Carbs", basis.carb, "g"],
        ["Fiber", basis.fiber, "g"],
        ["Total sugar", basis.sugar, "g"],
        ["Added sugar", basis.added, "g"],
        ["Sodium", basis.na, "mg"],
        ["Cholesterol", basis.chol, "mg"],
      ];
      return `<div class="food-detail-inner" data-testid="club-detail">
        <h3>${esc(food.storeName ? food.storeName + " " : "")}${esc(food.name)}</h3>
        <p class="hint">${esc(food.serving || "Serving not listed")}${food.badge ? " · " + esc(food.badge) : ""}</p>
        ${explainBlock(grade)}
        <div class="nutri-table">${rows.map((row) => `<div class="nutri-line"><span>${row[0]}</span><span>${esc(listed(row[1], row[2]))}</span></div>`).join("")}</div>
        <p class="hint">Ingredients: ${esc(food.ingredients || "not listed")}</p>
        <p class="hint">${esc(food.source || "Source not listed")}${food.asOf ? " · " + esc(food.asOf) : ""}</p>
      </div>`;
    }
    const per = basisFromCached(model.food);
    const portion = defaultPortion(model.food);
    const scaled = portion.grams ? scaleBasis(per, portion.grams) : null;
    const nut = model.food.nut;
    const source = nut
      ? `${sourceLabel(nut.src)}${nut.fdc ? " · FDC " + nut.fdc : ""}`
      : "Calories and protein only. Other nutrients were not on file.";
    return `<div class="food-detail-inner">
      <h3>${esc(model.food.name)}</h3>
      <p class="hint">Per 100 g${portion.grams ? " · " + esc(portion.label) : ""}.</p>
      ${explainBlock(grade)}
      <div class="nutri-table nutri-head"><span></span><span>100 g</span>${scaled ? "<span>" + esc(portion.label) + "</span>" : ""}</div>
      <div class="nutri-table">${nutrientRows(per, scaled)}</div>
      <p class="hint">${esc(source)}. Blank means that nutrient was not published for this record.</p>
    </div>`;
  }
  function showFoodDetail(model) {
    const html = foodDetailHtml(model);
    const panel = document.getElementById("food-detail");
    if (panel) {
      panel.hidden = false;
      panel.innerHTML = html;
      if (panel.scrollIntoView) panel.scrollIntoView({ block: "nearest" });
      return;
    }
    openSheet(`<h3>Food detail</h3>${html}<div class="sheet-actions"><button type="button" class="btn secondary" data-act="close-sheet">Close</button></div>`);
  }

  function loggedMacro(food, key) {
    if (!food) return 0;
    if (food[key] != null && food[key] !== "") return numOrZero(food[key]);
    const manual = food.manualNutrients || {};
    return manual[key] != null ? numOrZero(manual[key]) : 0;
  }
  function perServingCopy(item) {
    const logged = Number(item.loggedServings) || 1;
    if (!(logged > 0) || logged === 1) return item;
    const factor = 1 / logged;
    const copy = Object.assign({}, item, {
      calories: Math.round(numOrZero(item.calories) * factor),
      protein: round1(numOrZero(item.protein) * factor),
      loggedServings: 1,
    });
    if (item.items) {
      copy.items = item.items.map((line) =>
        Object.assign({}, line, {
          calories: Math.round(numOrZero(line.calories) * factor),
          protein: round1(numOrZero(line.protein) * factor),
        })
      );
    }
    return copy;
  }
  function canonicalUpc(raw) {
    const variants = barcodeVariants(raw);
    return variants.find((code) => code.length === 12) || variants[0] || "";
  }

  const SNAP_DB = "fittrack-snapshots";
  let snapshotPause = false;
  function openSnapDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error("no idb"));
        return;
      }
      const req = indexedDB.open(SNAP_DB, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("snaps")) db.createObjectStore("snaps", { keyPath: "date" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  function rememberSnapshot() {
    if (snapshotPause) return;
    const payload = JSON.stringify(store.data);
    const date = dateKey();
    const savedAt = Date.now();
    openSnapDb()
      .then((db) => {
        const tx = db.transaction("snaps", "readwrite");
        const os = tx.objectStore("snaps");
        const existing = os.get(date);
        existing.onsuccess = () => {
          const prev = existing.result;
          if (prev && prev.payload !== payload) {
            os.put({
              date: "prior-" + prev.savedAt,
              savedAt: prev.savedAt,
              payload: prev.payload,
              label: prev.label || prev.date,
            });
          }
          os.put({ date, savedAt, payload, label: date });
          const keysReq = os.getAllKeys();
          keysReq.onsuccess = () => {
            const keys = (keysReq.result || []).map(String);
            keys
              .filter((key) => key.indexOf("prior-") === 0)
              .sort()
              .slice(0, Math.max(0, keys.filter((key) => key.indexOf("prior-") === 0).length - 6))
              .forEach((key) => os.delete(key));
            keys
              .filter((key) => /^\d{4}-\d{2}-\d{2}$/.test(key))
              .sort()
              .slice(0, Math.max(0, keys.filter((key) => /^\d{4}-\d{2}-\d{2}$/.test(key)).length - 7))
              .forEach((key) => os.delete(key));
          };
        };
        tx.oncomplete = () => db.close();
      })
      .catch(() => {});
  }
  function listSnapshots() {
    return openSnapDb()
      .then(
        (db) =>
          new Promise((resolve) => {
            const tx = db.transaction("snaps", "readonly");
            const req = tx.objectStore("snaps").getAll();
            req.onsuccess = () => {
              db.close();
              resolve((req.result || []).slice().sort((a, b) => (a.date < b.date ? 1 : -1)));
            };
            req.onerror = () => {
              db.close();
              resolve([]);
            };
          })
      )
      .catch(() => []);
  }
  function restoreSnapshot(date) {
    return listSnapshots().then((rows) => {
      const row = rows.find((item) => item.date === date);
      if (!row) return false;
      snapshotPause = true;
      try {
        store.importPayload(JSON.parse(row.payload));
      } finally {
        snapshotPause = false;
      }
      return true;
    });
  }

  const TREND_ALPHA = 0.2;
  function emaSeries(entries) {
    let prev = null;
    return (entries || []).map((entry) => {
      prev = prev == null ? entry.lb : TREND_ALPHA * entry.lb + (1 - TREND_ALPHA) * prev;
      return { date: entry.date, lb: Math.round(prev * 10) / 10 };
    });
  }
  function weeklyTrend(entries) {
    if (!entries || entries.length < 2) return null;
    const series = emaSeries(entries);
    const latest = series[series.length - 1];
    const thenDate = addDays(latest.date, -7);
    let then = null;
    series.forEach((point) => {
      if (point.date <= thenDate) then = point;
    });
    if (!then) return { series, latest, weekly: null };
    const span = Math.max(1, daysBetween(then.date, latest.date));
    const weekly = (latest.lb - then.lb) / (span / 7);
    return { series, latest, then, weekly: Math.round(weekly * 100) / 100 };
  }
  function intakeDays() {
    return Object.keys(store.data.days || {})
      .filter((date) => store.foodsOn(date).length)
      .sort()
      .map((date) => Object.assign({ date }, store.totals(date)));
  }
  function targetEstimate() {
    const weights = store.weightEntries();
    const foods = intakeDays();
    if (foods.length < 14 || weights.length < 2) return null;
    if (daysBetween(weights[0].date, weights[weights.length - 1].date) < 14) return null;
    const trend = weeklyTrend(weights);
    if (!trend || trend.weekly == null) return null;
    const avgCal = foods.reduce((sum, day) => sum + day.calories, 0) / foods.length;
    const avgPro = foods.reduce((sum, day) => sum + day.protein, 0) / foods.length;
    const maintenance = avgCal - trend.weekly * 500;
    return {
      avgCal,
      avgPro,
      weekly: trend.weekly,
      trendLb: trend.latest.lb,
      maintenance,
      calories: Math.max(1, Math.round(maintenance / 10) * 10),
      protein: Math.max(1, Math.round(avgPro)),
    };
  }

  let returnCache = null;
  let returnLoading = null;
  function ensureReturn() {
    if (returnCache) return Promise.resolve(returnCache);
    if (!returnLoading) {
      returnLoading = fetch("./data/return-strength.json")
        .then((res) => {
          if (!res.ok) throw new Error("return");
          return res.json();
        })
        .then((data) => {
          returnCache = data;
          return data;
        })
        .catch((err) => {
          returnLoading = null;
          throw err;
        });
    }
    return returnLoading;
  }
  function returnDay(date) {
    if (!returnCache) return null;
    for (const week of returnCache.weeks || []) {
      const day = (week.days || []).find((item) => item.date === date);
      if (day) return { week, day };
    }
    return null;
  }
  function returnRowsToExercises(rows) {
    return (rows || []).map((row) => {
      const lead = String(row.lead || "");
      const match = lead.match(/^(\d+)\s*×\s*(\d+)/);
      const sets = match
        ? Array.from({ length: Number(match[1]) }, () => ({ reps: Number(match[2]) }))
        : [{ reps: 0 }];
      return { name: row.title, cue: row.detail || "", target: lead, sets };
    });
  }
  function returnAdherence() {
    if (!returnCache) return null;
    const today = dateKey();
    if (today < returnCache.start) return { done: 0, planned: 0, ahead: true };
    const end = today < returnCache.end ? today : returnCache.end;
    let planned = 0;
    let done = 0;
    (returnCache.weeks || []).forEach((week) => {
      (week.days || []).forEach((day) => {
        if (day.rest || day.date > end) return;
        planned += 1;
        if (store.data.planChecks[day.date] || store.workoutsInRange(day.date, day.date).length) done += 1;
      });
    });
    return { done, planned, ahead: false };
  }
  function mondayKey(date) {
    const weekday = parseKey(date).getDay();
    return addDays(date, weekday === 0 ? -6 : 1 - weekday);
  }
  function weekSummary(monday) {
    const keys = [0, 1, 2, 3, 4, 5, 6].map((offset) => addDays(monday, offset));
    const logged = keys.filter((key) => store.foodsOn(key).length);
    const avgCal = logged.length ? logged.reduce((sum, key) => sum + store.totals(key).calories, 0) / logged.length : 0;
    const avgPro = logged.length ? logged.reduce((sum, key) => sum + store.totals(key).protein, 0) / logged.length : 0;
    const trend = weeklyTrend(store.weightEntries());
    let planned = 0;
    let done = 0;
    keys.forEach((key) => {
      if (key > dateKey()) return;
      const hit = returnDay(key);
      if (!hit || hit.day.rest) return;
      planned += 1;
      if (store.data.planChecks[key] || store.workoutsInRange(key, key).length) done += 1;
    });
    return { avgCal, avgPro, weekly: trend && trend.weekly, done, planned, monday };
  }
  function returnTodayCard(date) {
    if (!returnCache) {
      return `<section class="chart-card" data-testid="return-plan"><h3>Return to Strength</h3><p class="hint">Loading the 12-week plan…</p></section>`;
    }
    const hit = returnDay(date);
    if (!hit) {
      const note = date < returnCache.start ? "Starts Monday, December 14, 2026." : "The 12 weeks ended Sunday, March 7, 2027.";
      return `<section class="chart-card" data-testid="return-plan"><h3>Return to Strength</h3><p class="hint">${esc(note)}</p></section>`;
    }
    const checked = !!store.data.planChecks[date];
    const rows = (hit.day.rows || [])
      .map(
        (row) => `<li><strong>${esc(row.lead)}</strong> ${esc(row.title)}<div class="meta">${esc(row.detail)}</div></li>`
      )
      .join("");
    return `
      <section class="chart-card" data-testid="return-plan">
        <h3>Return to Strength · Week ${esc(hit.week.id)}</h3>
        <p class="meta">${esc(hit.week.phase)} · ${esc(hit.week.dates)}</p>
        <p data-testid="return-session"><strong>${esc(hit.day.heading)}</strong></p>
        ${hit.week.note ? `<p class="hint" data-testid="return-note">${esc(hit.week.note)}</p>` : ""}
        ${hit.day.rest ? `<p class="hint">Rest day.</p>` : `<ul class="plan-rows">${rows}</ul>`}
        <label class="check"><input type="checkbox" data-act="plan-done" data-date="${esc(date)}" ${checked ? "checked" : ""} /> Done for this date</label>
        ${
          hit.day.rest
            ? ""
            : returnSessionInProgress(date)
              ? `<button type="button" class="btn wo" data-act="resume-workout" data-testid="resume-session">In progress — Resume</button>`
              : `<button type="button" class="btn wo" data-act="start-return" data-date="${esc(date)}">Start this session</button>`
        }
        ${
          !hit.day.rest && date < dateKey()
            ? `<button type="button" class="btn secondary" data-act="do-return-today" data-date="${esc(date)}" data-testid="do-today">Do this workout today</button>`
            : ""
        }
      </section>`;
  }
  function workoutComplete(workout) {
    return !workout || workout.completed !== false;
  }
  function returnSessionLogged(date) {
    if (store.data.planChecks && store.data.planChecks[date]) return true;
    return (store.data.workouts || []).some((workout) => (workout.date === date || workout.caughtUpFrom === date) && workoutComplete(workout));
  }
  function returnSessionInProgress(date) {
    return (store.data.workouts || []).some((workout) => (workout.date === date || workout.caughtUpFrom === date) && workout.completed === false);
  }
  function inProgressWorkout(date) {
    return (store.data.workouts || []).find((workout) => workout.completed === false && (!date || workout.date === date)) || null;
  }
  function activeWorkout() {
    const id = localStorage.getItem("fittrack-active-workout");
    const workout = id ? store.getWorkout(id) : null;
    if (workout && workout.completed === false) return workout;
    return inProgressWorkout();
  }
  function rememberActiveWorkout(id) {
    if (id) localStorage.setItem("fittrack-active-workout", id);
    else localStorage.removeItem("fittrack-active-workout");
  }
  function resumeBanner() {
    const workout = activeWorkout();
    if (!workout) return "";
    const sets = (workout.exercises || []).reduce((n, ex) => n + (ex.sets || []).length, 0);
    const done = (workout.exercises || []).reduce((n, ex) => n + (ex.sets || []).filter((set) => set.done).length, 0);
    const title = ((workout.notes || "Workout").split("\n")[0] || "Workout");
    return `<section class="chart-card" data-testid="resume-banner"><strong>Resume workout</strong><p class="meta">${esc(title)} · ${done}/${sets} sets checked</p><button type="button" class="btn wo" data-act="resume-workout">Resume</button></section>`;
  }
  function setFieldValue(value) {
    return Number(value) ? String(value) : "";
  }
  function missedReturnSession() {
    if (!returnCache) return null;
    const today = dateKey();
    let latest = null;
    (returnCache.weeks || []).forEach((week) => {
      (week.days || []).forEach((day) => {
        if (day.rest || day.date >= today) return;
        if (!latest || day.date > latest.day.date) latest = { week, day };
      });
    });
    if (!latest || returnSessionLogged(latest.day.date) || returnSessionInProgress(latest.day.date)) return null;
    return latest;
  }
  function missedReturnCard() {
    const missed = missedReturnSession();
    if (!missed) return "";
    return `<button type="button" class="btn secondary" data-act="do-return-today" data-date="${esc(missed.day.date)}" data-testid="missed-workout">Missed ${esc(missed.day.dow)} · ${esc(missed.day.label)}? Do it today</button>`;
  }
  function openReturnWorkout(sourceDate, logDate) {
    const hit = returnDay(sourceDate);
    if (!hit || hit.day.rest) return;
    const existing = (store.data.workouts || []).find((workout) => {
      if (workout.planId !== "return-to-strength") return false;
      if (workout.completed !== false) return false;
      if (logDate === sourceDate) return workout.date === sourceDate && !workout.caughtUpFrom;
      return workout.date === logDate && workout.caughtUpFrom === sourceDate;
    });
    const workout =
      existing ||
      store.createPlannedWorkout(logDate, {
        sessionId: "return-to-strength",
        planName: "Return to Strength",
        level: null,
        caughtUpFrom: logDate === sourceDate ? "" : sourceDate,
        notes:
          "Return to Strength · Week " +
          hit.week.id +
          " · " +
          hit.day.heading +
          (logDate === sourceDate ? "" : "\nCaught up from " + sourceDate) +
          (hit.week.note ? "\n" + hit.week.note : ""),
        exercises: returnRowsToExercises(hit.day.rows),
      });
    ui.workoutsMode = "list";
    ui.returnDate = null;
    ui.workoutId = workout.id;
    ui.tab = "workouts";
    if (workout.completed === false) rememberActiveWorkout(workout.id);
    if (logDate === dateKey()) ui.date = logDate;
    render();
  }
  function proteinLeftLine(totals, goal) {
    const left = goal - totals.protein;
    const text = left > 0.049 ? fmtNum(left, 1) + " g of protein still left today" : "Protein goal is met";
    return `<p class="macro-line" data-testid="protein-left">${esc(text)}</p>`;
  }
  function macroLine(totals) {
    const settings = store.data.settings;
    const bit = (label, value, goal) => {
      const shown = fmtNum(value, 1) + " g";
      return goal ? label + " " + shown + " / " + fmtNum(goal, 1) + " g" : label + " " + shown;
    };
    return `<p class="macro-line" data-testid="macro-totals">${esc(
      bit("Carbs", totals.carb, settings.carbGoal) + " · " + bit("Fiber", totals.fiber, settings.fiberGoal) + " · " + bit("Fat", totals.fat, settings.fatGoal)
    )}</p><p class="hint">Carbs, fiber, and fat add up only where a food lists them. Protein stays the main target.</p>`;
  }
  function copyDayButtons(date) {
    if (isToday(date)) {
      return `<button type="button" class="btn secondary" data-act="copy-yesterday" data-testid="copy-yesterday">Copy yesterday</button>`;
    }
    return `<button type="button" class="btn secondary" data-act="copy-to-today" data-testid="copy-to-today">Copy this day to today</button>`;
  }

  function epley(weight, reps) {
    if (!(weight > 0) || !(reps > 0)) return 0;
    if (Number(reps) === 1) return Number(weight);
    return Number(weight) * (1 + Number(reps) / 30);
  }
  function exerciseBests(name) {
    const key = String(name || "").trim().toLowerCase();
    const points = [];
    store.data.workouts.forEach((workout) => {
      const ex = (workout.exercises || []).find((item) => item.name.toLowerCase() === key);
      if (!ex) return;
      let best = null;
      (ex.sets || []).forEach((set) => {
        const score = epley(set.weight, set.reps);
        if (!(set.weight > 0) || !(set.reps > 0)) return;
        if (!best || score > best.e1rm) best = { date: workout.date, weight: Number(set.weight), reps: Number(set.reps), e1rm: score };
      });
      if (best) points.push(best);
    });
    points.sort((a, b) => (a.date < b.date ? -1 : 1));
    return points;
  }
  function prLine(name) {
    const points = exerciseBests(name);
    if (!points.length) return "";
    const best = points.slice().sort((a, b) => b.e1rm - a.e1rm)[0];
    const width = 240;
    const height = 48;
    const max = Math.max.apply(null, points.map((point) => point.e1rm));
    const min = Math.min.apply(null, points.map((point) => point.e1rm));
    const span = Math.max(max - min, 1);
    const coords = points
      .map((point, index) => {
        const x = points.length === 1 ? width / 2 : (index / (points.length - 1)) * width;
        const y = height - ((point.e1rm - min) / span) * (height - 8) - 4;
        return x.toFixed(1) + "," + y.toFixed(1);
      })
      .join(" ");
    return `<div class="pr-line" data-testid="pr-line"><span class="label">Record</span> ${esc(fmtNum(best.weight, 1))} lb × ${esc(fmtNum(best.reps))} · estimated 1RM ${esc(fmtNum(best.e1rm, 1))} lb
      <svg class="pr-chart" data-testid="pr-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Estimated one-rep max"><polyline points="${coords}" class="ma"></polyline></svg>
      <p class="hint">Estimated 1RM uses weight × (1 + reps / 30). It is an estimate.</p></div>`;
  }
  function repCap(text) {
    const range = String(text || "").match(/(\d+)\s*[–-]\s*(\d+)/);
    if (range) return { low: Number(range[1]), high: Number(range[2]) };
    const single = String(text || "").match(/×\s*(\d+)/);
    if (single) return { low: Number(single[1]), high: Number(single[1]) };
    return null;
  }
  function overloadHint(ex, workout) {
    const last = store.lastTimeFor(ex.name, workout.id);
    if (!last || (last.workout.rpe !== "easy" && last.workout.rpe !== "right")) return "";
    const felt = last.workout.rpe === "easy" ? "too easy" : "just right";
    const top = (last.exercise.sets || []).slice().sort((a, b) => b.reps - a.reps || b.weight - a.weight)[0];
    if (!top) return "";
    let cap = repCap(ex.target || "") || repCap((last.exercise && last.exercise.target) || "");
    if (!cap && workout.level) {
      const level = PLAN_LEVELS.find((item) => item.id === Number(workout.level));
      if (level) cap = repCap(level.repLabel) || { low: level.reps, high: level.reps };
    }
    if (cap && top.reps < cap.high) {
      const next = Math.min(cap.high, Number(top.reps) + 1);
      return `Estimate: last time felt ${felt}. Try ${next} reps at ${fmtNum(top.weight, 1)} lb, inside ${cap.low}–${cap.high}.`;
    }
    if (cap) {
      return `Estimate: last time felt ${felt}. Try ${fmtNum(Number(top.weight) + 2.5, 1)} lb for ${cap.low} reps. That adds 2.5 lb at the top of ${cap.low}–${cap.high}.`;
    }
    if (Number(top.reps) < 12) return `Estimate: last time felt ${felt}. Try ${Number(top.reps) + 1} reps at the same weight.`;
    return `Estimate: last time felt ${felt}. Try ${fmtNum(Number(top.weight) + 2.5, 1)} lb.`;
  }
  function exerciseTimers(ex) {
    const built = timerBlock("wo-" + ex.id, ex.target || "");
    if (/rest\s+\d+s/.test(String(ex.target || ""))) return built;
    return built + timerWidget("rest-" + ex.id, [{ label: "Rest", seconds: 90 }], "rest-timer").replace('class="ex-timer"', 'class="ex-timer compact"');
  }
  function restTimerKey(ex) {
    if (/rest\s+\d+s/.test(String(ex.target || ""))) return "wo-" + ex.id + ":rest";
    return "rest-" + ex.id;
  }
  function renderReturn() {
    if (!returnCache) {
      return `<div class="detail-head"><button type="button" class="icon-btn" data-act="close-return" aria-label="Back to workouts">${chevron("left")}</button><h2>Return to Strength</h2></div><p class="hint">Loading…</p>`;
    }
    if (ui.returnDate) {
      const hit = returnDay(ui.returnDate);
      if (!hit) {
        ui.returnDate = null;
        return renderReturn();
      }
      const rows = (hit.day.rows || [])
        .map((row, index) => {
          const seconds = timerSeconds(row.lead);
          return `<article class="plan-ex"><h4>${esc(row.title)}</h4><p class="meta">${esc(row.lead)}</p><p class="ex-cue">${esc(row.detail)}</p>${
            seconds ? timerWidget("return-" + hit.day.date + "-" + index, [{ label: row.lead, seconds }], "exercise-timer") : ""
          }</article>`;
        })
        .join("");
      return `
        <div class="detail-head">
          <button type="button" class="icon-btn" data-act="return-back" aria-label="Back to the plan">${chevron("left")}</button>
          <h2>Week ${esc(hit.week.id)}</h2>
        </div>
        <p data-testid="return-day"><strong>${esc(hit.day.heading)}</strong></p>
        <p class="meta">${esc(hit.week.phase)} · ${esc(hit.week.dates)}</p>
        ${hit.week.note ? `<p class="hint">${esc(hit.week.note)}</p>` : ""}
        ${hit.day.rest ? `<p>Rest</p>` : `<div class="plan-blocks">${rows}</div><button type="button" class="btn wo" data-act="start-return" data-date="${esc(hit.day.date)}">Start this session</button>`}
      `;
    }
    return `
      <div class="detail-head">
        <button type="button" class="icon-btn" data-act="close-return" aria-label="Back to workouts">${chevron("left")}</button>
        <h2>Return to Strength</h2>
      </div>
      <p class="sub">Monday, December 14, 2026 through Sunday, March 7, 2027. Twelve weeks, as written.</p>
      ${(returnCache.weeks || [])
        .map(
          (week) => `<section class="chart-card"><h3>Week ${esc(week.id)} · ${esc(week.phase)}</h3><p class="meta">${esc(week.dates)}</p>${
            week.note ? `<p class="hint">${esc(week.note)}</p>` : ""
          }<div class="wo-list">${(week.days || [])
            .map(
              (day) => `<button type="button" class="wo-row" data-act="open-return-day" data-date="${esc(day.date)}"><div><div class="title">${esc(day.dow)} · ${esc(day.label)}</div><div class="meta">${esc(day.date)}</div></div><span class="chev">›</span></button>`
            )
            .join("")}</div></section>`
        )
        .join("")}
    `;
  }
  function timerSeconds(lead) {
    const text = String(lead || "");
    const minutes = text.match(/(\d+)\s*(?:[–-]\s*\d+\s*)?min/);
    if (minutes) return Number(minutes[1]) * 60;
    const seconds = text.match(/(\d+)\s*(?:[–-]\s*\d+\s*)?s\b/);
    if (seconds) return Number(seconds[1]);
    return 0;
  }
  function weeklySummaryCard() {
    const summary = weekSummary(mondayKey(dateKey()));
    const rate = summary.weekly == null ? "not enough weigh-ins" : (summary.weekly > 0 ? "+" : "") + summary.weekly.toFixed(2) + " lb/week";
    const adherence = returnAdherence();
    return `
      <section class="chart-card" data-testid="week-summary">
        <h3>This week</h3>
        <div class="stats">
          <div class="stat"><div class="k">Avg calories</div><div class="v">${fmtNum(summary.avgCal)}</div></div>
          <div class="stat"><div class="k">Avg protein</div><div class="v">${fmtNum(summary.avgPro, 1)} g</div></div>
          <div class="stat"><div class="k">Trend weight</div><div class="v">${esc(rate)}</div></div>
          <div class="stat"><div class="k">Sessions</div><div class="v" data-testid="week-sessions">${summary.done}/${summary.planned}</div></div>
        </div>
        <p class="hint">Trend weight is a smoothed estimate. Sessions count a checked day or a logged workout against the Return to Strength plan.</p>
        ${
          adherence
            ? `<p data-testid="plan-adherence">12-week adherence: ${adherence.done} of ${adherence.planned} training days so far.</p>`
            : ""
        }
      </section>`;
  }
  function intakeTrendChart() {
    const keys = daysBack(14);
    const cals = keys.map((key) => store.totals(key).calories);
    const series = emaSeries(store.weightEntries()).filter((point) => point.date >= keys[0] && point.date <= keys[keys.length - 1]);
    const maxCal = Math.max.apply(null, cals.concat([1]));
    const weights = series.map((point) => point.lb);
    let minW = weights.length ? Math.min.apply(null, weights) : 0;
    let maxW = weights.length ? Math.max.apply(null, weights) : 1;
    if (minW === maxW) {
      minW -= 1;
      maxW += 1;
    }
    const bars = keys
      .map((key, index) => {
        const h = Math.max(cals[index] > 0 ? 4 : 1, (cals[index] / maxCal) * 70);
        return `<div class="chart-col" title="${esc(formatDate(key))}: ${fmtNum(cals[index])} cal"><div class="bar-track"><div class="bar cal" style="height:${h}%"></div></div><div class="lbl">${esc(weekdayNarrow(key))}</div></div>`;
      })
      .join("");
    const line = series
      .map((point) => {
        const index = keys.indexOf(point.date);
        if (index < 0) return "";
        const x = ((index + 0.5) / keys.length) * 100;
        const y = 100 - ((point.lb - minW) / (maxW - minW)) * 100;
        return x.toFixed(1) + "," + y.toFixed(1);
      })
      .filter(Boolean)
      .join(" ");
    return `
      <section class="chart-card" data-testid="intake-trend">
        <h3>Intake and trend weight</h3>
        <p class="hint">Bars are calories. The line is the smoothed trend weight, scaled to this chart. The line is an estimate.</p>
        <div class="chart overlay-chart">${bars}${line ? `<svg viewBox="0 0 100 100" preserveAspectRatio="none" class="overlay-line"><polyline points="${line}" class="ma"></polyline></svg>` : ""}</div>
      </section>`;
  }
  function weightTrendCard() {
    const trend = weeklyTrend(store.weightEntries());
    if (!trend) return `<section class="chart-card" data-testid="weight-trend"><h3>Trend</h3><p class="hint">Log at least two weights to see a smoothed trend.</p></section>`;
    const rate = trend.weekly == null ? "Need a week between points for a rate." : (trend.weekly > 0 ? "+" : "") + trend.weekly.toFixed(2) + " lb/week";
    return `<section class="chart-card" data-testid="weight-trend"><h3>Trend</h3><p>Smoothed weight ${esc(fmtLb(trend.latest.lb))} lb.</p><p data-testid="weight-rate">${esc(rate)}</p><p class="hint">The trend is an exponential moving average. It is an estimate, not a scale reading.</p></section>`;
  }
  function estimateCard() {
    const estimate = targetEstimate();
    if (!estimate) {
      return `<section class="chart-card" data-testid="target-estimate"><h3>Target check-in</h3><p class="hint">After 14 days of meals and weigh-ins that span 14 days, FitTrack can estimate calorie and protein targets. Nothing changes until you save it.</p></section>`;
    }
    const direction = estimate.weekly > 0.05 ? "up" : estimate.weekly < -0.05 ? "down" : "about flat";
    return `
      <section class="chart-card" data-testid="target-estimate">
        <h3>Target check-in</h3>
        <p class="hint">Estimate only. Average intake was ${fmtNum(estimate.avgCal)} kcal and ${fmtNum(estimate.avgPro, 1)} g protein. Trend weight is ${direction} about ${Math.abs(estimate.weekly).toFixed(2)} lb/week. A rough maintenance estimate is ${fmtNum(estimate.maintenance)} kcal, using about 500 kcal a day for each pound per week. Edit the numbers if you want, then save. Nothing changes until you do.</p>
        <form id="estimate-form" class="stack">
          <div class="field-row">
            <div class="field"><label for="est-cal">Suggested calories</label><input id="est-cal" type="number" min="1" step="10" value="${esc(estimate.calories)}" /></div>
            <div class="field"><label for="est-pro">Suggested protein (g)</label><input id="est-pro" type="number" min="1" step="1" value="${esc(estimate.protein)}" /></div>
          </div>
          <button type="button" class="btn primary" data-act="save-estimate">Save these targets</button>
        </form>
      </section>`;
  }
  function labelFoodList() {
    const foods = store.data.upcFoods || {};
    const keys = Object.keys(foods);
    if (!keys.length) return `<p class="hint">No label foods yet. A barcode that is not found can be saved with Add from label.</p>`;
    return `<div class="food-list" data-testid="label-foods">${keys
      .map((key) => {
        const food = foods[key];
        return `<div class="food-row"><div><div class="name">${esc(food.name)}</div><div class="meta">${esc(key)} · ${fmtNum(food.calories)} cal · ${fmtNum(food.protein, 1)} g</div></div><div class="food-actions"><button type="button" class="icon-btn" data-act="edit-label" data-code="${esc(key)}" aria-label="Edit ${esc(food.name)}">✎</button><button type="button" class="icon-btn" data-act="delete-label" data-code="${esc(key)}" aria-label="Delete ${esc(food.name)}">✕</button></div></div>`;
      })
      .join("")}</div>`;
  }
  function openLabelEditor(code, mode) {
    const key = canonicalUpc(code);
    const food = (store.data.upcFoods || {})[key] || {};
    openSheet(`
      <h3>${food.name ? "Edit label food" : "Add from label"}</h3>
      <form id="label-form" class="stack" data-mode="${mode === "scan" ? "scan" : "settings"}">
        <input type="hidden" name="code" value="${esc(key)}" />
        <div class="field"><label>Name</label><input name="name" required maxlength="140" value="${esc(food.name || "")}" /></div>
        <div class="field"><label>Serving size</label><input name="serving" maxlength="80" value="${esc(food.serving || "")}" /></div>
        <div class="field-row">
          <div class="field"><label>Calories</label><input name="calories" type="number" min="0" step="1" value="${food.calories != null ? esc(food.calories) : ""}" /></div>
          <div class="field"><label>Protein (g)</label><input name="protein" type="number" min="0" step="0.1" value="${food.protein != null ? esc(food.protein) : ""}" /></div>
        </div>
        <div class="field-row">
          <div class="field"><label>Carbs (g)</label><input name="carb" type="number" min="0" step="0.1" value="${food.carb != null ? esc(food.carb) : ""}" /></div>
          <div class="field"><label>Fat (g)</label><input name="fat" type="number" min="0" step="0.1" value="${food.fat != null ? esc(food.fat) : ""}" /></div>
        </div>
        <div class="field"><label>Fiber (g)</label><input name="fiber" type="number" min="0" step="0.1" value="${food.fiber != null ? esc(food.fiber) : ""}" /></div>
        <div class="field"><label>Ingredients (optional)</label><textarea name="ingredients" rows="2">${esc(food.ingredients || "")}</textarea></div>
        <div class="sheet-actions"><button type="button" class="btn secondary" data-act="close-sheet">Cancel</button><button type="submit" class="btn primary">Save label</button></div>
      </form>`);
  }
  function fillLabelFields(food) {
    const name = document.getElementById("food-name");
    const cal = document.getElementById("food-cal");
    const pro = document.getElementById("food-pro");
    const ingredients = document.getElementById("food-ingredients");
    if (name) name.value = food.name || "";
    if (cal) cal.value = food.calories != null ? food.calories : "";
    if (pro) pro.value = food.protein != null ? food.protein : "";
    if (ingredients && food.ingredients) ingredients.value = food.ingredients;
    ["fat", "fiber"].forEach((key) => {
      const el = document.getElementById("food-" + (key === "fat" ? "fat" : "fiber"));
      if (el && food[key] != null) el.value = food[key];
    });
  }
  function shareOrDownload(filename, blob, sharedToast, downloadedToast) {
    const file = new File([blob], filename, { type: blob.type || "application/octet-stream" });
    const finishDownload = () => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      toast(downloadedToast);
    };
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator
        .share({ files: [file], title: "FitTrack backup" })
        .then(() => toast(sharedToast))
        .catch((err) => {
          if (err && err.name === "AbortError") return;
          finishDownload();
        });
      return;
    }
    finishDownload();
  }
  function exportCsv() {
    const lines = ["kind,date,name,calories,protein,carb,fat,fiber,detail"];
    const cell = (value) => {
      const text = value == null ? "" : String(value);
      return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    Object.keys(store.data.days || {})
      .sort()
      .forEach((date) => {
        store.foodsOn(date).forEach((food) => {
          lines.push(
            ["food", date, food.name, food.calories, food.protein, loggedMacro(food, "carb"), loggedMacro(food, "fat"), loggedMacro(food, "fiber"), food.qty && food.qty.quantityLabel]
              .map(cell)
              .join(",")
          );
        });
      });
    store.weightEntries().forEach((entry) => {
      lines.push(["weight", entry.date, "", "", "", "", "", "", entry.lb + (entry.note ? " " + entry.note : "")].map(cell).join(","));
    });
    store.listWorkouts().forEach((workout) => {
      (workout.exercises || []).forEach((ex) => {
        const detail = (ex.sets || []).map((set) => set.reps + "x" + set.weight).join("; ");
        lines.push(["workout", workout.date, ex.name, "", "", "", "", "", detail].map(cell).join(","));
      });
    });
    shareOrDownload(`fittrack-${dateKey()}.csv`, new Blob([lines.join("\n")], { type: "text/csv" }), "CSV shared", "CSV downloaded");
  }
  function paintSnapshots() {
    const box = document.getElementById("snapshot-list");
    if (!box) return;
    listSnapshots().then((rows) => {
      if (!document.getElementById("snapshot-list")) return;
      ui.snapshots = rows;
      box.innerHTML = rows.length
        ? rows
            .map((row) => {
              const prior = String(row.date).indexOf("prior-") === 0;
              const label = prior ? "Before a later save · " + (row.label || "") : formatDate(String(row.label || row.date));
              return `<div class="food-row"><div><div class="name">${esc(label)}</div><div class="meta">${prior ? "Earlier today" : "Daily snapshot"}</div></div><button type="button" class="btn secondary slim" data-act="restore-snapshot" data-date="${esc(row.date)}">Restore</button></div>`;
            })
            .join("")
        : `<p class="hint">Snapshots appear after the next save. The newest seven days are kept, plus the save just before the latest change.</p>`;
    });
  }


  function renderToday() {
    const date = ui.date;
    const foods = store.foodsOn(date);
    const totals = store.totals(date);
    const { calorieGoal, proteinGoal } = store.data.settings;
    const nextDisabled = isToday(date) ? "disabled" : "";
    return `
      <div class="date-nav">
        <button type="button" class="icon-btn" data-act="prev-day" aria-label="Previous day">${chevron("left")}</button>
        <div class="date-block">
          <h2 data-testid="date-title">${esc(formatDate(date, "title"))}</h2>
          <div class="sub">${esc(formatDate(date, "full"))}</div>
          <input id="day-picker" data-testid="day-picker" data-act="jump-day" type="date" max="${esc(dateKey())}" value="${esc(date)}" />
          ${isToday(date) ? "" : `<button type="button" class="btn secondary slim" data-act="jump-today">Today</button>`}
        </div>
        <button type="button" class="icon-btn" data-act="next-day" aria-label="Next day" ${nextDisabled}>${chevron("right")}</button>
      </div>
      <div class="rings" data-testid="day-status">
        ${ringCard("cal", totals.calories, calorieGoal, "")}
        ${ringCard("pro", totals.protein, proteinGoal, " g")}
      </div>
      ${proteinLeftLine(totals, proteinGoal)}
      ${resumeBanner()}
      <button type="button" class="btn primary" data-act="add-food">+ Add food</button>
      ${weightTodayCard()}
      ${macroLine(totals)}
      <div class="sheet-actions">${copyDayButtons(date)}</div>
      ${isToday(date) ? missedReturnCard() : ""}
      ${returnTodayCard(date)}
      ${quickAdds()}
      ${dayWorkoutCard(date)}
      <div class="section-head">
        <h3>Food log</h3>
        <span class="sub">${foods.length} item${foods.length === 1 ? "" : "s"}</span>
      </div>
      ${
        foods.length
          ? `<div class="food-list" data-testid="food-list">${groupFoodRows(foods)}</div>`
          : `<div class="empty" data-testid="food-empty"><strong>No food logged</strong>Add a meal or use a quick-add favorite.</div>`
      }
    `;
  }
  function dayWorkoutCard(date) {
    const rows = store.data.workouts.filter((workout) => workout.date === date);
    const body = rows.length
      ? rows.map((workout) => `<div class="food-row"><button type="button" class="food-main" data-act="open-day-workout" data-id="${esc(workout.id)}"><div class="name">${esc((workout.notes || "Workout").split("\n")[0])}</div><div class="meta">${workout.completed === false ? "In progress · " : ""}${workout.exercises.length} exercises</div></button></div>`).join("")
      : `<p class="hint">No workout on this day.</p>`;
    return `<section data-testid="day-workouts"><div class="section-head"><h3>Workouts</h3></div>${body}<button type="button" class="btn secondary" data-act="add-day-workout">Add workout</button></section>`;
  }
  function groupFoodRows(foods) {
    const order = ["breakfast", "lunch", "dinner", "snack", ""];
    const groups = {};
    foods.forEach((food) => {
      const key = food.meal && order.indexOf(food.meal) >= 0 ? food.meal : "";
      if (!groups[key]) groups[key] = [];
      groups[key].push(food);
    });
    const keys = order.filter((key) => groups[key] && groups[key].length);
    return keys
      .map((key) => {
        const heading = keys.length === 1 && key === "" ? "" : `<h3 class="meal-label">${esc(mealLabel(key))}</h3>`;
        return heading + groups[key].map(foodRowHtml).join("");
      })
      .join("");
  }
  function foodRowHtml(food) {
    return `
            <div class="food-row" data-id="${esc(food.id)}">
              <button type="button" class="food-main" data-act="edit-food" data-id="${esc(food.id)}">
                <div class="name">${esc(food.name)}</div>
                ${
                  food.items && food.items.length
                    ? `<div data-testid="meal-lines">${food.items
                        .map(
                          (item) =>
                            `<div class="meta">${esc(item.quantityLabel)} · ${esc(item.name)} · ${fmtNum(item.calories)} cal · ${fmtNum(item.protein, 1)} g</div>`
                        )
                        .join("")}</div>`
                    : food.qty && food.qty.quantityLabel
                      ? `<div class="meta">${esc(food.qty.quantityLabel)}</div>`
                      : ""
                }
                <div class="meta">${fmtNum(food.calories)} cal · ${fmtNum(food.protein, 1)} g protein${food.organic ? " · Organic" : ""}${food.loggedServings ? " · " + fmtNum(food.loggedServings, 2) + " serving" + (Number(food.loggedServings) === 1 ? "" : "s") : ""}</div>
              </button>
              <div class="food-actions">
                <button type="button" class="btn secondary slim" data-act="repeat-food" data-id="${esc(food.id)}">Repeat</button>
                <button type="button" class="icon-btn" data-act="edit-food" data-id="${esc(food.id)}" aria-label="Edit ${esc(food.name)}">✎</button>
                <button type="button" class="icon-btn" data-act="delete-food" data-id="${esc(food.id)}" aria-label="Delete ${esc(food.name)}">✕</button>
              </div>
            </div>`;
  }

  function formatSets(sets) {
    return sets.map((s) => `${fmtNum(s.reps)}×${fmtNum(s.weight, 1)}`).join(", ");
  }

  function workoutSummary(w) {
    const exCount = (w.exercises || []).length;
    const setCount = (w.exercises || []).reduce((n, e) => n + (e.sets || []).length, 0);
    const note = (w.notes || "").trim();
    const title = note ? note.split("\n")[0] : "Workout";
    return { title, exCount, setCount };
  }

  function renderWorkoutList() {
    const list = store.listWorkouts();
    return `
      <h2 class="page-title">Workouts</h2>
      <p class="sub">Log sets in pounds, and FitTrack will remember the last time you did an exercise.</p>
      <div style="height:8px"></div>
      <button type="button" class="btn secondary" data-act="open-plans">Home plans</button>
      <div style="height:8px"></div>
      <button type="button" class="btn secondary" data-act="open-return" data-testid="open-return">Return to Strength</button>
      <div style="height:8px"></div>
      <button type="button" class="btn wo" data-act="start-workout">Start workout</button>
      ${resumeBanner()}
      <div class="section-head"><h3>History</h3></div>
      ${
        list.length
          ? `<div class="wo-list" data-testid="workout-list">${list
              .map((w) => {
                const s = workoutSummary(w);
                return `
                <button type="button" class="wo-row" data-act="open-workout" data-id="${esc(w.id)}">
                  <div>
                    <div class="title">${esc(s.title)}</div>
                    <div class="meta">${w.completed === false ? "In progress · " : ""}${esc(formatDate(w.date))} · ${s.exCount} exercise${s.exCount === 1 ? "" : "s"} · ${s.setCount} set${s.setCount === 1 ? "" : "s"}</div>
                  </div>
                  <span class="chev">›</span>
                </button>`;
              })
              .join("")}</div>`
          : `<div class="empty"><strong>No workouts yet</strong>Start one for today or a previous day.</div>`
      }
    `;
  }

  function renderWorkoutDetail() {
    const w = store.getWorkout(ui.workoutId);
    if (!w) {
      ui.workoutId = null;
      return renderWorkoutList();
    }
    const names = store.data.exerciseNames;
    return `
      <div class="detail-head">
        <button type="button" class="icon-btn" data-act="close-workout" aria-label="Back to workouts">${chevron("left")}</button>
        <h2>Workout</h2>
        <button type="button" class="icon-btn danger" data-act="delete-workout" aria-label="Delete workout">✕</button>
      </div>
      <details class="session-details" data-testid="session-details">
        <summary>Session details & notes</summary>
        <div class="stack">
          <div class="field">
            <label for="wo-date">Date</label>
            <input id="wo-date" type="date" value="${esc(w.date)}" data-act="wo-date" />
          </div>
          <div class="field">
            <label for="wo-notes">Notes</label>
            <textarea id="wo-notes" data-act="wo-notes" placeholder="Push day, how it felt…">${esc(w.notes || "")}</textarea>
          </div>
          <div class="field">
            <label for="wo-weights">Weights used</label>
            <textarea id="wo-weights" data-act="wo-weights" placeholder="Goblet squat 35 lb…">${esc(w.weightsUsed || "")}</textarea>
          </div>
          <div class="field">
            <label for="wo-off">Anything that felt off</label>
            <textarea id="wo-off" data-act="wo-off" placeholder="Optional">${esc(w.feltOff || "")}</textarea>
          </div>
        </div>
        ${rpeBar(w)}
      </details>
      <div class="exercise-nav" data-testid="exercise-nav">
        <button type="button" class="btn secondary slim" data-act="prev-exercise">Previous</button>
        <span data-testid="exercise-progress">Exercise ${Math.min((ui.exerciseIndex || 0) + 1, Math.max((w.exercises || []).length, 1))} of ${(w.exercises || []).length || 0}</span>
        <button type="button" class="btn secondary slim" data-act="next-exercise">Next</button>
      </div>
      <div class="section-head"><h3>Exercises</h3></div>
      <div class="ex-list" data-testid="exercise-list">
        ${(w.exercises || [])
          .map((ex) => {
            const last = store.lastTimeFor(ex.name, w.id);
            return `
            <article class="ex-card" data-ex-id="${esc(ex.id)}">
              <div class="ex-head">
                <h4>${esc(ex.name)}</h4>
                <button type="button" class="icon-btn danger" data-act="delete-exercise" data-ex-id="${esc(ex.id)}" aria-label="Remove ${esc(ex.name)}">✕</button>
              </div>
              ${ex.target ? `<p class="ex-target">${esc(ex.target)}</p>` : ""}
              ${ex.cue ? `<p class="ex-cue">${esc(ex.cue)}</p>` : ""}
              ${exerciseFigure(ex.name, true)}
              ${exerciseTimers(ex)}
              ${prLine(ex.name)}
              ${overloadHint(ex, w) ? `<p class="hint" data-testid="overload-hint">${esc(overloadHint(ex, w))}</p>` : ""}
              ${
                last
                  ? `<div class="last-time" data-testid="last-time">
                      <span class="label">Last time</span>
                      ${esc(formatDate(last.workout.date, "short"))}: ${esc(formatSets(last.exercise.sets))}
                      <div style="margin-top:6px">
                        <button type="button" class="btn secondary" style="min-height:40px;width:auto;padding:0 12px" data-act="use-last" data-ex-id="${esc(ex.id)}">Use last sets</button>
                      </div>
                    </div>`
                  : ""
              }
              ${
                (ex.sets || []).length
                  ? `<div class="set-head" aria-hidden="true"><span>#</span><span>Reps</span><span>Weight</span><span>Done</span></div>`
                  : ""
              }
              ${(ex.sets || [])
                .map(
                  (s, i) => `
                <div class="set-row" data-set-id="${esc(s.id)}">
                  <div class="idx">${i + 1}</div>
                  <div>
                    <label class="sr-only" for="reps-${esc(s.id)}">Reps</label>
                    <input id="reps-${esc(s.id)}" type="number" inputmode="numeric" min="0" step="1" value="${esc(setFieldValue(s.reps))}"
                      data-act="set-reps" data-ex-id="${esc(ex.id)}" data-set-id="${esc(s.id)}" placeholder="reps" />
                  </div>
                  <div>
                    <label class="sr-only" for="wt-${esc(s.id)}">Weight (lb)</label>
                    <input id="wt-${esc(s.id)}" type="number" inputmode="decimal" min="0" step="0.5" value="${esc(setFieldValue(s.weight))}"
                      data-act="set-weight" data-ex-id="${esc(ex.id)}" data-set-id="${esc(s.id)}" placeholder="lbs" />
                  </div>
                  <button type="button" class="set-done" data-act="toggle-set-done" data-ex-id="${esc(ex.id)}" data-set-id="${esc(s.id)}" aria-pressed="${s.done ? "true" : "false"}" aria-label="Mark set ${i + 1} done">${s.done ? "✓" : "○"}</button>
                </div>
                <button type="button" class="text-btn set-delete" data-act="delete-set" data-ex-id="${esc(ex.id)}" data-set-id="${esc(s.id)}">Remove set ${i + 1}</button>`
                )
                .join("")}
              <button type="button" class="btn secondary" data-act="add-set" data-ex-id="${esc(ex.id)}">+ Add set</button>
            </article>`;
          })
          .join("")}
      </div>
      <div style="height:12px"></div>
      <button type="button" class="btn wo" data-act="add-exercise">+ Add exercise</button>
      <div style="height:12px"></div>
      <button type="button" class="btn primary" data-act="finish-workout" data-testid="finish-workout">Finish workout</button>
      ${
        names.length
          ? `<datalist id="exercise-names">${names.map((n) => `<option value="${esc(n)}"></option>`).join("")}</datalist>`
          : `<datalist id="exercise-names"></datalist>`
      }
    `;
  }

  function renderWorkouts() {
    if (ui.workoutId) return renderWorkoutDetail();
    if (ui.workoutsMode === "return") return renderReturn();
    if (ui.workoutsMode === "plans") return renderPlans();
    return renderWorkoutList();
  }

  function daysBack(n) {
    const keys = [];
    const today = dateKey();
    for (let i = n - 1; i >= 0; i--) keys.push(addDays(today, -i));
    return keys;
  }

  function chart(keys, values, goal, kind) {
    const max = Math.max(goal || 0, ...values, 1);
    const goalTop = 100 - (goal / max) * 100;
    return `
      <div class="chart" data-testid="chart-${kind}">
        <div class="goal-line" style="top:${goalTop}%"></div>
        ${keys
          .map((key, i) => {
            const v = values[i];
            const h = Math.max(v > 0 ? 4 : 2, (v / max) * 100);
            const cls = v > 0 ? kind : "empty";
            const label = keys.length > 14 ? (i === 0 || i === keys.length - 1 || parseKey(key).getDate() === 1 ? String(parseKey(key).getDate()) : "") : weekdayNarrow(key);
            return `<div class="chart-col" title="${esc(formatDate(key))}: ${fmtNum(v, kind === "pro" ? 1 : 0)}">
              <div class="bar-track"><div class="bar ${cls}" style="height:${h}%"></div></div>
              <div class="lbl">${esc(label)}</div>
            </div>`;
          })
          .join("")}
      </div>`;
  }

  function weekBuckets(count) {
    const buckets = [];
    let start = weekStartSunday(dateKey());
    for (let i = 0; i < count; i++) {
      const end = addDays(start, 6);
      buckets.unshift({ start, end });
      start = addDays(start, -7);
    }
    return buckets;
  }

  function renderHistory() {
    const range = ui.historyRange;
    const keys = daysBack(range);
    const calGoal = store.data.settings.calorieGoal;
    const proGoal = store.data.settings.proteinGoal;
    const cals = keys.map((k) => store.totals(k).calories);
    const pros = keys.map((k) => store.totals(k).protein);
    const logged = keys.filter((_, i) => store.foodsOn(keys[i]).length > 0);
    const avgCal = logged.length ? cals.filter((_, i) => store.foodsOn(keys[i]).length).reduce((a, b) => a + b, 0) / logged.length : 0;
    const avgPro = logged.length ? pros.filter((_, i) => store.foodsOn(keys[i]).length).reduce((a, b) => a + b, 0) / logged.length : 0;
    const hitCal = keys.filter((k, i) => store.foodsOn(k).length && cals[i] >= calGoal).length;
    const hitPro = keys.filter((k, i) => store.foodsOn(k).length && pros[i] >= proGoal).length;
    const weeks = weekBuckets(8);
    const weekCounts = weeks.map((w) => {
      const ids = new Set();
      store.workoutsInRange(w.start, w.end).forEach((x) => ids.add(x.id));
      return ids.size;
    });
    const thisWeek = weekCounts[weekCounts.length - 1] || 0;

    return `
      <h2 class="page-title">History</h2>
      ${weeklySummaryCard()}
      ${intakeTrendChart()}
      <div class="seg" role="group" aria-label="Range">
        <button type="button" data-act="range" data-range="7" aria-pressed="${range === 7}">7 days</button>
        <button type="button" data-act="range" data-range="30" aria-pressed="${range === 30}">30 days</button>
      </div>
      <div class="stats">
        <div class="stat"><div class="k">Avg calories</div><div class="v">${fmtNum(avgCal)}</div></div>
        <div class="stat"><div class="k">Avg protein</div><div class="v">${fmtNum(avgPro, 1)} g</div></div>
        <div class="stat"><div class="k">Days hit cal goal</div><div class="v">${hitCal}/${logged.length || 0}</div></div>
        <div class="stat"><div class="k">Days hit protein</div><div class="v">${hitPro}/${logged.length || 0}</div></div>
        <div class="stat"><div class="k">Avg food grade</div><div class="v" data-testid="history-grade">${esc(historyGradeLetter(logged))}</div></div>
      </div>
      <div class="stack">
        <section class="chart-card">
          <h3>Calories vs goal</h3>
          <div class="chart-avg">Goal ${fmtNum(calGoal)} · last ${range} days</div>
          ${chart(keys, cals, calGoal, "cal")}
        </section>
        <section class="chart-card">
          <h3>Protein vs goal</h3>
          <div class="chart-avg">Goal ${fmtNum(proGoal, 1)} g · last ${range} days</div>
          ${chart(keys, pros, proGoal, "pro")}
        </section>
        <section class="chart-card">
          <h3>Workouts per week</h3>
          <div class="chart-avg">${thisWeek} this week (Sun–Sat)</div>
          <div class="chart" data-testid="chart-wo">
            ${weeks
              .map((w, i) => {
                const max = Math.max(5, ...weekCounts);
                const v = weekCounts[i];
                const h = Math.max(v > 0 ? 8 : 2, (v / max) * 100);
                const label = String(parseKey(w.start).getMonth() + 1) + "/" + String(parseKey(w.start).getDate());
                return `<div class="chart-col" title="${esc(formatDate(w.start, "short"))}: ${v}">
                  <div class="bar-track"><div class="bar ${v ? "wo" : "empty"}" style="height:${h}%"></div></div>
                  <div class="lbl">${esc(label)}</div>
                </div>`;
              })
              .join("")}
          </div>
        </section>
      </div>
    `;
  }

  function renderSettings() {
    const s = store.data.settings;
    return `
      <h2 class="page-title">Settings</h2>
      <div class="stack">
        <section class="settings-card">
          <h3 style="margin:0 0 12px">Daily goals</h3>
          <div class="field-row">
            <div class="field">
              <label for="goal-cal">Calories</label>
              <input id="goal-cal" type="number" inputmode="numeric" min="1" step="1" value="${esc(s.calorieGoal)}" data-act="goal-cal" />
            </div>
            <div class="field">
              <label for="goal-pro">Protein (g)</label>
              <input id="goal-pro" type="number" inputmode="decimal" min="1" step="1" value="${esc(s.proteinGoal)}" data-act="goal-pro" />
            </div>
          </div>
          <div class="field" style="margin-top:10px">
            <label for="goal-weight">Goal weight (lb, optional)</label>
            <input id="goal-weight" type="number" inputmode="decimal" min="0" step="0.1" placeholder="Optional" value="${s.weightGoal ? esc(fmtLb(s.weightGoal)) : ""}" data-act="goal-weight" />
          </div>
          <div class="field-row" style="margin-top:10px">
            <div class="field"><label for="goal-carb">Carbs (g, optional)</label><input id="goal-carb" type="number" inputmode="decimal" min="0" step="1" placeholder="Optional" value="${s.carbGoal ? esc(s.carbGoal) : ""}" data-act="goal-carb" /></div>
            <div class="field"><label for="goal-fiber">Fiber (g, optional)</label><input id="goal-fiber" type="number" inputmode="decimal" min="0" step="1" placeholder="Optional" value="${s.fiberGoal ? esc(s.fiberGoal) : ""}" data-act="goal-fiber" /></div>
          </div>
          <div class="field" style="margin-top:10px"><label for="goal-fat">Fat (g, optional)</label><input id="goal-fat" type="number" inputmode="decimal" min="0" step="1" placeholder="Optional" value="${s.fatGoal ? esc(s.fatGoal) : ""}" data-act="goal-fat" /></div>
          <p class="hint">Calorie and protein goals drive the rings. Carb, fiber, and fat targets are optional. A goal weight draws a line on the weight chart. Leave a box blank to hide that target.</p>
        </section>
        <section class="settings-card" data-testid="usda-key-card">
          <h3 style="margin:0 0 8px">USDA FoodData Central</h3>
          <p class="hint">Live search uses the public DEMO_KEY until you paste your own free key. Get one at <a href="https://api.data.gov/signup/" target="_blank" rel="noopener noreferrer">api.data.gov/signup</a>. It stays in this device’s storage and is not sent anywhere except USDA.</p>
          <div class="field">
            <label for="usda-key">API key</label>
            <input id="usda-key" type="text" autocomplete="off" spellcheck="false" placeholder="DEMO_KEY" value="${esc(s.usdaKey || "")}" data-act="usda-key" />
          </div>
        </section>
        <section class="settings-card" data-testid="grade-help">
          <h3 style="margin:0 0 8px">How grades work</h3>
          ${gradeHelpHtml()}
        </section>
        <section class="settings-card" data-testid="backup-card">
          <h3 style="margin:0 0 8px">Backup</h3>
          <p class="hint">Logged meals, weight, and workouts stay in this device’s local storage. Export a JSON file to Files or iCloud.</p>
          <p data-testid="backup-status">${backupStatusText(s)}</p>
          <div class="stack" style="margin-top:12px">
            <button type="button" class="btn primary" data-act="share-backup" data-testid="share-backup">Share backup</button>
            <button type="button" class="btn secondary" data-act="export">Export backup</button>
            <button type="button" class="btn secondary" data-act="export-csv" data-testid="export-csv">Export CSV</button>
            <button type="button" class="btn secondary" data-act="import">Import backup</button>
          </div>
          <p class="hint">Share sends the JSON file to Files or iCloud when the phone allows it, and downloads the file otherwise.</p>
        </section>
        <section class="settings-card" data-testid="label-card">
          <h3 style="margin:0 0 8px">Saved label foods</h3>
          ${labelFoodList()}
        </section>
        <section class="settings-card" data-testid="snapshot-card">
          <h3 style="margin:0 0 8px">Automatic snapshots</h3>
          <p class="hint">FitTrack keeps a daily snapshot for the last 7 days, plus the save from just before the latest change. Restore replaces the log on this device with that copy.</p>
          <div id="snapshot-list" data-testid="snapshot-list"></div>
        </section>
        <section class="settings-card">
          <h3 style="margin:0 0 8px">Add to iPhone Home Screen</h3>
          <ol class="install-steps">
            <li>Open this page in Safari (not Chrome or in-app browsers).</li>
            <li>Tap the Share button, then <strong style="color:var(--text)">Add to Home Screen</strong>.</li>
            <li>Open FitTrack from its icon so it runs full-screen and keeps its own saved data.</li>
          </ol>
        </section>
        <section class="settings-card">
          <h3 style="margin:0 0 8px">About this data</h3>
          <p class="hint">iOS can clear Safari website data if the phone is low on storage or a site hasn’t been used in a long time. A Home Screen app is more persistent, but a backup is still the only sure way to keep your log. Safari and the Home Screen icon can also have separate data — log from the icon once you add it.</p>
        </section>
      </div>
    `;
  }

  function rpeBar(workout) {
    const current = workout.rpe || "";
    return `
      <div class="rpe" data-testid="rpe">
        <div class="label">How did this session feel?</div>
        <div class="seg" role="group" aria-label="Session effort">
          <button type="button" data-act="rpe" data-rpe="easy" aria-pressed="${current === "easy"}">Too easy</button>
          <button type="button" data-act="rpe" data-rpe="right" aria-pressed="${current === "right"}">Just right</button>
          <button type="button" data-act="rpe" data-rpe="hard" aria-pressed="${current === "hard"}">Too hard</button>
        </div>
      </div>`;
  }

  function formatClock(totalSeconds) {
    const s = Math.max(0, Math.round(Number(totalSeconds) || 0));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }
  function formatRemain(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000 - 1e-6));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }
  function timerSegmentsFromTarget(target) {
    const text = String(target || "");
    const work = [];
    const seconds = text.match(/^(\d+)\s*seconds$/);
    if (seconds) work.push({ label: "Hold", seconds: Number(seconds[1]) });
    const minutes = text.match(/^(\d+)\s*min$/);
    if (minutes) work.push({ label: "Time", seconds: Number(minutes[1]) * 60 });
    if (!minutes) {
      const rangeMin = text.match(/(\d+)\s*[–-]\s*\d+\s*min/);
      if (rangeMin) work.push({ label: "Time", seconds: Number(rangeMin[1]) * 60 });
    }
    if (!seconds && !/rest\s+\d+s/.test(text)) {
      const hold = text.match(/(\d+)\s*(?:[–-]\s*\d+\s*)?s\b/);
      if (hold) work.push({ label: "Hold", seconds: Number(hold[1]) });
    }
    const interval = text.match(/(\d+)\s*rounds?\s*·\s*(\d+)\s*min harder\s*\/\s*(\d+)\s*min easy/);
    if (interval) {
      const rounds = Number(interval[1]);
      const hard = Number(interval[2]) * 60;
      const easy = Number(interval[3]) * 60;
      for (let i = 1; i <= rounds; i++) {
        work.push({ label: "Round " + i + " of " + rounds + " · Harder", seconds: hard });
        work.push({ label: "Round " + i + " of " + rounds + " · Easy", seconds: easy });
      }
    }
    const restMatch = text.match(/rest\s+(\d+)s/);
    const rest = restMatch ? [{ label: "Rest", seconds: Number(restMatch[1]) }] : [];
    return { work, rest };
  }
  function timerWidget(key, segments, testid) {
    const first = segments[0];
    return `<div class="ex-timer" data-testid="${testid}" data-timer-key="${esc(key)}" data-segments="${esc(JSON.stringify(segments))}">
      <div class="timer-readout" data-testid="timer-display">${formatClock(first.seconds)}</div>
      <p class="timer-phase" data-testid="timer-label">${esc(first.label)}</p>
      <div class="timer-actions">
        <button type="button" class="btn primary" data-act="timer-start" data-timer-key="${esc(key)}">Start</button>
        <button type="button" class="btn secondary" data-act="timer-pause" data-timer-key="${esc(key)}" hidden>Pause</button>
        <button type="button" class="btn secondary" data-act="timer-reset" data-timer-key="${esc(key)}">Reset</button>
      </div>
      <p class="timer-done" data-testid="timer-done" hidden>Time's up</p>
    </div>`;
  }
  function timerBlock(key, target) {
    const parts = timerSegmentsFromTarget(target);
    let html = "";
    if (parts.work.length) html += timerWidget(key + ":work", parts.work, "exercise-timer").replace('class="ex-timer"', 'class="ex-timer compact"');
    if (parts.rest.length) html += timerWidget(key + ":rest", parts.rest, "rest-timer").replace('class="ex-timer"', 'class="ex-timer compact"');
    return html;
  }
  const timerState = Object.create(null);
  let audioCtx = null;
  let screenLock = null;
  function timerRoots(key) {
    return [...document.querySelectorAll(".ex-timer")].filter((node) => node.getAttribute("data-timer-key") === key);
  }
  function readSegments(root) {
    try {
      const parsed = JSON.parse(root.getAttribute("data-segments") || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      return [];
    }
  }
  function totalTimerMs(state) {
    return state.segments.reduce((sum, seg) => sum + seg.seconds * 1000, 0);
  }
  function elapsedTimerMs(state, now) {
    return state.elapsedBefore + (state.running ? Math.max(0, now - state.anchor) : 0);
  }
  function locateTimer(state, now) {
    const segments = state.segments;
    const total = totalTimerMs(state);
    const elapsed = Math.min(total, elapsedTimerMs(state, now));
    if (elapsed >= total) {
      const last = segments[segments.length - 1];
      return { done: true, label: last.label, remainMs: 0 };
    }
    let left = elapsed;
    for (const seg of segments) {
      const ms = seg.seconds * 1000;
      if (left < ms) return { done: false, label: seg.label, remainMs: ms - left };
      left -= ms;
    }
    const last = segments[segments.length - 1];
    return { done: true, label: last.label, remainMs: 0 };
  }
  function anyTimerRunning() {
    return Object.keys(timerState).some((key) => timerState[key].running);
  }
  function unlockAudio() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    try {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      gain.gain.value = 0.0001;
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      const t = audioCtx.currentTime;
      osc.start(t);
      osc.stop(t + 0.02);
    } catch (err) {
      /* autoplay unlock is best-effort */
    }
  }
  function finishCue() {
    try {
      if (navigator.vibrate) navigator.vibrate([180, 80, 180]);
    } catch (err) {
      /* vibration is optional */
    }
    if (!audioCtx) return;
    try {
      const t = audioCtx.currentTime;
      [0, 0.22].forEach((offset) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.frequency.value = 880;
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        gain.gain.setValueAtTime(0.0001, t + offset);
        gain.gain.exponentialRampToValueAtTime(0.25, t + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.18);
        osc.start(t + offset);
        osc.stop(t + offset + 0.2);
      });
    } catch (err) {
      /* beep is best-effort */
    }
  }
  function acquireWake() {
    if (!navigator.wakeLock || screenLock) return;
    navigator.wakeLock.request("screen").then((lock) => {
      screenLock = lock;
      lock.addEventListener("release", () => {
        if (screenLock === lock) screenLock = null;
      });
    }).catch(() => {});
  }
  function releaseWakeIfIdle() {
    if (anyTimerRunning() || !screenLock) return;
    const lock = screenLock;
    screenLock = null;
    lock.release().catch(() => {});
  }
  function paintTimer(root) {
    const key = root.getAttribute("data-timer-key");
    const segments = readSegments(root);
    if (!segments.length) return;
    const state = timerState[key] || { segments, running: false, anchor: 0, elapsedBefore: 0, signaled: false };
    const now = Date.now();
    const pos = locateTimer(state, now);
    if (state.running && pos.done) {
      state.running = false;
      state.elapsedBefore = totalTimerMs(state);
    }
    if (pos.done && state.elapsedBefore > 0 && !state.signaled) {
      state.signaled = true;
      finishCue();
      releaseWakeIfIdle();
    }
    const display = root.querySelector(".timer-readout");
    const label = root.querySelector(".timer-phase");
    const start = root.querySelector('[data-act="timer-start"]');
    const pause = root.querySelector('[data-act="timer-pause"]');
    const done = root.querySelector(".timer-done");
    if (display) display.textContent = formatRemain(pos.done ? 0 : pos.remainMs);
    if (label) label.textContent = pos.label;
    const paused = !state.running && state.elapsedBefore > 0 && !pos.done;
    if (start) {
      start.hidden = !!state.running;
      start.textContent = paused ? "Resume" : "Start";
    }
    if (pause) pause.hidden = !state.running;
    if (done) done.hidden = !pos.done;
    root.classList.toggle("is-done", pos.done && state.elapsedBefore > 0);
  }
  function tickTimers() {
    document.querySelectorAll(".ex-timer").forEach(paintTimer);
    releaseWakeIfIdle();
  }
  function ensureTimer(key) {
    const root = timerRoots(key)[0];
    const segments = root ? readSegments(root) : [];
    if (!timerState[key]) {
      timerState[key] = { segments, running: false, anchor: 0, elapsedBefore: 0, signaled: false };
    } else if (segments.length) {
      timerState[key].segments = segments;
    }
    return timerState[key];
  }
  function startTimer(key) {
    unlockAudio();
    const state = ensureTimer(key);
    const now = Date.now();
    const pos = locateTimer(state, now);
    if (pos.done) {
      state.elapsedBefore = 0;
      state.signaled = false;
    }
    if (!state.running) {
      state.anchor = now;
      state.running = true;
    }
    acquireWake();
    tickTimers();
  }
  function pauseTimer(key) {
    const state = ensureTimer(key);
    if (!state.running) return;
    const now = Date.now();
    state.elapsedBefore = Math.min(totalTimerMs(state), elapsedTimerMs(state, now));
    state.running = false;
    tickTimers();
  }
  function resetTimer(key) {
    const state = ensureTimer(key);
    state.running = false;
    state.elapsedBefore = 0;
    state.signaled = false;
    state.anchor = 0;
    tickTimers();
  }
  function renderPlanExercise(ex, level, index) {
    const name = chosenExerciseName(ex, level);
    const suggest = suggestionLine(ex);
    const target = exercisePrescription(ex, level);
    return `
      <article class="plan-ex">
        <h4>${esc(name)}</h4>
        <p class="meta">${esc(target)}</p>
        <p class="ex-cue" data-testid="plan-cue">${esc(ex.cue || "")}</p>
        ${exerciseFigure(name)}
        ${timerBlock("plan-" + index + "-" + name, target)}
        ${suggest ? `<p class="hint">${esc(suggest)}</p>` : ""}
      </article>`;
  }

  function renderPlans() {
    const level = planLevel();
    if (!plansCache) {
      return `
        <div class="detail-head">
          <button type="button" class="icon-btn" data-act="close-plans" aria-label="Back to workouts">${chevron("left")}</button>
          <h2>Home plans</h2>
        </div>
        <p class="hint">Loading plans…</p>`;
    }
    const session = ui.planSession ? sessionById(ui.planSession) : null;
    if (session) {
      return `
        <div class="detail-head">
          <button type="button" class="icon-btn" data-act="plans-back" aria-label="Back to plans">${chevron("left")}</button>
          <h2>${esc(session.name)}</h2>
        </div>
        <p class="sub">${esc(session.plan)} · ${esc(session.equipment || "")}</p>
        <p>${esc(session.blurb || "")}</p>
        <p class="level-line" data-testid="level-summary">Level ${level.id} · ${esc(level.label)} · rest ${esc(level.rest)} · tempo ${esc(level.tempo)}</p>
        <div class="plan-blocks">
          ${(session.exercises || []).map((ex, index) => renderPlanExercise(ex, level, index)).join("")}
        </div>
        <button type="button" class="btn wo" data-act="start-plan" data-session="${esc(session.id)}">Start this workout</button>`;
    }
    const streak = easyStreak();
    const showUp = streak >= 3 && streak > (store.data.settings.levelSnoozeAt || 0) && level.id < 5;
    const showDown = hardStreak() >= 2 && level.id > 1;
    const byId = {};
    (plansCache.sessions || []).forEach((item) => {
      byId[item.id] = item;
    });
    return `
      <div class="detail-head">
        <button type="button" class="icon-btn" data-act="close-plans" aria-label="Back to workouts">${chevron("left")}</button>
        <h2>Home plans</h2>
      </div>
      <div class="disclaimer" data-testid="plan-disclaimer">${esc(plansCache.disclaimer || "")}</div>
      <div class="section-head"><h3>Difficulty</h3></div>
      <div class="seg" role="group" aria-label="Difficulty" data-testid="plan-levels">
        ${PLAN_LEVELS.map(
          (item) =>
            `<button type="button" data-act="plan-level" data-level="${item.id}" aria-label="${esc(item.name)}" aria-pressed="${item.id === level.id}">${item.id}</button>`
        ).join("")}
      </div>
      <p class="level-line" data-testid="level-summary">${esc(level.name)} · ${esc(level.label)} · ${level.sets} sets · ${esc(level.repLabel)} reps · rest ${esc(level.rest)} · tempo ${esc(level.tempo)} · bike ${level.bikeSteady} min</p>
      ${
        showUp
          ? `<div class="level-prompt" data-testid="level-up">
              <p>Your last few sessions felt comfortable. You can move to Level ${level.id + 1} when you want. No rush.</p>
              <div class="sheet-actions">
                <button type="button" class="btn secondary" data-act="level-stay">Stay at Level ${level.id}</button>
                <button type="button" class="btn primary" data-act="level-up">Move to Level ${level.id + 1}</button>
              </div>
            </div>`
          : ""
      }
      ${
        showDown
          ? `<div class="level-prompt" data-testid="level-down">
              <p>The last sessions felt too hard. You can drop a level and keep the same exercises easier.</p>
              <button type="button" class="btn secondary" data-act="level-down">Drop to Level ${level.id - 1}</button>
            </div>`
          : ""
      }
      <div class="section-head"><h3>This week</h3></div>
      <p class="hint">${esc(plansCache.weekNote || "")}</p>
      <div class="wo-list" data-testid="week-plan">
        ${(plansCache.week || [])
          .map((day) => {
            const item = day.session ? byId[day.session] : null;
            return `<div class="wo-row static">
              <div>
                <div class="title">${esc(day.day)}</div>
                <div class="meta">${item ? esc(item.name) + " · " + esc(item.plan) : "Rest"}</div>
              </div>
              ${
                item
                  ? `<button type="button" class="btn secondary slim" data-act="start-plan" data-session="${esc(item.id)}">Start ${esc(item.name)}</button>`
                  : ""
              }
            </div>`;
          })
          .join("")}
      </div>
      <div class="section-head"><h3>All sessions</h3></div>
      <div class="wo-list">
        ${(plansCache.sessions || [])
          .map(
            (item) => `<button type="button" class="wo-row" data-act="open-session" data-session="${esc(item.id)}" aria-label="Open ${esc(item.name)}">
              <div>
                <div class="title">${esc(item.name)}</div>
                <div class="meta">${esc(item.plan)} · ${esc(item.equipment || "")}</div>
              </div>
              <span class="chev">›</span>
            </button>`
          )
          .join("")}
      </div>`;
  }

  function weightChart(shown, all, goal, range) {
    if (!shown.length) return `<div class="empty" data-testid="weight-chart"><strong>No weigh-ins in this range</strong>Log a weight and it will show up here.</div>`;
    const today = dateKey();
    let x0 = shown[0].date;
    let x1 = shown[shown.length - 1].date;
    if (range !== "all") {
      const days = range === "90" ? 90 : range === "365" ? 365 : 30;
      x0 = addDays(today, -(days - 1));
      x1 = today;
    }
    const ma = shown.map((entry) => ({ date: entry.date, lb: movingAverage(all, entry.date) }));
    const ys = shown.map((entry) => entry.lb).concat(ma.map((entry) => entry.lb));
    if (goal) ys.push(goal);
    let min = Math.min.apply(null, ys);
    let max = Math.max.apply(null, ys);
    if (min === max) {
      min -= 1;
      max += 1;
    }
    const pad = (max - min) * 0.15;
    min -= pad;
    max += pad;
    const left = 36;
    const top = 12;
    const width = 280;
    const height = 120;
    const span = Math.max(daysBetween(x0, x1), 0);
    const xPos = (date) => (span <= 0 ? left + width / 2 : left + (daysBetween(x0, date) / span) * width);
    const yPos = (lb) => top + (1 - (lb - min) / (max - min)) * height;
    const line = (points) => points.map((point) => xPos(point.date).toFixed(1) + "," + yPos(point.lb).toFixed(1)).join(" ");
    const goalY = goal ? yPos(goal) : null;
    return `
      <svg class="weight-chart" data-testid="weight-chart" viewBox="0 0 320 150" role="img" aria-label="Weight over time">
        <line x1="${left}" y1="${top + height}" x2="${left + width}" y2="${top + height}" class="axis"></line>
        ${
          goalY != null
            ? `<line data-testid="weight-goal-line" x1="${left}" y1="${goalY.toFixed(1)}" x2="${left + width}" y2="${goalY.toFixed(1)}" class="goal"></line>`
            : ""
        }
        <polyline data-testid="weight-ma" points="${line(ma)}" class="ma"></polyline>
        <polyline data-testid="weight-line" points="${line(shown)}" class="actual"></polyline>
        ${shown
          .map(
            (entry) =>
              `<circle cx="${xPos(entry.date).toFixed(1)}" cy="${yPos(entry.lb).toFixed(1)}" r="2.5" class="dot"><title>${esc(entry.date)} ${esc(fmtLb(entry.lb))} lb</title></circle>`
          )
          .join("")}
      </svg>`;
  }

  function movingAverage(all, date) {
    const start = addDays(date, -6);
    const windowEntries = all.filter((entry) => entry.date >= start && entry.date <= date);
    if (!windowEntries.length) return null;
    const avg = windowEntries.reduce((sum, entry) => sum + entry.lb, 0) / windowEntries.length;
    return round1(avg);
  }

  function renderWeight() {
    const range = ui.weightRange || "30";
    const all = store.weightEntries();
    const today = dateKey();
    let shown = all;
    if (range !== "all") {
      const days = range === "90" ? 90 : range === "365" ? 365 : 30;
      const start = addDays(today, -(days - 1));
      shown = all.filter((entry) => entry.date >= start && entry.date <= today);
    }
    const latest = all.length ? all[all.length - 1] : null;
    const change = shown.length >= 2 ? round1(shown[shown.length - 1].lb - shown[0].lb) : null;
    const goal = store.data.settings.weightGoal;
    const changeText = change == null ? "—" : (change > 0 ? "+" : "") + change.toFixed(1) + " lb";
    const ranges = [
      ["30", "30 days"],
      ["90", "90 days"],
      ["365", "1 year"],
      ["all", "All"],
    ];
    const todayEntry = store.data.weights[today] || null;
    return `
      <h2 class="page-title">Weight</h2>
      <section class="chart-card" data-testid="weight-entry">
        <h3>Log weight</h3>
        <form id="weight-form" class="stack">
          <div class="field">
            <label for="weight-date">Date</label>
            <input id="weight-date" type="date" required max="${esc(today)}" value="${esc(today)}" />
          </div>
          <div class="field">
            <label for="weight-lb">Weight (lb)</label>
            <input id="weight-lb" type="number" inputmode="decimal" min="1" max="800" step="0.1" required value="${todayEntry ? esc(fmtLb(todayEntry.lb)) : ""}" />
          </div>
          <div class="field">
            <label for="weight-note">Note</label>
            <input id="weight-note" maxlength="140" placeholder="Morning, after coffee…" value="${esc(todayEntry ? todayEntry.note || "" : "")}" />
          </div>
          <button type="submit" class="btn primary">Save weight</button>
        </form>
      </section>
      ${weightTrendCard()}
      ${estimateCard()}
      <div class="stats">
        <div class="stat"><div class="k">Current</div><div class="v" data-testid="weight-current">${latest ? esc(fmtLb(latest.lb)) + " lb" : "—"}</div></div>
        <div class="stat"><div class="k">Change in view</div><div class="v" data-testid="weight-change">${esc(changeText)}</div></div>
      </div>
      <div class="seg" role="group" aria-label="Weight range">
        ${ranges
          .map(
            ([id, label]) =>
              `<button type="button" data-act="weight-range" data-range="${id}" aria-pressed="${range === id}">${label}</button>`
          )
          .join("")}
      </div>
      <section class="chart-card">
        <h3>Weight</h3>
        <div class="chart-avg">${goal ? "Goal " + esc(fmtLb(goal)) + " lb · " : ""}Line is each weigh-in. Blue is the 7-day average.</div>
        ${weightChart(shown, all, goal, range)}
      </section>
      <div class="section-head"><h3>Entries</h3></div>
      ${
        shown.length
          ? `<div class="food-list" data-testid="weight-list">${shown
              .slice()
              .reverse()
              .map(
                (entry) => `<div class="food-row">
                  <div>
                    <div class="name">${esc(fmtLb(entry.lb))} lb</div>
                    <div class="meta">${esc(formatDate(entry.date))}${entry.note ? " · " + esc(entry.note) : ""}</div>
                  </div>
                  <div class="food-actions">
                    <button type="button" class="icon-btn" data-act="edit-weight" data-date="${esc(entry.date)}" aria-label="Edit weight ${esc(entry.date)}">✎</button>
                    <button type="button" class="icon-btn" data-act="delete-weight" data-date="${esc(entry.date)}" aria-label="Delete weight ${esc(entry.date)}">✕</button>
                  </div>
                </div>`
              )
              .join("")}</div>`
          : `<div class="empty" data-testid="weight-empty"><strong>No weigh-ins yet</strong>One entry per day. Logging the same day again replaces it.</div>`
      }
    `;
  }

  function setTabSelected() {
    document.querySelectorAll(".tab").forEach((tab) => {
      tab.setAttribute("aria-selected", tab.getAttribute("data-tab") === ui.tab ? "true" : "false");
    });
  }

  function render() {
    setTabSelected();
    const onSettings = ui.tab === "settings";
    const view =
      ui.tab === "today"
        ? renderToday()
        : ui.tab === "workouts"
          ? renderWorkouts()
          : ui.tab === "history"
            ? renderHistory()
            : ui.tab === "weight"
              ? renderWeight()
              : renderSettings();
    els.main.innerHTML = view;
    els.main.scrollTop = 0;
    if (onSettings) paintSnapshots();
  }

  function manualValue(food, key) {
    if (!food || !food.manualNutrients || food.manualNutrients[key] == null) return "";
    return food.manualNutrients[key];
  }
  function formOrganic() {
    const box = document.getElementById("food-organic");
    return !!(box && box.checked);
  }
  function formIngredients() {
    return String((document.getElementById("food-ingredients") || {}).value || "").trim();
  }
  function readManualNutrients() {
    if (ui.foodBase) return null;
    const map = [
      ["food-fat", "fat"],
      ["food-sat", "sat"],
      ["food-fiber", "fiber"],
      ["food-added", "added"],
      ["food-sodium", "na"],
    ];
    const out = {};
    let any = false;
    map.forEach((pair) => {
      const el = document.getElementById(pair[0]);
      if (!el || String(el.value).trim() === "") return;
      const n = Number(el.value);
      if (!Number.isFinite(n)) return;
      out[pair[1]] = n;
      any = true;
    });
    return any ? out : null;
  }

  function openFoodSheet(existing) {
    const isEdit = Boolean(existing);
    ui.sheet = { type: "food", id: existing && existing.id };
    ui.foodBase = null;
    ui.mealItems = [];
    openSheet(`
      <h3>${isEdit ? "Edit food" : "Add food"}</h3>
      ${
        isEdit
          ? ""
          : `<div class="field">
              <div class="seg meal-picker" data-testid="meal-picker" role="group" aria-label="Meal">
                ${["breakfast", "lunch", "dinner", "snack"]
                  .map(
                    (id) =>
                      `<button type="button" data-act="meal-slot" data-meal="${id}" aria-pressed="${(ui.meal || mealForNow()) === id}">${mealLabel(id)}</button>`
                  )
                  .join("")}
              </div>
              <label for="food-search">Search foods</label>
              <div class="search-row">
                <input id="food-search" placeholder="Eggs, chicken breast, banana…" autocomplete="off" enterkeyhint="search" />
                <button type="button" class="btn secondary slim" data-act="scan-barcode" aria-label="Scan barcode">Scan</button>
                <button type="button" class="btn secondary slim" data-act="toggle-drinks" data-testid="drinks-filter" aria-pressed="false">Drinks</button>
              </div>
              <div class="search-tools">
                <button type="button" class="btn secondary slim" data-act="toggle-filters" data-testid="search-filters">Filters</button>
                <button type="button" class="btn secondary slim" data-act="toggle-barcode" data-testid="barcode-toggle">Barcode</button>
                <button type="button" class="btn secondary slim" data-act="toggle-manual" data-testid="manual-toggle">Type it in</button>
              </div>
              <div id="sheet-recents" data-testid="sheet-recents" hidden></div>
            </div>
            <div id="food-search-panel" data-testid="food-search-panel">
            <div class="field-row" id="search-filters" hidden>
              <div class="field">
                <label for="food-store">Warehouse</label>
                <select id="food-store" data-act="food-store">
                  <option value="">Costco and Sam's Club</option>
                  <option value="costco">Costco</option>
                  <option value="sams">Sam's Club</option>
                  <option value="grocery">Grocery brands</option>
                </select>
              </div>
              <div class="field">
                <label for="food-place">Restaurant</label>
                <select id="food-place" data-act="food-place">
                  <option value="">All restaurants and common foods</option>
                </select>
              </div>
            </div>
            <div id="search-results" data-testid="search-results"></div>
            <div id="drink-results" data-testid="drink-results" hidden></div>
            <div id="club-results" data-testid="club-results" hidden></div>
            <div id="saved-results" data-testid="saved-results" hidden></div>
            <div id="restaurant-results" data-testid="restaurant-results" hidden></div>
            <div id="usda-results" data-testid="usda-results" hidden></div>
            <p id="live-status" class="hint" data-testid="live-status"></p>
            <div id="usda-live-results" data-testid="usda-live-results"></div>
            <p id="brand-status" class="hint" data-testid="brand-status"></p>
            <div id="brand-results" data-testid="brand-results"></div>
            <div id="food-detail" class="food-detail" data-testid="food-detail" hidden></div>
            </div>
            <div class="barcode-row" id="barcode-panel" hidden>
              <div class="field grow">
                <label for="food-barcode">Barcode</label>
                <input id="food-barcode" inputmode="numeric" autocomplete="off" placeholder="Type or scan" />
              </div>
              <button type="button" class="btn secondary slim" data-act="lookup-barcode">Look up</button>
              <label class="btn secondary slim">Photo<input id="barcode-photo" data-testid="barcode-photo" type="file" accept="image/*" capture="environment" hidden /></label>
            </div>
            <p id="barcode-status" class="hint" data-testid="barcode-status"></p>
            <button type="button" class="btn secondary" id="add-from-label" data-act="add-from-label" data-testid="add-from-label" hidden>Add from label</button>
            <form id="label-form" class="stack" data-mode="scan" hidden>
              <p class="hint" data-label-code></p>
              <input type="hidden" name="code" value="" />
              <div class="field"><label>Name</label><input name="name" maxlength="140" /></div>
              <div class="field"><label>Serving size</label><input name="serving" maxlength="80" /></div>
              <div class="field-row">
                <div class="field"><label>Calories</label><input name="calories" type="number" min="0" step="1" /></div>
                <div class="field"><label>Protein (g)</label><input name="protein" type="number" min="0" step="0.1" /></div>
              </div>
              <div class="field-row">
                <div class="field"><label>Carbs (g)</label><input name="carb" type="number" min="0" step="0.1" /></div>
                <div class="field"><label>Fat (g)</label><input name="fat" type="number" min="0" step="0.1" /></div>
              </div>
              <div class="field"><label>Fiber (g)</label><input name="fiber" type="number" min="0" step="0.1" /></div>
              <div class="field"><label>Ingredients (optional)</label><textarea name="ingredients" rows="2"></textarea></div>
              <button type="submit" class="btn primary">Save label</button>
            </form>
            <details class="barcode-debug">
              <summary>Scan details</summary>
              <pre id="barcode-debug" data-testid="barcode-debug"></pre>
            </details>
            <div id="portion-panel" data-testid="portion-panel" hidden>
              <button type="button" class="btn secondary slim" data-act="back-to-search">Back to search</button>
              <div id="template-panel" data-testid="template-panel" hidden></div>
              <div id="addin-box" data-testid="addin-box"></div>
              <p id="portion-total" class="meal-total" data-testid="portion-total"></p>
              <button type="button" class="btn secondary" data-act="start-addin" data-testid="add-in">+ Add-in</button>
            </div>
            <div id="scan-panel" class="scan-panel" hidden>
              <video id="scan-video" playsinline webkit-playsinline muted autoplay></video>
              <p id="scan-status" class="hint" data-testid="scan-status"></p>
              <div class="sheet-actions">
                <button type="button" class="btn secondary" id="barcode-torch" data-act="barcode-torch" hidden>Light</button>
                <button type="button" class="btn secondary" data-act="stop-scan">Close camera</button>
              </div>
            </div>`
      }
      <form id="food-form" class="stack">
        <div id="serving-adjust" class="serving-adjust" data-testid="serving-adjust" hidden>
          <p id="serving-label" class="hint"></p>
          <div class="field-row">
            <div class="field">
              <label for="food-servings">Amount</label>
              <div class="qty-step">
                <button type="button" class="btn secondary" data-act="qty-step" data-dir="-1" aria-label="Less">−</button>
                <input id="food-servings" type="number" inputmode="decimal" min="0" step="any" value="1" disabled />
                <button type="button" class="btn secondary" data-act="qty-step" data-dir="1" aria-label="More">+</button>
              </div>
            </div>
            <div class="field">
              <label for="food-unit">Unit</label>
              <select id="food-unit" data-act="food-unit"></select>
            </div>
          </div>
          <p id="pick-grade" class="hint" data-testid="pick-grade"></p>
          <div id="pour-row" data-testid="pour-row" hidden></div>
          <button type="button" class="btn secondary" data-act="add-to-meal">Add to meal</button>
        </div>
        <div id="meal-builder" data-testid="meal-builder">
          <div id="meal-lines"></div>
          <p id="meal-total" class="meal-total" data-testid="meal-total" hidden></p>
          <div class="field" id="meal-name-wrap" hidden>
            <label for="meal-name">Meal name</label>
            <input id="meal-name" maxlength="80" placeholder="Breakfast" />
            <label for="meal-servings">Servings this recipe makes</label>
            <input id="meal-servings" type="number" inputmode="numeric" min="1" step="1" value="1" />
            <label for="meal-log-servings">Servings to log now</label>
            <input id="meal-log-servings" type="number" inputmode="decimal" min="0.25" step="0.25" value="1" />
            <p class="hint">Logging uses one serving of the saved recipe. A recipe that makes 4 servings is stored per serving.</p>
          </div>
        </div>
        <div id="manual-panel" data-testid="manual-panel" ${isEdit ? "" : "hidden"}>
        <div class="field">
          <label for="food-name">Food</label>
          <input id="food-name" name="name" maxlength="140" placeholder="Greek yogurt" value="${esc(existing ? existing.name : "")}" />
        </div>
        <div class="field-row">
          <div class="field">
            <label for="food-cal">Calories</label>
            <input id="food-cal" name="calories" type="number" inputmode="numeric" min="0" step="1" value="${esc(existing ? existing.calories : "")}" />
          </div>
          <div class="field">
            <label for="food-pro">Protein (g)</label>
            <input id="food-pro" name="protein" type="number" inputmode="decimal" min="0" step="0.1" value="${esc(existing ? existing.protein : "")}" />
          </div>
        </div>
        <label class="check"><input type="checkbox" id="food-organic" data-act="food-organic" ${existing && existing.organic ? "checked" : ""} /> Organic</label>
        <div class="field">
          <label for="food-ingredients">Ingredients (optional)</label>
          <textarea id="food-ingredients" rows="2" maxlength="1200" placeholder="chicken, olive oil, salt">${esc(existing && existing.ingredients ? existing.ingredients : "")}</textarea>
        </div>
        <details class="more-nutri">
          <summary>Extra numbers for a food you type in</summary>
          <p class="hint">Used only when this entry is not chosen from the database. Leave a box blank if you do not know it. These describe the amount above.</p>
          <div class="field-row">
            <div class="field"><label for="food-fat">Fat (g)</label><input id="food-fat" type="number" inputmode="decimal" min="0" step="0.1" value="${esc(manualValue(existing, "fat"))}" /></div>
            <div class="field"><label for="food-sat">Sat fat (g)</label><input id="food-sat" type="number" inputmode="decimal" min="0" step="0.1" value="${esc(manualValue(existing, "sat"))}" /></div>
          </div>
          <div class="field-row">
            <div class="field"><label for="food-fiber">Fiber (g)</label><input id="food-fiber" type="number" inputmode="decimal" min="0" step="0.1" value="${esc(manualValue(existing, "fiber"))}" /></div>
            <div class="field"><label for="food-added">Added sugar (g)</label><input id="food-added" type="number" inputmode="decimal" min="0" step="0.1" value="${esc(manualValue(existing, "added"))}" /></div>
          </div>
          <div class="field"><label for="food-sodium">Sodium (mg)</label><input id="food-sodium" type="number" inputmode="decimal" min="0" step="1" value="${esc(manualValue(existing, "na"))}" /></div>
        </details>
        <details class="grade-note"><summary>How grades work</summary>${gradeHelpHtml()}</details>
        </div>
        ${isEdit ? "" : `<label class="check"><input type="checkbox" id="food-fav" /> Save as favorite</label>`}
        ${isEdit && existing ? foodGradeButton(existing) : ""}
        <div class="sheet-actions">
          <button type="button" class="btn secondary" data-act="close-sheet">Cancel</button>
          <button type="submit" class="btn primary">${isEdit ? "Save" : "Add"}</button>
        </div>
      </form>
    `);
    if (!isEdit) {
      ui.meal = ui.meal || mealForNow();
      ui.template = null;
      renderUnifiedSearch("");
      ensureRestaurants().then(() => fillRestaurantFilter()).catch(() => {});
      ensureClubs().catch(() => {});
      ensureDrinks().catch(() => {});
      ensureTemplates();
    }
  }
  function renderSheetRecents() {
    const box = document.getElementById("sheet-recents");
    if (!box) return;
    const favIds = new Set(store.data.favorites.map((item) => item.name.toLowerCase()));
    const merged = [];
    const seen = new Set();
    store.data.favorites.concat(store.data.recents).forEach((item) => {
      const key = String(item.name || "").toLowerCase();
      if (!key || seen.has(key)) return;
      seen.add(key);
      merged.push(item);
    });
    if (!merged.length) {
      box.innerHTML = "";
      return;
    }
    box.innerHTML = `<div class="chip-row">${merged
      .slice(0, 8)
      .map(
        (item) =>
          `<button type="button" class="chip ${favIds.has(item.name.toLowerCase()) ? "fav" : ""}" data-act="quick-add" data-name="${esc(item.name)}" data-calories="${esc(item.calories)}" data-protein="${esc(item.protein)}"><span class="name">${esc(item.name)}</span><span class="meta">${fmtNum(item.calories)} cal</span></button>`
      )
      .join("")}</div>`;
  }

  function openWeightSheet(date) {
    const key = date || ui.date || dateKey();
    const entry = store.data.weights[key];
    ui.sheet = { type: "weight", date: key };
    openSheet(`
      <h3>${entry ? "Edit weight" : "Log weight"}</h3>
      <form id="weight-form" class="stack">
        <div class="field">
          <label for="weight-date">Date</label>
          <input id="weight-date" type="date" required max="${esc(dateKey())}" value="${esc(key)}" />
        </div>
        <div class="field">
          <label for="weight-lb">Weight (lb)</label>
          <input id="weight-lb" type="number" inputmode="decimal" min="1" max="800" step="0.1" required value="${entry ? esc(fmtLb(entry.lb)) : ""}" />
        </div>
        <div class="field">
          <label for="weight-note">Note</label>
          <input id="weight-note" maxlength="140" placeholder="Morning, after coffee…" value="${esc(entry ? entry.note || "" : "")}" />
        </div>
        <p class="hint">One entry per day. Saving this date again replaces it.</p>
        <div class="sheet-actions">
          <button type="button" class="btn secondary" data-act="close-sheet">Cancel</button>
          <button type="submit" class="btn primary">Save weight</button>
        </div>
      </form>
    `);
  }

  function openExerciseSheet() {
    ui.sheet = { type: "exercise" };
    const names = store.data.exerciseNames;
    openSheet(`
      <h3>Add exercise</h3>
      <form id="ex-form" class="stack">
        <div class="field">
          <label for="ex-name">Exercise name</label>
          <input id="ex-name" name="name" required maxlength="80" list="sheet-ex-names" placeholder="Bench press" autocomplete="off" />
          <datalist id="sheet-ex-names">${names.map((n) => `<option value="${esc(n)}"></option>`).join("")}</datalist>
        </div>
        <div class="sheet-actions">
          <button type="button" class="btn secondary" data-act="close-sheet">Cancel</button>
          <button type="submit" class="btn wo">Add</button>
        </div>
      </form>
    `);
  }

  function openStartWorkoutSheet() {
    ui.sheet = { type: "start-workout" };
    openSheet(`
      <h3>Start workout</h3>
      <form id="start-wo-form" class="stack">
        <div class="field">
          <label for="start-wo-date">Date</label>
          <input id="start-wo-date" type="date" required value="${esc(dateKey())}" max="${esc(dateKey())}" />
        </div>
        <div class="sheet-actions">
          <button type="button" class="btn secondary" data-act="close-sheet">Cancel</button>
          <button type="submit" class="btn wo">Start</button>
        </div>
      </form>
    `);
  }

  function saveGoalsFromInputs() {
    const cal = document.getElementById("goal-cal");
    const pro = document.getElementById("goal-pro");
    const weight = document.getElementById("goal-weight");
    if (!cal || !pro) return;
    store.setGoals(cal.value, pro.value, weight ? weight.value : store.data.settings.weightGoal);
  }

  function backupStatusText(settings) {
    const last = Number(settings && settings.lastBackupAt);
    if (!(last > 0)) return "Last backup: never. A backup every couple of weeks keeps the log safe.";
    const days = Math.floor((Date.now() - last) / 86400000);
    const when = new Date(last).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
    if (days >= 14) return "Last backup: " + when + ". That was " + days + " days ago. A fresh export would be wise.";
    return "Last backup: " + when + ".";
  }
  async function exportBackup() {
    store.data.settings.lastBackupAt = Date.now();
    store.save();
    const payload = JSON.stringify(store.exportPayload(), null, 2);
    const filename = `fittrack-backup-${dateKey()}.json`;
    const blob = new Blob([payload], { type: "application/json" });
    const file = new File([blob], filename, { type: "application/json" });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "FitTrack backup" });
        render();
        toast("Backup shared");
        return;
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    render();
    toast("Backup downloaded");
  }

  function importBackupFile(file) {
    const reader = new FileReader();
    reader.onerror = () => toast("Could not read that file");
    reader.onload = () => {
      try {
        const obj = JSON.parse(String(reader.result));
        if (!obj || typeof obj !== "object") throw new Error("Invalid");
        if (!obj.settings && !obj.days && !obj.workouts) throw new Error("Not a FitTrack backup");
        if (!confirm("Replace all FitTrack data on this device with the backup?")) return;
        store.importPayload(obj);
        store.data.settings.lastBackupAt = Date.now();
        store.save();
        ui.date = dateKey();
        ui.workoutId = null;
        closeSheet();
        render();
        toast("Backup imported");
      } catch (err) {
        toast("That file isn’t a valid FitTrack backup");
      }
    };
    reader.readAsText(file);
  }

  function onClick(event) {
    const btn = event.target.closest("[data-act]");
    if (!btn) return;
    const act = btn.getAttribute("data-act");

    if (act === "timer-start" || act === "timer-pause" || act === "timer-reset") {
      const key = btn.getAttribute("data-timer-key");
      if (!key) return;
      if (act === "timer-start") startTimer(key);
      else if (act === "timer-pause") pauseTimer(key);
      else resetTimer(key);
      return;
    }
    if (act === "frame-next" || act === "frame-prev" || act === "frame-dot") {
      const fig = btn.closest(".demo");
      if (!fig) return;
      const current = Number(fig.getAttribute("data-step")) || 0;
      const next = act === "frame-dot" ? Number(btn.getAttribute("data-index")) || 0 : current + (act === "frame-next" ? 1 : -1);
      paintDemoFrame(fig, next);
      return;
    }

    if (act === "tab") {
      const next = btn.getAttribute("data-tab");
      if (next === "workouts" && ui.tab === "workouts") {
        ui.workoutsMode = "list";
        ui.planSession = null;
        ui.workoutId = null;
        ui.returnDate = null;
      }
      ui.tab = next;
      if (ui.tab !== "workouts") ui.workoutId = null;
      if (ui.tab === "workouts") ui.workoutId = null;
      closeSheet();
      render();
      return;
    }
    if (act === "prev-day") {
      ui.date = addDays(ui.date, -1);
      render();
      return;
    }
    if (act === "jump-today") {
      ui.date = dateKey();
      render();
      return;
    }
    if (act === "add-day-workout") {
      const workout = store.createWorkout(ui.date);
      ui.workoutId = workout.id;
      ui.tab = "workouts";
      rememberActiveWorkout(workout.id);
      render();
      return;
    }
    if (act === "delete-day-workout") {
      if (confirm("Delete this workout?")) {
        store.deleteWorkout(btn.getAttribute("data-id"));
        render();
      }
      return;
    }
    if (act === "next-day") {
      const next = addDays(ui.date, 1);
      if (next <= dateKey()) {
        ui.date = next;
        render();
      }
      return;
    }
    if (act === "add-food") {
      openFoodSheet(null);
      return;
    }
    if (act === "edit-food") {
      const food = store.foodsOn(ui.date).find((f) => f.id === btn.getAttribute("data-id"));
      if (food) openFoodSheet(food);
      return;
    }
    if (act === "delete-food") {
      const id = btn.getAttribute("data-id");
      const food = store.foodsOn(ui.date).find((f) => f.id === id);
      if (food && confirm(`Delete “${food.name}”?`)) {
        store.deleteFood(ui.date, id);
        render();
      }
      return;
    }
    if (act === "toggle-fav") {
      const food = store.foodsOn(ui.date).find((f) => f.id === btn.getAttribute("data-id"));
      if (food) {
        store.toggleFavorite(food);
        render();
      }
      return;
    }
    if (act === "quick-add") {
      const name = btn.getAttribute("data-name");
      const fav = store.data.favorites.find((item) => item.name === name);
      const recent = store.data.recents.find((item) => item.name === name);
      const src = fav || recent;
      store.addFood(ui.date, {
        name,
        calories: src ? src.calories : btn.getAttribute("data-calories"),
        protein: src ? src.protein : btn.getAttribute("data-protein"),
        items: src && src.items,
        qty: src && src.qty,
        organic: src && src.organic,
        ingredients: src && src.ingredients,
        manualNutrients: src && src.manualNutrients,
        carb: src && src.carb,
        fat: src && src.fat,
        fiber: src && src.fiber,
        recipeServings: src && src.recipeServings,
        loggedServings: src && src.recipeServings ? 1 : src && src.loggedServings,
        meal: ui.meal || mealForNow(),
        drink: !!(src && src.drink),
      });
      render();
      toast("Added " + name);
      return;
    }
    if (act === "close-sheet") {
      closeSheet();
      return;
    }
    if (act === "grade-help") {
      openSheet(`<h3>How grades work</h3>${gradeHelpHtml()}<div class="sheet-actions"><button type="button" class="btn secondary" data-act="close-sheet">Close</button></div>`);
      return;
    }
    if (act === "food-info") {
      const logId = btn.getAttribute("data-log-id");
      if (logId) {
        const food = store.foodsOn(ui.date).find((item) => item.id === logId);
        if (food) showFoodDetail({ log: food });
        return;
      }
      const source = btn.getAttribute("data-source");
      const index = Number(btn.getAttribute("data-index"));
      const bucket = source === "restaurant" ? ui.restaurantHits : source === "club" ? ui.clubHits : source === "off" ? ui.offHits : source === "usda-live" ? ui.usdaLiveHits : ui.usdaHits;
      const food = bucket && bucket[index];
      if (food) showFoodDetail({ food, organic: formOrganic(), ingredients: formIngredients() });
      return;
    }
    if (act === "pick-saved") {
      const hit = (ui.savedHits || [])[Number(btn.getAttribute("data-index"))];
      if (!hit) return;
      if (hit.fixed || hit.menu) {
        applyFoodBase({
          fixed: true,
          club: true,
          name: hit.name,
          brand: hit.brand,
          upc: hit.upc,
          badge: hit.badge || "Saved",
          source: hit.source,
          calories: hit.calories,
          protein: hit.protein,
          serving: hit.serving,
          ingredients: hit.ingredients,
          nova: hit.nova,
          organic: hit.organic,
          menu: hit.menu,
        });
      } else {
        applyFoodBase(hit);
      }
      return;
    }
    if (act === "toggle-filters" || act === "toggle-barcode" || act === "toggle-manual") {
      const id = act === "toggle-filters" ? "search-filters" : act === "toggle-barcode" ? "barcode-panel" : "manual-panel";
      const panel = document.getElementById(id);
      if (panel) panel.hidden = !panel.hidden;
      return;
    }
    if (act === "back-to-search") {
      hidePortionPanel();
      const search = document.getElementById("food-search");
      renderUnifiedSearch(search ? search.value : "");
      return;
    }
    if (act === "start-addin") {
      const line = currentLine();
      if (line && line.name) {
        ui.mealItems = ui.mealItems || [];
        ui.mealItems.push(line);
      }
      hidePortionPanel();
      const search = document.getElementById("food-search");
      if (search) {
        search.value = "";
        search.focus();
      }
      renderUnifiedSearch("");
      renderAddinBox();
      return;
    }
    if (act === "template-opt") {
      if (!ui.template) return;
      const key = btn.getAttribute("data-key");
      const raw = btn.getAttribute("data-value");
      ui.templateChoices[key] = /^-?\d+(\.\d+)?$/.test(raw) ? Number(raw) : raw;
      paintTemplate();
      return;
    }
    if (act === "pick-unified") {
      const hit = (ui.searchHits || [])[Number(btn.getAttribute("data-index"))];
      if (!hit) return;
      if (hit.kind === "template") {
        ensureFoods().then(() => openTemplate(hit.item));
        return;
      }
      if (hit.kind === "drink") {
        ui.drinkHits = [hit.item];
        applyDrink(hit.item, hit.item.defaultOz);
        return;
      }
      if (hit.kind === "history") {
        applyFoodBase({
          name: hit.item.name,
          calories: hit.item.calories,
          protein: hit.item.protein,
          serving: "1 serving",
          fixed: true,
        });
        return;
      }
      if (hit.kind === "restaurant" || hit.kind === "club") {
        const food = hit.item;
        const label = hit.kind === "club" ? food.storeName + " " + clubTitle(food) : food.restaurant + " " + food.name;
        applyFoodBase({
          name: label,
          calories: food.calories,
          protein: food.protein,
          serving: food.serving || "1 serving",
          fixed: true,
          club: hit.kind === "club",
          restaurant: hit.kind === "restaurant" ? food.restaurant : "",
          ingredients: food.source || food.ingredients || "",
          menu: food,
        });
        return;
      }
      const food = hit.item;
      applyFoodBase({
        name: food.name,
        kcal100: food.kcal100,
        pro100: food.pro100,
        portions: food.portions,
        nut: food.nut,
      });
      return;
    }
    if (act === "log-unified") {
      const hit = (ui.searchHits || [])[Number(btn.getAttribute("data-index"))];
      if (!hit) return;
      if (hit.kind === "template") {
        ensureFoods().then(() => {
          openTemplate(hit.item);
          const built = ui.foodBase;
          store.addFood(ui.date, {
            name: hit.item.name,
            calories: built.perCalories,
            protein: built.perProtein,
            drink: false,
            meal: ui.meal || mealForNow(),
            ingredients: built.ingredients,
          });
          closeSheet();
          render();
          toast("Added " + hit.item.name);
        });
        return;
      }
      const food = hit.item;
      const shown = hit.kind === "drink" ? drinkDisplay(food) : food;
      const portion = hit.kind === "usda" ? sensiblePortion(food) : null;
      store.addFood(ui.date, {
        name: hit.kind === "restaurant" ? food.restaurant + " " + food.name : hit.kind === "club" ? food.storeName + " " + clubTitle(food) : shown.name,
        calories: portion ? Math.round(food.kcal100 * portion.grams / 100) : shown.calories,
        protein: portion ? round1(food.pro100 * portion.grams / 100) : shown.protein,
        drink: hit.kind === "drink",
        meal: ui.meal || mealForNow(),
        ingredients: food.source || food.recipe || "",
      });
      render();
      toast("Added " + shown.name);
      return;
    }
    if (act === "pick-food") {
      if (btn.getAttribute("data-source") === "club") {
        const label = btn.getAttribute("data-name");
        const hit = (ui.clubHits || []).find((item) => item.storeName + " " + clubTitle(item) === label);
        if (!hit) return;
        applyFoodBase({
          fixed: true,
          club: true,
          name: clubTitle(hit),
          brand: hit.brand,
          upc: hit.upc,
          badge: hit.storeName,
          source: hit.source,
          calories: hit.calories,
          protein: hit.protein,
          serving: hit.serving,
          ingredients: hit.ingredients,
          nova: hit.nova,
          organic: hit.organic,
          menu: hit,
        });
        return;
      }
      if (btn.getAttribute("data-fixed") === "1") {
        const label = btn.getAttribute("data-name");
        const hit = (ui.restaurantHits || []).find((item) => item.restaurant + " " + item.name === label);
        applyFoodBase({
          fixed: true,
          name: label,
          restaurant: hit ? hit.restaurant : "Menu",
          calories: Number(btn.getAttribute("data-cal")),
          protein: Number(btn.getAttribute("data-pro")),
          serving: btn.getAttribute("data-serving") || "1 serving",
          menu: hit,
        });
        return;
      }
      let portions = [];
      try {
        portions = JSON.parse(btn.getAttribute("data-portions") || "[]");
      } catch (err) {
        portions = [];
      }
      const source = btn.getAttribute("data-source");
      const hitList = source === "off" ? ui.offHits : ui.usdaHits;
      const picked = (hitList || []).find((item) => item.name === btn.getAttribute("data-name"));
      applyFoodBase({
        name: btn.getAttribute("data-name"),
        kcal100: Number(btn.getAttribute("data-kcal100")),
        pro100: Number(btn.getAttribute("data-pro100")),
        portions,
        calories: Number(btn.getAttribute("data-cal")),
        protein: Number(btn.getAttribute("data-pro")),
        grams: Number(btn.getAttribute("data-grams")) || 0,
        serving: btn.getAttribute("data-serving") || "",
        nut: picked && picked.nut,
        ingredients: picked && picked.ingredients,
      });
      return;
    }
    if (act === "add-to-meal") {
      const line = currentLine();
      if (!line || !line.name) {
        toast("Choose a food first");
        return;
      }
      ui.mealItems = ui.mealItems || [];
      ui.mealItems.push(line);
      if (line.unit && line.unit !== "manual") store.rememberFoodUse(line.name, { amount: line.amount, unit: line.unit });
      renderMeal();
      clearPicker();
      hidePortionPanel();
      renderAddinBox();
      const search = document.getElementById("food-search");
      if (search) search.focus();
      renderUnifiedSearch(search ? search.value : "");
      return;
    }
    if (act === "remove-meal-item") {
      const index = Number(btn.getAttribute("data-index"));
      if (ui.mealItems && index >= 0) ui.mealItems.splice(index, 1);
      renderMeal();
      return;
    }
    if (act === "lookup-barcode") {
      const input = document.getElementById("food-barcode");
      const search = document.getElementById("food-search");
      const typed = input && input.value.trim() ? input.value : "";
      const fromSearch = search && /^\d{8,14}$/.test(search.value.trim()) ? search.value.trim() : "";
      lookupBarcode(typed || fromSearch);
      return;
    }
    if (act === "scan-barcode") {
      startScan();
      return;
    }
    if (act === "barcode-torch") {
      toggleTorch();
      return;
    }
    if (act === "stop-scan") {
      stopScan();
      const panel = document.getElementById("scan-panel");
      if (panel) panel.hidden = true;
      return;
    }
    if (act === "log-weight") {
      openWeightSheet(ui.tab === "today" ? ui.date : dateKey());
      return;
    }
    if (act === "edit-weight") {
      const date = btn.getAttribute("data-date");
      const dateEl = document.getElementById("weight-date");
      if (date && dateEl) {
        dateEl.value = date;
        dateEl.dispatchEvent(new Event("input", { bubbles: true }));
        const lb = document.getElementById("weight-lb");
        if (lb) lb.focus();
        dateEl.scrollIntoView({ block: "center" });
        return;
      }
      openWeightSheet(date);
      return;
    }
    if (act === "delete-weight") {
      const date = btn.getAttribute("data-date");
      if (date && confirm("Delete the weigh-in on " + formatDate(date) + "?")) {
        store.deleteWeight(date);
        render();
      }
      return;
    }
    if (act === "weight-range") {
      ui.weightRange = btn.getAttribute("data-range") || "30";
      render();
      return;
    }
    if (act === "open-return") {
      ui.workoutId = null;
      ui.planSession = null;
      ui.returnDate = null;
      ui.workoutsMode = "return";
      render();
      ensureReturn()
        .then(() => {
          if (ui.workoutsMode === "return") render();
        })
        .catch(() => toast("Could not load the Return to Strength plan"));
      return;
    }
    if (act === "close-return") {
      ui.workoutsMode = "list";
      ui.returnDate = null;
      render();
      return;
    }
    if (act === "return-back") {
      ui.returnDate = null;
      render();
      return;
    }
    if (act === "open-return-day") {
      ui.returnDate = btn.getAttribute("data-date");
      render();
      return;
    }
    if (act === "start-return") {
      const date = btn.getAttribute("data-date");
      openReturnWorkout(date, date);
      return;
    }
    if (act === "do-return-today") {
      const date = btn.getAttribute("data-date");
      openReturnWorkout(date, dateKey());
      return;
    }
    if (act === "copy-yesterday") {
      const from = addDays(ui.date, -1);
      const count = store.copyFoods(from, ui.date);
      render();
      toast(count ? "Copied " + count + " item" + (count === 1 ? "" : "s") : "Yesterday has no foods");
      return;
    }
    if (act === "copy-to-today") {
      const count = store.copyFoods(ui.date, dateKey());
      ui.date = dateKey();
      render();
      toast(count ? "Copied " + count + " item" + (count === 1 ? "" : "s") + " to today" : "That day has no foods");
      return;
    }
    if (act === "repeat-food") {
      const food = store.foodsOn(ui.date).find((item) => item.id === btn.getAttribute("data-id"));
      if (!food) return;
      store.addFood(dateKey(), Object.assign({}, food, { favorite: false }));
      if (ui.date !== dateKey()) ui.date = dateKey();
      render();
      toast("Added " + food.name + " to today");
      return;
    }
    if (act === "add-from-label") {
      const form = document.getElementById("label-form");
      if (form && form.closest("#sheet")) {
        showInlineLabel((document.getElementById("food-barcode") || {}).value || (form.querySelector('[name="code"]') || {}).value || "");
        return;
      }
      const code = (document.getElementById("food-barcode") || {}).value || "";
      openLabelEditor(code, "scan");
      return;
    }
    if (act === "toggle-drinks") {
      ui.drinksOnly = !ui.drinksOnly;
      btn.setAttribute("aria-pressed", ui.drinksOnly ? "true" : "false");
      const search = document.getElementById("food-search");
      renderUnifiedSearch(search ? search.value : "");
      return;
    }
    if (act === "pick-drink") {
      const drink = (ui.drinkHits || [])[Number(btn.getAttribute("data-index"))];
      if (drink) applyDrink(drink, drink.defaultOz);
      return;
    }
    if (act === "drink-pour") {
      const drink = ui.currentDrink || (ui.drinkHits || [])[Number(btn.getAttribute("data-index"))];
      if (drink) applyDrink(drink, Number(btn.getAttribute("data-oz")));
      return;
    }
    if (act === "drink-opt") {
      if (!ui.drinkSpec) return;
      const key = btn.getAttribute("data-key");
      if (key === "smoked") ui.drinkSpec.smoked = btn.getAttribute("aria-pressed") !== "true";
      else if (key === "cherry") ui.drinkSpec.cherry = btn.getAttribute("data-value");
      else ui.drinkSpec[key] = Number(btn.getAttribute("data-value"));
      paintBuiltDrink();
      return;
    }
    if (act === "drink-preset") {
      ui.drinkSpec = { proof: 100, oz: 2.5, sweetener: "rich-0.5", dashes: 3, cherries: 1, cherry: "jarred" };
      ui.drinkNameEdited = false;
      const name = document.getElementById("food-name");
      if (name) name.value = "Bar-style Old Fashioned";
      ui.drinkNameEdited = true;
      paintBuiltDrink();
      if (name) name.value = "Bar-style Old Fashioned";
      return;
    }
    if (act === "save-drink-recipe") {
      const built = ui.drinkBuilt;
      const nameEl = document.getElementById("food-name");
      const name = (nameEl && nameEl.value.trim()) || (ui.currentDrink && ui.currentDrink.name);
      if (!built || !name) return;
      store._ensureFavorite({
        name,
        calories: built.calories,
        protein: built.protein,
        carb: built.carb,
        fat: built.fat,
        drink: true,
        ingredients: built.recipe,
      });
      store.save();
      ui.drinksOnly = false;
      hidePortionPanel();
      renderUnifiedSearch("");
      toast("Saved " + name + " to favorites");
      return;
    }
    if (act === "log-drink") {
      const drink = (ui.drinkHits || [])[Number(btn.getAttribute("data-index"))];
      if (!drink) return;
      const built = drink.builder ? composeOldFashioned(drink.defaults || {}, drink) : null;
      const pour = built || (drink.pours && drink.defaultOz ? drink.pours[String(drink.defaultOz)] : drink);
      store.addFood(ui.date, {
        name: drink.name,
        calories: pour.calories,
        protein: pour.protein || 0,
        carb: pour.carb,
        fat: pour.fat,
        meal: ui.meal || mealForNow(),
        drink: true,
        ingredients: (built && built.recipe) || drink.recipe || "",
        qty: { amount: 1, unit: "each", quantityLabel: drink.serving, grams: drink.grams || 0 },
      });
      toast("Added " + drink.name);
      render();
      return;
    }
    if (act === "meal-slot") {
      ui.meal = btn.getAttribute("data-meal") || mealForNow();
      document.querySelectorAll("[data-act='meal-slot']").forEach((item) => {
        item.setAttribute("aria-pressed", item.getAttribute("data-meal") === ui.meal ? "true" : "false");
      });
      return;
    }
    if (act === "qty-step") {
      const input = document.getElementById("food-servings");
      if (!input || input.disabled) return;
      const dir = Number(btn.getAttribute("data-dir"));
      const next = Math.max(0.25, Math.round(((Number(input.value) || 1) + (dir === -1 ? -1 : 1)) * 4) / 4);
      input.value = String(next);
      refreshQty();
      return;
    }
    if (act === "log-default") {
      store.addFood(ui.date, {
        name: btn.getAttribute("data-name"),
        calories: btn.getAttribute("data-cal"),
        protein: btn.getAttribute("data-pro"),
        meal: ui.meal || mealForNow(),
        qty: {
          amount: 1,
          unit: "each",
          unitLabel: btn.getAttribute("data-serving") || "",
          quantityLabel: btn.getAttribute("data-serving") || "1 serving",
          grams: Number(btn.getAttribute("data-grams")) || 0,
        },
      });
      toast("Added " + (btn.getAttribute("data-name") || "food"));
      render();
      return;
    }
    if (act === "edit-label") {
      openLabelEditor(btn.getAttribute("data-code"), "settings");
      return;
    }
    if (act === "delete-label") {
      const code = btn.getAttribute("data-code");
      if (confirm("Delete this saved label food?")) {
        store.deleteLabelFood(code);
        render();
      }
      return;
    }
    if (act === "restore-snapshot") {
      const date = btn.getAttribute("data-date");
      if (!confirm("Replace the log on this device with the snapshot from " + date + "?")) return;
      restoreSnapshot(date).then((ok) => {
        if (!ok) {
          toast("That snapshot is missing");
          return;
        }
        ui.date = dateKey();
        ui.workoutId = null;
        closeSheet();
        render();
        toast("Snapshot restored");
      });
      return;
    }
    if (act === "save-estimate") {
      const cal = document.getElementById("est-cal");
      const pro = document.getElementById("est-pro");
      store.setGoals(
        cal ? cal.value : store.data.settings.calorieGoal,
        pro ? pro.value : store.data.settings.proteinGoal,
        store.data.settings.weightGoal
      );
      render();
      toast("Targets saved");
      return;
    }
    if (act === "share-backup") {
      exportBackup();
      return;
    }
    if (act === "export-csv") {
      exportCsv();
      return;
    }
    if (act === "open-plans") {
      ui.workoutId = null;
      ui.planSession = null;
      ui.workoutsMode = "plans";
      render();
      Promise.all([plansCache ? Promise.resolve() : ensurePlans(), demosCache ? Promise.resolve() : ensureDemos()])
        .then(() => {
          if (ui.workoutsMode === "plans") render();
        })
        .catch(() => toast("Could not load plans"));
      return;
    }
    if (act === "close-plans") {
      ui.workoutsMode = "list";
      ui.planSession = null;
      render();
      return;
    }
    if (act === "plans-back") {
      ui.planSession = null;
      render();
      return;
    }
    if (act === "open-session") {
      ui.planSession = btn.getAttribute("data-session");
      render();
      return;
    }
    if (act === "plan-level") {
      store.setPlanLevel(btn.getAttribute("data-level"));
      render();
      return;
    }
    if (act === "level-up") {
      const streak = easyStreak();
      store.setPlanLevel(planLevel().id + 1);
      store.setLevelSnooze(streak);
      render();
      return;
    }
    if (act === "level-stay") {
      store.setLevelSnooze(easyStreak());
      render();
      return;
    }
    if (act === "level-down") {
      store.setPlanLevel(planLevel().id - 1);
      render();
      return;
    }
    if (act === "start-plan") {
      const session = sessionById(btn.getAttribute("data-session"));
      if (!session) {
        toast("That plan is still loading");
        return;
      }
      const level = planLevel();
      const workout = store.createPlannedWorkout(dateKey(), buildPlanWorkout(session, level));
      ui.workoutId = workout.id;
      ui.workoutsMode = "list";
      ui.planSession = null;
      ui.tab = "workouts";
      rememberActiveWorkout(workout.id);
      render();
      toast("Workout ready to log");
      return;
    }
    if (act === "rpe") {
      store.setRpe(ui.workoutId, btn.getAttribute("data-rpe"));
      render();
      return;
    }
    if (act === "start-workout") {
      openStartWorkoutSheet();
      return;
    }
    if (act === "open-workout" || act === "open-day-workout") {
      ui.workoutId = btn.getAttribute("data-id");
      ui.tab = "workouts";
      const opened = store.getWorkout(ui.workoutId);
      if (opened && opened.completed === false) rememberActiveWorkout(opened.id);
      render();
      return;
    }
    if (act === "resume-workout") {
      const workout = btn.getAttribute("data-id") ? store.getWorkout(btn.getAttribute("data-id")) : activeWorkout();
      if (!workout) return;
      ui.workoutId = workout.id;
      ui.tab = "workouts";
      if (workout.completed === false) rememberActiveWorkout(workout.id);
      render();
      return;
    }
    if (act === "close-workout") {
      ui.workoutId = null;
      render();
      return;
    }
    if (act === "finish-workout") {
      flushWorkoutInputs();
      const workout = store.getWorkout(ui.workoutId);
      if (!workout) return;
      store.updateWorkout(workout.id, { completed: true, completedAt: new Date().toISOString() });
      if (localStorage.getItem("fittrack-active-workout") === workout.id) rememberActiveWorkout("");
      const sets = (workout.exercises || []).reduce((n, ex) => n + (ex.sets || []).length, 0);
      ui.workoutId = null;
      ui.tab = "today";
      ui.date = workout.date <= dateKey() ? workout.date : dateKey();
      render();
      toast("Finished " + ((workout.notes || "workout").split("\n")[0] || "workout") + " · " + sets + " sets");
      return;
    }
    if (act === "toggle-demo") {
      const wrap = btn.nextElementSibling;
      if (wrap) wrap.hidden = !wrap.hidden;
      btn.textContent = wrap && !wrap.hidden ? "Hide demo" : "Show demo";
      return;
    }
    if (act === "toggle-set-done") {
      const exId = btn.getAttribute("data-ex-id");
      const setId = btn.getAttribute("data-set-id");
      const workout = store.getWorkout(ui.workoutId);
      const exercise = workout && workout.exercises.find((item) => item.id === exId);
      const set = exercise && exercise.sets.find((item) => item.id === setId);
      if (!set) return;
      store.updateSet(ui.workoutId, exId, setId, { done: !set.done });
      btn.setAttribute("aria-pressed", set.done ? "false" : "true");
      const fresh = store.getWorkout(ui.workoutId);
      const freshSet = fresh.exercises.find((item) => item.id === exId).sets.find((item) => item.id === setId);
      btn.setAttribute("aria-pressed", freshSet.done ? "true" : "false");
      btn.textContent = freshSet.done ? "✓" : "○";
      return;
    }
    if (act === "prev-exercise" || act === "next-exercise") {
      const cards = [...document.querySelectorAll(".ex-card")];
      if (!cards.length) return;
      const current = ui.exerciseIndex || 0;
      ui.exerciseIndex = act === "next-exercise" ? Math.min(cards.length - 1, current + 1) : Math.max(0, current - 1);
      cards[ui.exerciseIndex].scrollIntoView({ block: "start" });
      const progress = document.querySelector("[data-testid='exercise-progress']");
      if (progress) progress.textContent = "Exercise " + (ui.exerciseIndex + 1) + " of " + cards.length;
      return;
    }
    if (act === "delete-workout") {
      if (confirm("Delete this workout?")) {
        if (localStorage.getItem("fittrack-active-workout") === ui.workoutId) rememberActiveWorkout("");
        store.deleteWorkout(ui.workoutId);
        ui.workoutId = null;
        render();
        toast("Workout deleted");
      }
      return;
    }
    if (act === "add-exercise") {
      openExerciseSheet();
      return;
    }
    if (act === "delete-exercise") {
      store.deleteExercise(ui.workoutId, btn.getAttribute("data-ex-id"));
      render();
      return;
    }
    if (act === "add-set") {
      const exId = btn.getAttribute("data-ex-id");
      const w = store.getWorkout(ui.workoutId);
      const ex = w && w.exercises.find((e) => e.id === exId);
      const lastSet = ex && ex.sets.length ? ex.sets[ex.sets.length - 1] : { reps: 0, weight: 0 };
      store.addSet(ui.workoutId, exId, lastSet);
      render();
      const fresh = store.getWorkout(ui.workoutId);
      const exercise = fresh && fresh.exercises.find((item) => item.id === exId);
      if (exercise) startTimer(restTimerKey(exercise));
      return;
    }
    if (act === "delete-set") {
      store.deleteSet(ui.workoutId, btn.getAttribute("data-ex-id"), btn.getAttribute("data-set-id"));
      render();
      return;
    }
    if (act === "use-last") {
      store.applyLastSets(ui.workoutId, btn.getAttribute("data-ex-id"));
      render();
      toast("Copied last sets");
      return;
    }
    if (act === "range") {
      ui.historyRange = Number(btn.getAttribute("data-range")) === 30 ? 30 : 7;
      render();
      return;
    }
    if (act === "export") {
      exportBackup();
      return;
    }
    if (act === "import") {
      els.importFile.value = "";
      els.importFile.click();
      return;
    }
  }

  function flushWorkoutInputs() {
    if (!ui.workoutId) return;
    document.querySelectorAll('input[data-act="set-reps"], input[data-act="set-weight"]').forEach((input) => {
      const patch = input.getAttribute("data-act") === "set-reps" ? { reps: input.value } : { weight: input.value };
      store.updateSet(ui.workoutId, input.getAttribute("data-ex-id"), input.getAttribute("data-set-id"), patch);
    });
    const notes = document.getElementById("wo-notes");
    if (notes) store.updateWorkout(ui.workoutId, { notes: notes.value });
  }
  function syncAppHeight() {
    const viewport = window.visualViewport;
    const height = viewport ? viewport.height : window.innerHeight;
    document.documentElement.style.setProperty("--app-height", Math.round(height) + "px");
  }
  function workoutField(el) {
    return el && el.matches && el.matches("input, textarea, select") && ui.tab === "workouts" && ui.workoutId;
  }
  function onWorkoutFocus(event) {
    if (!workoutField(event.target)) return;
    document.body.classList.add("keyboard-open");
    syncAppHeight();
  }
  function onWorkoutBlur() {
    setTimeout(() => {
      if (workoutField(document.activeElement)) return;
      document.body.classList.remove("keyboard-open");
      syncAppHeight();
      window.scrollTo(0, 0);
    }, 40);
  }
  function onChange(event) {
    const el = event.target;
    if (el.id === "barcode-photo") {
      const file = el.files && el.files[0];
      el.value = "";
      if (file) decodeBarcodePhoto(file);
      return;
    }
    const act = el.getAttribute && el.getAttribute("data-act");
    if (!act) return;
    if (act === "jump-day") {
      const next = el.value;
      if (next && next <= dateKey()) {
        ui.date = next;
        render();
      }
      return;
    }
    if (act === "food-place" || act === "food-store") {
      const search = document.getElementById("food-search");
      if (search) scheduleFoodSearch(search.value);
      return;
    }
    if (act === "food-unit" || act === "food-organic") {
      refreshQty();
      return;
    }
    if (act === "drink-sweet") {
      if (!ui.drinkSpec) return;
      ui.drinkSpec.sweetener = el.value;
      paintBuiltDrink();
      return;
    }
    if (act === "goal-cal" || act === "goal-pro" || act === "goal-weight") {
      saveGoalsFromInputs();
      return;
    }
    if (act === "jump-day") {
      const next = el.value;
      if (next && next <= dateKey()) {
        ui.date = next;
        render();
      }
      return;
    }
    if (act === "usda-key") {
      store.data.settings.usdaKey = String(el.value || "").trim().slice(0, 80);
      store.save();
      return;
    }
    if (act === "wo-date") {
      const val = el.value;
      if (val) store.updateWorkout(ui.workoutId, { date: val });
      return;
    }
    if (act === "wo-notes") {
      store.updateWorkout(ui.workoutId, { notes: el.value });
      return;
    }
    if (act === "wo-weights") {
      store.updateWorkout(ui.workoutId, { weightsUsed: el.value });
      return;
    }
    if (act === "wo-off") {
      store.updateWorkout(ui.workoutId, { feltOff: el.value });
      return;
    }
    if (act === "plan-done") {
      store.setPlanCheck(el.getAttribute("data-date") || ui.date, el.checked);
      return;
    }
    if (act === "goal-carb" || act === "goal-fiber" || act === "goal-fat") {
      store.setMacroGoals(
        (document.getElementById("goal-carb") || {}).value,
        (document.getElementById("goal-fiber") || {}).value,
        (document.getElementById("goal-fat") || {}).value
      );
      return;
    }
    if (act === "set-reps") {
      store.updateSet(ui.workoutId, el.getAttribute("data-ex-id"), el.getAttribute("data-set-id"), {
        reps: el.value,
      });
      return;
    }
    if (act === "set-weight") {
      store.updateSet(ui.workoutId, el.getAttribute("data-ex-id"), el.getAttribute("data-set-id"), {
        weight: el.value,
      });
    }
  }

  function onSubmit(event) {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    if (form.id === "estimate-form") {
      event.preventDefault();
      const cal = document.getElementById("est-cal");
      const pro = document.getElementById("est-pro");
      store.setGoals(cal ? cal.value : store.data.settings.calorieGoal, pro ? pro.value : store.data.settings.proteinGoal, store.data.settings.weightGoal);
      render();
      toast("Targets saved");
      return;
    }
    if (form.id === "label-form") {
      event.preventDefault();
      const data = new FormData(form);
      const code = String(data.get("code") || "");
      const saved = store.saveLabelFood(code, {
        name: data.get("name"),
        serving: data.get("serving"),
        calories: data.get("calories"),
        protein: data.get("protein"),
        carb: data.get("carb"),
        fat: data.get("fat"),
        fiber: data.get("fiber"),
        ingredients: data.get("ingredients"),
      });
      if (!saved) {
        toast("Enter a name for the label");
        return;
      }
      const scan = form.getAttribute("data-mode") === "scan";
      closeSheet();
      if (scan) {
        openFoodSheet(null);
        const input = document.getElementById("food-barcode");
        if (input) input.value = canonicalUpc(code);
        lookupBarcode(code);
        toast("Label saved");
        return;
      }
      render();
      toast("Label saved");
      return;
    }
    if (form.id === "food-form") {
      event.preventDefault();
      const fav = form.querySelector("#food-fav");
      if (ui.sheet && ui.sheet.id) {
        if (!String(form.name.value || "").trim()) {
          toast("Enter a food name");
          return;
        }
        store.updateFood(ui.date, ui.sheet.id, {
          name: form.name.value,
          calories: (document.getElementById("food-cal") || form.calories).value,
          protein: (document.getElementById("food-pro") || form.protein).value,
          organic: formOrganic(),
          ingredients: formIngredients(),
          manualNutrients: readManualNutrients() || {},
        });
        toast("Food updated");
      } else if (ui.mealItems && ui.mealItems.length) {
        const pending = currentLine();
        const items = ui.mealItems.slice();
        if (pending && pending.name) items.push(pending);
        const mealName = ((document.getElementById("meal-name") || {}).value || items[0].name || "Meal").trim();
        const yieldN = Math.max(1, Math.round(numOrZero((document.getElementById("meal-servings") || {}).value) || 1));
        const logN = Math.max(0.25, numOrZero((document.getElementById("meal-log-servings") || {}).value) || 1);
        const fullCal = items.reduce((sum, item) => sum + item.calories, 0);
        const fullPro = items.reduce((sum, item) => sum + item.protein, 0);
        const factor = logN / yieldN;
        const loggedItems = items.map((item) =>
          Object.assign({}, item, {
            calories: Math.round(item.calories * factor),
            protein: round1(item.protein * factor),
          })
        );
        items.forEach((item) => {
          if (item.unit && item.unit !== "manual") store.rememberFoodUse(item.name, { amount: item.amount, unit: item.unit });
        });
        store.addFood(ui.date, {
          name: mealName,
          calories: Math.round(fullCal * factor),
          protein: round1(fullPro * factor),
          items: loggedItems,
          favorite: fav && fav.checked,
          organic: formOrganic(),
          ingredients: formIngredients(),
          recipeServings: yieldN,
          loggedServings: logN,
          meal: ui.meal || mealForNow(),
        });
        toast("Meal added");
      } else {
        if (!String(form.name.value || "").trim()) {
          toast("Enter a food name");
          return;
        }
        const line = currentQty();
        if (line) store.rememberFoodUse(line.name, { amount: line.amount, unit: line.unit });
        const manual = line && line.manualNutrients ? line.manualNutrients : line ? null : readManualNutrients();
        store.addFood(ui.date, {
          name: form.name.value,
          calories: (document.getElementById("food-cal") || form.calories).value,
          protein: (document.getElementById("food-pro") || form.protein).value,
          favorite: fav && fav.checked,
          qty: line,
          organic: line ? line.organic : formOrganic(),
          ingredients: line ? line.ingredients : formIngredients(),
          nova: line && line.nova,
          manualNutrients: manual,
          meal: ui.meal || mealForNow(),
          drink: !!(ui.foodBase && ui.foodBase.drink),
        });
        toast("Food added");
      }
      closeSheet();
      render();
      return;
    }
    if (form.id === "ex-form") {
      event.preventDefault();
      const name = form.name.value;
      const ex = store.addExercise(ui.workoutId, name);
      closeSheet();
      if (ex) {
        store.addSet(ui.workoutId, ex.id, { reps: 0, weight: 0 });
        render();
      }
      return;
    }
    if (form.id === "start-wo-form") {
      event.preventDefault();
      const date = document.getElementById("start-wo-date").value || dateKey();
      const w = store.createWorkout(date);
      ui.workoutId = w.id;
      rememberActiveWorkout(w.id);
      closeSheet();
      render();
      return;
    }
    if (form.id === "weight-form") {
      event.preventDefault();
      const date = document.getElementById("weight-date").value;
      const lb = document.getElementById("weight-lb").value;
      const note = document.getElementById("weight-note").value;
      if (date > dateKey()) {
        toast("Pick today or an earlier date");
        return;
      }
      store.logWeight(date, lb, note);
      closeSheet();
      if (ui.tab === "today") ui.date = date;
      render();
      toast("Weight saved");
    }
  }

  function onInput(event) {
    const el = event.target;
    if (!el || !el.id) return;
    if (el.id === "food-name" && ui.drinkSpec) ui.drinkNameEdited = true;
    if (el.id === "food-search") {
      scheduleFoodSearch(el.value);
      return;
    }
    if (el.id === "food-servings") {
      refreshQty();
      return;
    }
    if (el.id === "food-ingredients") {
      paintPickGrade();
      return;
    }
    if (el.id === "weight-date") {
      const entry = store.data.weights[el.value];
      const lb = document.getElementById("weight-lb");
      const note = document.getElementById("weight-note");
      if (!lb || !note) return;
      if (entry) {
        lb.value = fmtLb(entry.lb);
        note.value = entry.note || "";
      } else {
        lb.value = "";
        note.value = "";
      }
    }
  }

  function syncThemeColor() {
    const dark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const light = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return;
    if (light && !dark) meta.setAttribute("content", "#eef1f6");
    else meta.setAttribute("content", "#0b0e13");
  }

  function init() {
    store.load();
    ui.date = dateKey();
    syncThemeColor();
    if (window.matchMedia) {
      window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", syncThemeColor);
    }
    document.addEventListener("click", onClick);
    document.addEventListener("focusin", onWorkoutFocus);
    document.addEventListener("focusout", onWorkoutBlur);
    syncAppHeight();
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", syncAppHeight);
      window.visualViewport.addEventListener("scroll", syncAppHeight);
    }
    window.addEventListener("resize", syncAppHeight);
    let framePointer = null;
    document.addEventListener("pointerdown", (event) => {
      const stage = event.target.closest(".demo-stage");
      if (!stage) return;
      framePointer = { x: event.clientX, y: event.clientY, stage };
    });
    let rowSwipe = null;
    document.addEventListener("pointerdown", (event) => {
      const row = event.target.closest && event.target.closest(".food-row");
      if (!row || event.target.closest(".food-actions")) return;
      rowSwipe = { x: event.clientX, y: event.clientY, row };
    });
    document.addEventListener("pointerup", (event) => {
      if (!rowSwipe) return;
      const start = rowSwipe;
      rowSwipe = null;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (dx < -72 && Math.abs(dx) > Math.abs(dy)) {
        const del = start.row.querySelector('[data-act="delete-food"]');
        if (del) del.click();
      }
    });
    document.addEventListener("pointerup", (event) => {
      if (!framePointer) return;
      const start = framePointer;
      framePointer = null;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
      const fig = start.stage.closest(".demo");
      const current = Number(fig && fig.getAttribute("data-step")) || 0;
      paintDemoFrame(fig, current + (dx < 0 ? 1 : -1));
      const stop = (ev) => {
        ev.stopPropagation();
        start.stage.removeEventListener("click", stop, true);
      };
      start.stage.addEventListener("click", stop, true);
    });
    document.addEventListener("change", onChange);
    document.addEventListener("input", onInput);
    document.addEventListener("submit", onSubmit);
    els.overlay.addEventListener("click", closeSheet);
    els.importFile.addEventListener("change", () => {
      const file = els.importFile.files && els.importFile.files[0];
      if (file) importBackupFile(file);
    });
    render();
    setInterval(tickTimers, 250);
    document.addEventListener("visibilitychange", () => {
      tickTimers();
      if (document.visibilityState === "visible" && anyTimerRunning()) acquireWake();
    });
    ensureFoods()
      .then(() => {
        const sheet = document.getElementById("sheet");
        if (sheet && !sheet.hidden) return;
        if (ui.tab === "today" || ui.tab === "history") render();
      })
      .catch(() => {});
    ensurePlans().catch(() => {});
    ensureReturn()
      .then(() => {
        if (ui.tab === "today" || ui.tab === "history" || ui.tab === "weight" || (ui.tab === "workouts" && ui.workoutsMode === "return")) render();
      })
      .catch(() => {});
    ensureDemos()
      .then(() => {
        if (ui.tab === "workouts" && ui.workoutId) {
          const top = els.main.scrollTop;
          render();
          els.main.scrollTop = top;
        }
      })
      .catch(() => {});
    ensureRestaurants().catch(() => {});
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(() => {});
    }
    if ("serviceWorker" in navigator) {
      // Relative script and scope follow the page, so /Fittrack/ on GitHub Pages
      // registers https://…/Fittrack/sw.js with scope https://…/Fittrack/.
      // updateViaCache: "none" keeps iOS from reusing a cached sw.js. Reload once
      // when a new worker takes over a page that already had one.
      let hadController = !!navigator.serviceWorker.controller;
      let reloading = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (!hadController) {
          hadController = true;
          return;
        }
        if (reloading) return;
        reloading = true;
        window.location.reload();
      });
      navigator.serviceWorker
        .register("./sw.js", { scope: "./", updateViaCache: "none" })
        .then((registration) => {
          const refresh = () => registration.update().catch(() => {});
          refresh();
          document.addEventListener("visibilitychange", () => {
            if (document.visibilityState === "visible") refresh();
          });
        })
        .catch((err) => {
          console.warn("FitTrack: service worker did not register", err);
        });
    }
  }

  window.FitTrackBarcode = { variants: barcodeVariants, expandUpcE: expandUpcE, checkDigit: upcCheckDigit };
  window.FitTrackTrend = { emaSeries: emaSeries, weeklyTrend: weeklyTrend, targetEstimate: targetEstimate };
  init();
})();
