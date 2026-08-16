import { MealService, ProductService, NutritionService } from "./api/mealdb.js";
import { AppState, FoodLogManager } from "./state/appState.js";
import * as UI from "./ui/components.js";

const DAILY_TARGETS = { calories: 2000, protein: 50, carbs: 250, fat: 65 };

class Router {
  constructor() {
    this.routes = [];
    window.addEventListener("hashchange", () => this._handleChange());
  }

  register(pattern, callback) {
    const regexPattern = "^" + pattern.replace(/:[^/]+/g, "([^/]+)") + "$";
    this.routes.push({ regex: new RegExp(regexPattern), callback });
  }

  navigate(hash) {
    window.location.hash = hash;
  }

  start() {
    this._handleChange();
  }

  _handleChange() {
    const hash = window.location.hash || "#home";
    for (const route of this.routes) {
      const match = hash.match(route.regex);
      if (match) {
        route.callback(...match.slice(1));
        return;
      }
    }
    this.navigate("#home");
  }
}

class App {
  constructor() {
    this.mealService = new MealService();
    this.productService = new ProductService();
    this.nutritionService = new NutritionService();
    this.foodLogManager = new FoodLogManager();
    this.state = new AppState();
    this.router = new Router();

    this.currentMeal = null;
    this.currentNutrition = null;
    this.lastProducts = [];
    this.lastMeals = [];
    this.mealsViewMode = "grid";
    this.currentProductDetail = null;
    this._homeLoaded = false;
    this._productsInitialized = false;

    this._recipesRequestId = 0;
    this._productsRequestId = 0;
  }

  async init() {
    this._cacheElements();
    this._wireEvents();

    this.router.register("#home", () => this.showHomePage());
    this.router.register("#meals/:id", (id) => this.showMealDetailsPage(id));
    this.router.register("#foodlog", () => this.showFoodLogPage());
    this.router.register("#products", () => this.showProductsPage());
    this.router.start();

    this.el.loadingOverlay.style.opacity = "0";
    setTimeout(() => (this.el.loadingOverlay.style.display = "none"), 500);
  }

  _cacheElements() {
    this.el = {
      loadingOverlay: document.getElementById("app-loading-overlay"),
      navLinks: document.querySelectorAll(".nav-link"),
      headerTitle: document.querySelector("#header h1"),
      headerSubtitle: document.querySelector("#header p"),

      sidebar: document.getElementById("sidebar"),
      sidebarOverlay: document.getElementById("sidebar-overlay"),
      headerMenuBtn: document.getElementById("header-menu-btn"),
      sidebarCloseBtn: document.getElementById("sidebar-close-btn"),

      searchInput: document.getElementById("search-input"),
      areaPillsContainer: document.getElementById("area-pills"),
      categoriesGrid: document.getElementById("categories-grid"),
      recipesGrid: document.getElementById("recipes-grid"),
      recipesCount: document.getElementById("recipes-count"),
      gridViewBtn: document.getElementById("grid-view-btn"),
      listViewBtn: document.getElementById("list-view-btn"),

      searchFiltersSection: document.getElementById("search-filters-section"),
      categoriesSection: document.getElementById("meal-categories-section"),
      allRecipesSection: document.getElementById("all-recipes-section"),
      mealDetailsSection: document.getElementById("meal-details"),
      productsSection: document.getElementById("products-section"),
      foodlogSection: document.getElementById("foodlog-section"),

      backToMealsBtn: document.getElementById("back-to-meals-btn"),
      logMealBtn: document.getElementById("log-meal-btn"),
      mealHeroImage: document.getElementById("meal-hero-image"),
      mealHeroTitle: document.getElementById("meal-hero-title"),
      mealHeroBadges: document.getElementById("meal-hero-badges"),
      ingredientsCount: document.getElementById("ingredients-count"),
      ingredientsList: document.getElementById("ingredients-list"),
      instructionsList: document.getElementById("instructions-list"),
      videoContainer: document.getElementById("video-container"),
      videoIframe: document.getElementById("meal-video-iframe"),
      nutritionFactsContainer: document.getElementById(
        "nutrition-facts-container",
      ),

      productSearchInput: document.getElementById("product-search-input"),
      searchProductBtn: document.getElementById("search-product-btn"),
      barcodeInput: document.getElementById("barcode-input"),
      lookupBarcodeBtn: document.getElementById("lookup-barcode-btn"),
      productsGrid: document.getElementById("products-grid"),
      productsCount: document.getElementById("products-count"),
      nutriScoreFilters: document.querySelectorAll(".nutri-score-filter"),
      productCategoriesContainer: document.getElementById("product-categories"),

      productDetailModal: document.getElementById("product-detail-modal"),
      productDetailImage: document.getElementById("product-detail-image"),
      productDetailBrand: document.getElementById("product-detail-brand"),
      productDetailName: document.getElementById("product-detail-name"),
      productDetailQuantity: document.getElementById("product-detail-quantity"),
      productDetailNutriScore: document.getElementById(
        "product-detail-nutriscore",
      ),
      productDetailNova: document.getElementById("product-detail-nova"),
      productDetailBody: document.getElementById("product-detail-body"),
      productDetailCloseBtn: document.getElementById(
        "product-detail-close-btn",
      ),
      productDetailCloseFooterBtn: document.getElementById(
        "product-detail-close-footer-btn",
      ),
      productDetailLogBtn: document.getElementById("product-detail-log-btn"),

      foodlogDate: document.getElementById("foodlog-date"),
      loggedItemsList: document.getElementById("logged-items-list"),
      loggedItemsCount: document.getElementById("logged-items-count"),
      clearFoodlogBtn: document.getElementById("clear-foodlog"),
      quickLogButtons: document.querySelectorAll(".quick-log-btn"),

      weeklyDaysGrid: document.getElementById("weekly-days-grid"),
      weeklyAverageValue: document.getElementById("weekly-average-value"),
      weeklyItemsValue: document.getElementById("weekly-items-value"),
      weeklyGoalValue: document.getElementById("weekly-goal-value"),

      caloriesText: document.getElementById("calories-text"),
      caloriesBar: document.getElementById("calories-bar"),
      proteinText: document.getElementById("protein-text"),
      proteinBar: document.getElementById("protein-bar"),
      carbsText: document.getElementById("carbs-text"),
      carbsBar: document.getElementById("carbs-bar"),
      fatText: document.getElementById("fat-text"),
      fatBar: document.getElementById("fat-bar"),

      customEntryModal: document.getElementById("custom-entry-modal"),
      customEntryForm: document.getElementById("custom-entry-form"),
      customEntryCloseBtn: document.getElementById("custom-entry-close-btn"),
      customEntryCancelBtn: document.getElementById("custom-entry-cancel-btn"),
      customDateInput: document.getElementById("custom-date"),
    };
  }

  _wireEvents() {
    // ---- Nav (index-based, matches DOM order: Meals / Products / Food Log) ----
    const NAV_ROUTES = ["#home", "#products", "#foodlog"];
    this.el.navLinks.forEach((link, index) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        this.router.navigate(NAV_ROUTES[index]);
      });
    });

    const QUICK_ACTIONS = [
      () => this.router.navigate("#home"),
      () => this.router.navigate("#products"),
      () => this.openCustomEntryModal(),
    ];
    this.el.quickLogButtons.forEach((btn, index) => {
      btn.addEventListener("click", QUICK_ACTIONS[index]);
    });

    const openSidebar = () => {
      this.el.sidebar.classList.add("open");
      this.el.sidebarOverlay.classList.add("active");
    };
    const closeSidebar = () => {
      this.el.sidebar.classList.remove("open");
      this.el.sidebarOverlay.classList.remove("active");
    };
    this.el.headerMenuBtn.addEventListener("click", openSidebar);
    this.el.sidebarCloseBtn.addEventListener("click", closeSidebar);
    this.el.sidebarOverlay.addEventListener("click", closeSidebar);
    this.el.navLinks.forEach((link) =>
      link.addEventListener("click", closeSidebar),
    );

    let searchTimeout;
    this.el.searchInput.addEventListener("input", () => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => this.handleMealSearch(), 400);
    });

    this.el.categoriesGrid.addEventListener("click", (e) => {
      const card = e.target.closest(".category-card");
      if (card) this.handleCategoryFilter(card.dataset.category);
    });

    this.el.areaPillsContainer.addEventListener("click", (e) => {
      const pill = e.target.closest(".area-pill");
      if (!pill) return;

      this.el.areaPillsContainer.querySelectorAll(".area-pill").forEach((p) => {
        p.classList.remove("bg-emerald-600", "text-white");
        p.classList.add("bg-gray-100", "text-gray-700");
      });
      pill.classList.remove("bg-gray-100", "text-gray-700");
      pill.classList.add("bg-emerald-600", "text-white");

      this.handleAreaFilter(pill.dataset.area);
    });

    this.el.gridViewBtn.addEventListener("click", () =>
      this.setMealsViewMode("grid"),
    );
    this.el.listViewBtn.addEventListener("click", () =>
      this.setMealsViewMode("list"),
    );

    this.el.recipesGrid.addEventListener("click", (e) => {
      const card = e.target.closest(".recipe-card");
      if (card) this.router.navigate(`#meals/${card.dataset.mealId}`);
    });

    this.el.backToMealsBtn.addEventListener("click", () =>
      this.router.navigate("#home"),
    );

    this.el.logMealBtn.addEventListener("click", () => this.handleLogMeal());

    this.el.searchProductBtn.addEventListener("click", () =>
      this.handleProductSearch(),
    );
    this.el.productSearchInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") this.handleProductSearch();
    });
    this.el.lookupBarcodeBtn.addEventListener("click", () =>
      this.handleBarcodeLookup(),
    );

    this.el.productCategoriesContainer.addEventListener("click", (e) => {
      const btn = e.target.closest(".product-category-btn");
      if (!btn) return;
      const slug = btn.textContent.trim().toLowerCase();
      this.handleProductCategory(slug);
    });

    this.el.nutriScoreFilters.forEach((btn) => {
      btn.addEventListener("click", () => {
        this.el.nutriScoreFilters.forEach((b) =>
          b.classList.remove("bg-emerald-600", "text-white"),
        );
        btn.classList.add("bg-emerald-600", "text-white");

        const grade = btn.dataset.grade;
        const filtered = grade
          ? this.lastProducts.filter(
              (p) =>
                (p.nutriScore || p.nutriscore_grade || "").toLowerCase() ===
                grade,
            )
          : this.lastProducts;
        this._renderProducts(filtered);
      });
    });

    this.el.productsGrid.addEventListener("click", (e) => {
      const addBtn = e.target.closest(".add-product-btn");
      if (addBtn) {
        const product = this.lastProducts[Number(addBtn.dataset.index)];
        if (!product) return;
        this._quickAddProduct(product);
        return;
      }

      const card = e.target.closest(".product-card");
      if (card) {
        const product = this.lastProducts[Number(card.dataset.index)];
        if (product) this.openProductDetail(product);
      }
    });

    this.el.productDetailCloseBtn.addEventListener("click", () =>
      this.closeProductDetail(),
    );
    this.el.productDetailCloseFooterBtn.addEventListener("click", () =>
      this.closeProductDetail(),
    );
    this.el.productDetailModal.addEventListener("click", (e) => {
      if (e.target === this.el.productDetailModal) this.closeProductDetail();
    });
    this.el.productDetailLogBtn.addEventListener("click", () => {
      if (!this.currentProductDetail) return;
      this._quickAddProduct(this.currentProductDetail);
      this.closeProductDetail();
    });

    this.el.loggedItemsList.addEventListener("click", (e) => {
      const btn = e.target.closest(".remove-item-btn");
      if (!btn) return;
      this.foodLogManager.removeItem(btn.dataset.itemId);
      this.renderFoodLogPage();
    });

    this.el.clearFoodlogBtn.addEventListener("click", () => {
      Swal.fire({
        icon: "warning",
        title: "Clear all logged items?",
        showCancelButton: true,
        confirmButtonText: "Yes, clear it",
      }).then((result) => {
        if (result.isConfirmed) {
          this.foodLogManager.clearItems();
          this.renderFoodLogPage();
        }
      });
    });

    this.el.customEntryCloseBtn.addEventListener("click", () =>
      this.closeCustomEntryModal(),
    );
    this.el.customEntryCancelBtn.addEventListener("click", () =>
      this.closeCustomEntryModal(),
    );
    this.el.customEntryForm.addEventListener("submit", (e) =>
      this.handleCustomEntrySubmit(e),
    );
  }

  _showSections(namesToShow) {
    const allSections = [
      "searchFiltersSection",
      "categoriesSection",
      "allRecipesSection",
      "mealDetailsSection",
      "productsSection",
      "foodlogSection",
    ];
    allSections.forEach((name) => {
      this.el[name].style.display = namesToShow.includes(name) ? "" : "none";
    });
  }

  _setActiveNav(activeIndex) {
    this.el.navLinks.forEach((link, index) => {
      if (index === activeIndex) {
        link.classList.add("bg-emerald-50", "text-emerald-700");
        link.classList.remove("text-gray-600", "hover:bg-gray-50");
      } else {
        link.classList.remove("bg-emerald-50", "text-emerald-700");
        link.classList.add("text-gray-600", "hover:bg-gray-50");
      }
    });
  }

  _setHeaderText(title, subtitle) {
    this.el.headerTitle.textContent = title;
    this.el.headerSubtitle.textContent = subtitle;
  }

  showHomePage() {
    this.state.setPage("home");
    this._showSections([
      "searchFiltersSection",
      "categoriesSection",
      "allRecipesSection",
    ]);
    this._setActiveNav(0);
    this._setHeaderText(
      "Meals & Recipes",
      "Discover delicious and nutritious recipes tailored for you",
    );

    if (!this._homeLoaded) {
      this.loadHomeMeals();
      this.loadCategories();
      this.loadAreas();
      this._homeLoaded = true;
    }
  }

  async showMealDetailsPage(id) {
    this.state.setPage("meal-details", id);
    this._showSections(["mealDetailsSection"]);
    this._setActiveNav(0);
    this._setHeaderText("Meal Details", "");

    try {
      const meal = await this.mealService.getMealById(id);
      this.currentMeal = meal;
      this.currentNutrition = null;
      UI.renderMealDetails(this.el, meal);
      this.loadNutrition(meal);
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "Could not load this meal",
        text: error.message,
      });
      this.router.navigate("#home");
    }
  }

  showProductsPage() {
    this.state.setPage("products");
    this._showSections(["productsSection"]);
    this._setActiveNav(1);
    this._setHeaderText(
      "Product Scanner",
      "Search packaged products or scan a barcode",
    );

    if (!this._productsInitialized) {
      UI.renderEmpty(
        this.el.productsGrid,
        "No products to display",
        "Search for a product or browse by category",
      );
      this._productsInitialized = true;
    }
  }

  showFoodLogPage() {
    this.state.setPage("foodlog");
    this._showSections(["foodlogSection"]);
    this._setActiveNav(2);
    this._setHeaderText(
      "Daily Food Log",
      "Track and monitor your daily nutrition intake",
    );
    this.renderFoodLogPage();
  }

  setMealsViewMode(mode) {
    this.mealsViewMode = mode;
    const isGrid = mode === "grid";

    this.el.gridViewBtn.classList.toggle("bg-white", isGrid);
    this.el.gridViewBtn.classList.toggle("shadow-sm", isGrid);
    this.el.gridViewBtn
      .querySelector("i")
      .classList.toggle("text-gray-700", isGrid);
    this.el.gridViewBtn
      .querySelector("i")
      .classList.toggle("text-gray-500", !isGrid);

    this.el.listViewBtn.classList.toggle("bg-white", !isGrid);
    this.el.listViewBtn.classList.toggle("shadow-sm", !isGrid);
    this.el.listViewBtn
      .querySelector("i")
      .classList.toggle("text-gray-700", !isGrid);
    this.el.listViewBtn
      .querySelector("i")
      .classList.toggle("text-gray-500", isGrid);

    this.el.recipesGrid.className = isGrid
      ? "grid grid-cols-4 gap-5"
      : "grid grid-cols-2 gap-4";

    if (this.lastMeals.length) {
      if (isGrid) UI.renderMealsGrid(this.el.recipesGrid, this.lastMeals);
      else UI.renderMealsList(this.el.recipesGrid, this.lastMeals);
    }
  }

  _renderRecipes(meals, emptyTitle, emptyMessage) {
    this.lastMeals = meals;
    if (meals.length === 0) {
      UI.renderEmpty(this.el.recipesGrid, emptyTitle, emptyMessage);
      return;
    }
    if (this.mealsViewMode === "list") {
      UI.renderMealsList(this.el.recipesGrid, meals);
    } else {
      UI.renderMealsGrid(this.el.recipesGrid, meals);
    }
  }

  async loadHomeMeals() {
    const requestId = ++this._recipesRequestId;
    UI.renderLoading(this.el.recipesGrid);
    try {
      const meals = await this.mealService.getHomeMeals(25);
      if (requestId !== this._recipesRequestId) return;
      this._renderRecipes(meals, "No recipes found");
      this.el.recipesCount.textContent = `Showing ${meals.length} recipes`;
    } catch (error) {
      if (requestId !== this._recipesRequestId) return;
      UI.renderError(this.el.recipesGrid, error.message);
    }
  }

  async loadCategories() {
    try {
      const categories = await this.mealService.getCategories();
      UI.renderCategoryChips(this.el.categoriesGrid, categories);
    } catch (error) {
      console.error("Could not load categories:", error.message);
    }
  }

  async loadAreas() {
    try {
      const areas = await this.mealService.getAreas();
      UI.renderAreaPills(this.el.areaPillsContainer, areas);
    } catch (error) {
      console.error("Could not load areas:", error.message);
    }
  }

  async handleMealSearch() {
    const query = this.el.searchInput.value.trim();
    if (!query) {
      this.loadHomeMeals();
      return;
    }
    const requestId = ++this._recipesRequestId;
    UI.renderLoading(this.el.recipesGrid);
    try {
      const meals = await this.mealService.searchMeals(query);
      if (requestId !== this._recipesRequestId) return;
      this._renderRecipes(
        meals,
        "No recipes found",
        "Try a different search term",
      );
      this.el.recipesCount.textContent = `Showing ${meals.length} recipes`;
    } catch (error) {
      if (requestId !== this._recipesRequestId) return;
      UI.renderError(this.el.recipesGrid, error.message);
    }
  }

  async handleCategoryFilter(category) {
    const requestId = ++this._recipesRequestId;
    UI.renderLoading(this.el.recipesGrid);
    try {
      const meals = await this.mealService.filterByCategory(category);
      if (requestId !== this._recipesRequestId) return;
      this._renderRecipes(
        meals,
        "No recipes found",
        `No recipes found in "${category}"`,
      );
      this.el.recipesCount.textContent = `Showing ${meals.length} recipes in ${category}`;
    } catch (error) {
      if (requestId !== this._recipesRequestId) return;
      UI.renderError(this.el.recipesGrid, error.message);
    }
  }

  async handleAreaFilter(area) {
    if (!area) {
      this.loadHomeMeals();
      return;
    }
    const requestId = ++this._recipesRequestId;
    UI.renderLoading(this.el.recipesGrid);
    try {
      const meals = await this.mealService.filterByArea(area);
      if (requestId !== this._recipesRequestId) return;
      this._renderRecipes(
        meals,
        "No recipes found",
        `No recipes found from "${area}"`,
      );
      this.el.recipesCount.textContent = `Showing ${meals.length} recipes from ${area}`;
    } catch (error) {
      if (requestId !== this._recipesRequestId) return;
      UI.renderError(this.el.recipesGrid, error.message);
    }
  }

  async loadNutrition(meal) {
    UI.renderNutritionLoading(this.el.nutritionFactsContainer);

    const ingredients = (meal.ingredients || []).map((i) =>
      `${i.measure || ""} ${i.ingredient}`.trim(),
    );

    try {
      const data = await this.nutritionService.analyzeRecipe(
        meal.name,
        ingredients,
      );
      this.currentNutrition = UI.renderNutritionFacts(
        this.el.nutritionFactsContainer,
        data,
      );
    } catch (error) {
      this.currentNutrition = null;
      const reason =
        error.message === "Missing USDA API key"
          ? "No USDA API key is configured for this app yet."
          : "The nutrition service could not be reached.";
      UI.renderNutritionUnavailable(this.el.nutritionFactsContainer, reason);
    }
  }

  handleLogMeal() {
    if (!this.currentMeal) return;

    const perServing = this.currentNutrition || {
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
    };
    const mealName = this.currentMeal.name || "This meal";
    const mealImage = this.currentMeal.thumbnail || "";
    const mealId = this.currentMeal.id;

    const computeTotals = (servings) => ({
      calories: (perServing.calories || 0) * servings,
      protein: (perServing.protein || 0) * servings,
      carbs: (perServing.carbs || 0) * servings,
      fat: (perServing.fat || 0) * servings,
    });

    Swal.fire({
      title: "Log This Meal",
      html: `
        <div class="text-left">
          <div class="flex items-center gap-3 mb-4">
            ${mealImage ? `<img src="${mealImage}" class="w-14 h-14 rounded-xl object-cover" />` : ""}
            <p class="text-gray-900 font-semibold text-base">${mealName}</p>
          </div>

          <label class="block text-sm font-medium text-gray-700 mb-2">Number of Servings</label>
          <div class="flex items-center gap-2 mb-4">
            <button type="button" id="swal-servings-minus"
              class="w-10 h-10 flex items-center justify-center bg-gray-100 hover:bg-gray-200 rounded-xl text-gray-700 font-bold text-lg">-</button>
            <input id="swal-servings-input" type="number" min="1" step="1" value="1"
              class="flex-1 text-center px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-sm font-semibold" />
            <button type="button" id="swal-servings-plus"
              class="w-10 h-10 flex items-center justify-center bg-gray-100 hover:bg-gray-200 rounded-xl text-gray-700 font-bold text-lg">+</button>
          </div>

          <div class="bg-emerald-50 rounded-xl p-4">
            <p id="swal-nutrition-label" class="text-sm font-medium text-gray-700 mb-3">Estimated nutrition for 1 serving:</p>
            <div class="grid grid-cols-4 gap-2 text-center">
              <div>
                <p id="swal-nutri-calories" class="text-lg font-bold text-emerald-600">${Math.round(perServing.calories || 0)}</p>
                <p class="text-xs text-gray-500">Calories</p>
              </div>
              <div>
                <p id="swal-nutri-protein" class="text-lg font-bold text-blue-600">${Math.round(perServing.protein || 0)}g</p>
                <p class="text-xs text-gray-500">Protein</p>
              </div>
              <div>
                <p id="swal-nutri-carbs" class="text-lg font-bold text-orange-600">${Math.round(perServing.carbs || 0)}g</p>
                <p class="text-xs text-gray-500">Carbs</p>
              </div>
              <div>
                <p id="swal-nutri-fat" class="text-lg font-bold text-purple-600">${Math.round(perServing.fat || 0)}g</p>
                <p class="text-xs text-gray-500">Fat</p>
              </div>
            </div>
          </div>
        </div>
      `,
      showCancelButton: true,
      reverseButtons: true,
      confirmButtonText:
        '<i class="fa-solid fa-clipboard-list mr-1"></i>Log Meal',
      cancelButtonText: "Cancel",
      buttonsStyling: false,
      customClass: {
        popup: "rounded-2xl",
        confirmButton:
          "px-4 py-2.5 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700 transition-all ml-3",
        cancelButton:
          "px-4 py-2.5 bg-gray-100 text-gray-700 rounded-xl font-semibold hover:bg-gray-200 transition-all",
      },
      didOpen: () => {
        const input = document.getElementById("swal-servings-input");
        const minusBtn = document.getElementById("swal-servings-minus");
        const plusBtn = document.getElementById("swal-servings-plus");
        const label = document.getElementById("swal-nutrition-label");
        const els = {
          calories: document.getElementById("swal-nutri-calories"),
          protein: document.getElementById("swal-nutri-protein"),
          carbs: document.getElementById("swal-nutri-carbs"),
          fat: document.getElementById("swal-nutri-fat"),
        };

        const refresh = () => {
          const servings = Math.max(1, Number(input.value) || 1);
          input.value = servings;
          const totals = computeTotals(servings);
          els.calories.textContent = Math.round(totals.calories);
          els.protein.textContent = `${Math.round(totals.protein)}g`;
          els.carbs.textContent = `${Math.round(totals.carbs)}g`;
          els.fat.textContent = `${Math.round(totals.fat)}g`;
          label.textContent = `Estimated nutrition for ${servings} serving${servings === 1 ? "" : "s"}:`;
        };

        input.addEventListener("input", refresh);
        minusBtn.addEventListener("click", () => {
          input.value = Math.max(1, (Number(input.value) || 1) - 1);
          refresh();
        });
        plusBtn.addEventListener("click", () => {
          input.value = (Number(input.value) || 1) + 1;
          refresh();
        });
      },
      preConfirm: () => {
        const input = document.getElementById("swal-servings-input");
        return Math.max(1, Number(input.value) || 1);
      },
    }).then((result) => {
      if (!result.isConfirmed) return;

      const servings = result.value;
      const totals = computeTotals(servings);

      this.foodLogManager.addItem({
        type: "meal",
        name: mealName,
        image: mealImage,
        sourceId: mealId,
        servings,
        calories: totals.calories,
        protein: totals.protein,
        carbs: totals.carbs,
        fat: totals.fat,
      });

      this.renderFoodLogPage();

      const servingsLabel = `${servings} serving${servings === 1 ? "" : "s"}`;
      Swal.fire({
        icon: "success",
        title: "Meal Logged!",
        html: `
          <p class="text-gray-600">${mealName} (${servingsLabel}) has been added to your daily log.</p>
          <p class="text-emerald-600 font-bold text-lg mt-2">+${Math.round(totals.calories)} calories</p>
        `,
        timer: 2000,
        showConfirmButton: false,
      });
    });
  }
  async handleProductSearch() {
    const query = this.el.productSearchInput.value.trim();
    if (!query) return;
    const requestId = ++this._productsRequestId;
    UI.renderLoading(this.el.productsGrid);
    try {
      const products = await this.productService.searchProducts(query);
      if (requestId !== this._productsRequestId) return;
      this.lastProducts = products;
      this._renderProducts(this.lastProducts);
    } catch (error) {
      if (requestId !== this._productsRequestId) return;
      UI.renderError(this.el.productsGrid, error.message);
    }
  }

  async handleBarcodeLookup() {
    const barcode = this.el.barcodeInput.value.trim();
    if (!barcode) return;
    const requestId = ++this._productsRequestId;
    UI.renderLoading(this.el.productsGrid);
    try {
      const product = await this.productService.getByBarcode(barcode);
      if (requestId !== this._productsRequestId) return;
      this.lastProducts = product ? [product] : [];
      this._renderProducts(this.lastProducts);
    } catch (error) {
      if (requestId !== this._productsRequestId) return;
      this.lastProducts = [];
      UI.renderEmpty(
        this.el.productsGrid,
        "Product not found",
        "No product matches this barcode",
      );
      this.el.productsCount.textContent = "0 products";
    }
  }

  async handleProductCategory(slug) {
    const requestId = ++this._productsRequestId;
    UI.renderLoading(this.el.productsGrid);
    try {
      const products = await this.productService.getByCategorySlug(slug);
      if (requestId !== this._productsRequestId) return;
      this.lastProducts = products;
      this._renderProducts(this.lastProducts);
    } catch (error) {
      if (requestId !== this._productsRequestId) return;
      UI.renderError(this.el.productsGrid, error.message);
    }
  }

  _renderProducts(products) {
    if (!products || products.length === 0) {
      UI.renderEmpty(this.el.productsGrid, "No products found");
      this.el.productsCount.textContent = "0 products";
      return;
    }
    UI.renderProductsGrid(this.el.productsGrid, products);
    this.el.productsCount.textContent = `${products.length} products found`;
  }

  _quickAddProduct(product) {
    const n = product.nutrients || {};
    this.foodLogManager.addItem({
      type: "product",
      name: product.name || "Unknown product",
      image: product.image || "",
      sourceId: product.barcode || "",
      calories: n.calories ?? 0,
      protein: n.protein ?? 0,
      carbs: n.carbs ?? 0,
      fat: n.fat ?? 0,
    });

    Swal.fire({
      icon: "success",
      title: "Added to Food Log",
      timer: 1200,
      showConfirmButton: false,
    });
  }

  async openProductDetail(product) {
    this.currentProductDetail = product;
    this.el.productDetailModal.classList.remove("hidden");
    this.el.productDetailModal.classList.add("flex");

    UI.renderProductDetail(this.el, product);

    const barcode = product.barcode || product.code;
    if (!barcode) return;

    try {
      const fullProduct = await this.productService.getByBarcode(barcode);
      if (!fullProduct) return;

      const merged = { ...product, ...fullProduct };
      this.currentProductDetail = merged;
      UI.renderProductDetail(this.el, merged);
    } catch (error) {
      console.warn("Could not load extra product details:", error.message);
    }
  }

  closeProductDetail() {
    this.el.productDetailModal.classList.add("hidden");
    this.el.productDetailModal.classList.remove("flex");
    this.currentProductDetail = null;
  }

  renderFoodLogPage() {
    const today = new Date();
    this.el.foodlogDate.textContent = today.toLocaleDateString("en-US", {
      weekday: "long",
      month: "short",
      day: "numeric",
    });

    const items = this.foodLogManager.getItems();
    const totals = this.foodLogManager.calculateNutrition();
    UI.renderFoodLog(this.el, items, totals, DAILY_TARGETS);

    if (totals.calories > DAILY_TARGETS.calories) {
      Swal.fire({
        icon: "warning",
        title: "Over your daily calorie goal",
        text: `You've logged ${Math.round(totals.calories)} kcal today, above your ${DAILY_TARGETS.calories} kcal target.`,
      });
    }

    this.renderWeeklyOverview();
  }

  _getCurrentWeekDates(today = new Date()) {
    const day = today.getDay(); // 0 = Sun ... 6 = Sat
    const diffToMonday = day === 0 ? -6 : 1 - day;
    const monday = new Date(today);
    monday.setDate(today.getDate() + diffToMonday);

    const dates = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      dates.push(d);
    }
    return dates;
  }

  renderWeeklyOverview() {
    const today = new Date();
    const todayKey = today.toISOString().split("T")[0];
    const weekDates = this._getCurrentWeekDates(today);

    const weekData = weekDates.map((date) => {
      const key = date.toISOString().split("T")[0];
      const totals = this.foodLogManager.calculateNutrition(key);
      const items = this.foodLogManager.getItems(key);
      return {
        key,
        label: date.toLocaleDateString("en-US", { weekday: "short" }),
        dayNumber: date.getDate(),
        calories: totals.calories,
        itemCount: items.length,
        isToday: key === todayKey,
        isFuture: key > todayKey,
      };
    });

    UI.renderWeeklyOverview(this.el, weekData, DAILY_TARGETS);
  }

  openCustomEntryModal() {
    this.el.customEntryForm.reset();
    const today = new Date().toISOString().split("T")[0];
    this.el.customDateInput.min = today;
    this.el.customDateInput.value = today;
    this.el.customEntryModal.classList.remove("hidden");
    this.el.customEntryModal.classList.add("flex");
  }

  closeCustomEntryModal() {
    this.el.customEntryModal.classList.add("hidden");
    this.el.customEntryModal.classList.remove("flex");
  }

  handleCustomEntrySubmit(e) {
    e.preventDefault();

    const date = this.el.customDateInput.value;
    const today = new Date().toISOString().split("T")[0];

    if (date < today) {
      Swal.fire({
        icon: "error",
        title: "Invalid date",
        text: "You can't log food for a date before today.",
      });
      return;
    }

    this.foodLogManager.addItem(
      {
        type: "custom",
        name: document.getElementById("custom-name").value,
        calories: Number(document.getElementById("custom-calories").value) || 0,
        protein: Number(document.getElementById("custom-protein").value) || 0,
        carbs: Number(document.getElementById("custom-carbs").value) || 0,
        fat: Number(document.getElementById("custom-fat").value) || 0,
      },
      date,
    );

    this.closeCustomEntryModal();
    if (date === today) this.renderFoodLogPage();
    Swal.fire({
      icon: "success",
      title: "Added!",
      timer: 1200,
      showConfirmButton: false,
    });
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const app = new App();
  app.init();
});
