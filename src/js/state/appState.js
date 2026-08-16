export class AppState {
  constructor() {
    this.currentPage = "home";
    this.currentMealId = null;
    this.listeners = [];
  }

  subscribe(callback) {
    this.listeners.push(callback);
  }

  notify() {
    this.listeners.forEach((callback) => callback(this));
  }

  setPage(page, mealId = null) {
    this.currentPage = page;
    this.currentMealId = mealId;
    this.notify();
  }
}

const STORAGE_KEY = "nutriplan_foodlog";

export class FoodLogManager {
  constructor(storageKey = STORAGE_KEY) {
    this.storageKey = storageKey;
  }

  _todayKey() {
    return new Date().toISOString().split("T")[0];
  }

  _readAll() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      return raw ? JSON.parse(raw) : {};
    } catch (error) {
      console.error("Food log data was corrupted, resetting it:", error);
      return {};
    }
  }

  _writeAll(data) {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(data));
    } catch (error) {
      console.error("Could not save the food log:", error);
    }
  }

  addItem(item, date = this._todayKey()) {
    const data = this._readAll();
    if (!data[date]) data[date] = [];

    data[date].push({
      id: Date.now().toString(),
      loggedAt: new Date().toISOString(),
      ...item,
    });

    this._writeAll(data);
  }

  removeItem(itemId, date = this._todayKey()) {
    const data = this._readAll();
    if (!data[date]) return;

    data[date] = data[date].filter((entry) => entry.id !== itemId);
    this._writeAll(data);
  }

  getItems(date = this._todayKey()) {
    const data = this._readAll();
    return data[date] || [];
  }

  clearItems(date = this._todayKey()) {
    const data = this._readAll();
    delete data[date];
    this._writeAll(data);
  }

  calculateNutrition(date = this._todayKey()) {
    const items = this.getItems(date);
    return items.reduce(
      (totals, item) => ({
        calories: totals.calories + (Number(item.calories) || 0),
        protein: totals.protein + (Number(item.protein) || 0),
        carbs: totals.carbs + (Number(item.carbs) || 0),
        fat: totals.fat + (Number(item.fat) || 0),
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0 },
    );
  }
}
