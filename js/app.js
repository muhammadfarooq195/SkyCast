// SkyCast application controller
(() => {
    // 1. App State: Current city, active unit, saved cities, and default fallback cities
    const SAVED_CITIES_KEY = "skycast_saved_cities";
    const UNIT_KEY = "skycast_unit";
    const DEFAULT_CITY = {
        id: "28.395,70.683",
        name: "Bahawalpur",
        country: "Pakistan",
        latitude: 28.395,
        longitude: 70.683,
    };
    const OTHER_CITIES = [
        { name: "Lahore", country: "Pakistan", latitude: 31.5204, longitude: 74.3587 },
        { name: "Karachi", country: "Pakistan", latitude: 24.8607, longitude: 67.0011 },
        { name: "London", country: "United Kingdom", latitude: 51.5072, longitude: -0.1276 },
        { name: "Dubai", country: "UAE", latitude: 25.2048, longitude: 55.2708 },
    ];
    const state = {
        unit: loadUnit(),
        currentWeather: null,
        savedCities: loadSavedCities(),
        searchTimer: null,
        searchRequest: 0,
    };
    let citySearchCache = null;
    let sidebarViewport = null;
    // 2. Storage Helpers: Persist unit and saved city preferences
    function loadUnit() {
        try {
            return localStorage.getItem(UNIT_KEY) === "F" ? "F" : "C";
        } catch {
            return "C";
        }
    }
    function saveUnit(unit) {
        try {
            localStorage.setItem(UNIT_KEY, unit);
        } catch {
            // Storage may be unavailable in restricted browser contexts.
        }
    }
    function loadSavedCities() {
        try {
            const raw = localStorage.getItem(SAVED_CITIES_KEY);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }
    function persistSavedCities() {
        try {
            localStorage.setItem(SAVED_CITIES_KEY, JSON.stringify(state.savedCities));
        } catch {
            // Storage may be unavailable in restricted browser contexts.
        }
    }
    // 3. Loading & Error Banners: API calls ke dauran feedback dikhana
    function setLoading(isLoading) {
        const overlay = document.getElementById("loadingOverlay");
        if (overlay) {
            overlay.classList.toggle("hidden", !isLoading);
        }
    }
    function showError(message) {
        const banner = document.getElementById("errorBanner");
        const msgEl = document.getElementById("errorMessage");
        if (msgEl) msgEl.textContent = message;
        if (banner) banner.classList.remove("hidden");
    }
    function hideError() {
        const banner = document.getElementById("errorBanner");
        if (banner) banner.classList.add("hidden");
    }
    function refreshIcons() {
        if (window.lucide && typeof window.lucide.createIcons === "function") {
            window.lucide.createIcons();
        }
    }
    // 4. Time & Date Formatters: API timestamps ko readable local format mein badalna
    function formatTimeShort(isoString) {
        if (!isoString) return "--:--";
        const timeMatch = String(isoString).match(/T(\d{2}):(\d{2})/);
        if (timeMatch) {
            const hour = Number(timeMatch[1]);
            const minute = timeMatch[2];
            return `${String(hour % 12 || 12).padStart(2, "0")}:${minute} ${hour >= 12 ? "PM" : "AM"}`;
        }
        const date = new Date(isoString);
        if (Number.isNaN(date.getTime())) return isoString;
        return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    }
    function formatDayLength(sunrise, sunset) {
        const getMinutes = (isoString) => {
            const match = String(isoString || "").match(/T(\d{2}):(\d{2})/);
            return match ? Number(match[1]) * 60 + Number(match[2]) : null;
        };
        const start = getMinutes(sunrise);
        const end = getMinutes(sunset);
        if (start === null || end === null) return "--";
        const duration = end >= start ? end - start : end + 24 * 60 - start;
        return `${Math.floor(duration / 60)} hr ${duration % 60} min`;
    }
    function formatDayName(isoDate, index) {
        if (index === 0) return "Today";
        if (index === 1) return "Tomorrow";
        const date = new Date(`${isoDate}T00:00:00`);
        if (Number.isNaN(date.getTime())) return isoDate;
        return date.toLocaleDateString([], { weekday: "short" });
    }
    // 5. SPA View Switching: Dashboard, All Cities, My Locations, aur Settings
    function switchView(viewName, pushHistory = true) {
        if (pushHistory && window.history.state?.view !== viewName) {
            window.history.pushState({ view: viewName }, "", window.location.href);
        }
        document.querySelectorAll(".view-section").forEach((sec) => {
            sec.classList.toggle("hidden", sec.id !== `view-${viewName}`);
        });
        document.querySelectorAll(".nav-item[data-view]").forEach((btn) => {
            btn.classList.toggle("active", btn.dataset.view === viewName);
        });
        if (viewName === "all-cities") renderAllCities();
        if (viewName === "locations") renderSavedLocations();
        closeMobileSidebar();
    }
    function bindViewHistory() {
        window.history.replaceState({ view: "dashboard" }, "", window.location.href);
        window.addEventListener("popstate", (event) => {
            const availableViews = ["dashboard", "all-cities", "locations", "settings"];
            const viewName = availableViews.includes(event.state?.view)
                ? event.state.view
                : "dashboard";
            switchView(viewName, false);
        });
    }
    function syncSidebarForViewport() {
        const sidebar = document.getElementById("sidebar");
        if (!sidebar) return;
        const isDesktop = window.matchMedia("(min-width: 1121px)").matches;
        const isMobile = window.matchMedia("(max-width: 900px)").matches;
        const viewport = isDesktop ? "desktop" : isMobile ? "mobile" : "compact";
        if (viewport === sidebarViewport) return;
        sidebarViewport = viewport;
        sidebar.classList.remove("expanded");
        sidebar.classList.remove("open");
        document.getElementById("sidebarOverlay")?.classList.remove("active");
        const button = document.getElementById("openSidebarBtn");
        if (isDesktop) sidebar.classList.add("expanded");
        const label = isDesktop ? "Navigation" : isMobile ? "Open navigation" : "Expand navigation";
        button?.setAttribute("aria-expanded", String(isDesktop));
        button?.setAttribute("aria-label", label);
        if (button) button.title = label;
    }
    function toggleSidebar() {
        const sidebar = document.getElementById("sidebar");
        const button = document.getElementById("openSidebarBtn");
        if (!sidebar) return;
        const isMobile = window.matchMedia("(max-width: 900px)").matches;
        if (isMobile) {
            sidebar.classList.remove("expanded");
        } else {
            sidebar.classList.remove("open");
            document.getElementById("sidebarOverlay")?.classList.remove("active");
        }
        const isExpanded = isMobile
            ? sidebar.classList.toggle("open")
            : sidebar.classList.toggle("expanded");
        document.getElementById("sidebarOverlay")?.classList.toggle("active", isMobile && isExpanded);
        button?.setAttribute("aria-expanded", String(isExpanded));
        const label = isMobile
            ? isExpanded ? "Close navigation" : "Open navigation"
            : isExpanded ? "Collapse navigation" : "Expand navigation";
        button?.setAttribute("aria-label", label);
        if (button) button.title = label;
    }
    function closeMobileSidebar() {
        const sidebar = document.getElementById("sidebar");
        sidebar?.classList.remove("open");
        document.getElementById("sidebarOverlay")?.classList.remove("active");
        const isExpanded = Boolean(sidebar?.classList.contains("expanded"));
        const label = isExpanded ? "Collapse navigation" : "Open navigation";
        const button = document.getElementById("openSidebarBtn");
        button?.setAttribute("aria-expanded", String(isExpanded));
        button?.setAttribute("aria-label", label);
        if (button) button.title = label;
    }
    // 6. Unit Sync: Keep dashboard and Settings controls in sync
    function syncUnitButtons() {
        document.querySelectorAll(".unit-toggle [data-unit]").forEach((button) => {
            const active = button.dataset.unit === state.unit;
            button.classList.toggle("active", active);
            button.setAttribute("aria-pressed", String(active));
        });
    }
    function setUnit(unit) {
        state.unit = unit === "F" ? "F" : "C";
        saveUnit(state.unit);
        syncUnitButtons();
        if (state.currentWeather) {
            renderDashboard(state.currentWeather);
        }
        loadOtherCities();
        if (!document.getElementById("view-locations")?.classList.contains("hidden")) {
            renderSavedLocations();
        }
        if (!document.getElementById("view-all-cities")?.classList.contains("hidden")) {
            renderAllCities();
        }
    }
    // 7. Save / Remove City: Bookmarked locations manage karna
    function sameCity(first, second) {
        return (
            String(first.name || "").trim().toLowerCase() ===
            String(second.name || "").trim().toLowerCase() &&
            Number.isFinite(Number(first.latitude)) &&
            Number.isFinite(Number(first.longitude)) &&
            Number.isFinite(Number(second.latitude)) &&
            Number.isFinite(Number(second.longitude)) &&
            Math.abs(Number(first.latitude) - Number(second.latitude)) < 0.05 &&
            Math.abs(Number(first.longitude) - Number(second.longitude)) < 0.05
        );
    }
    function isCitySaved(location) {
        return Boolean(location) && state.savedCities.some((city) => sameCity(city, location));
    }
    function updateSaveButtonState() {
        const btn = document.getElementById("saveCityBtn");
        const loc = state.currentWeather?.location;
        if (!btn || !loc) return;
        const saved = isCitySaved(loc);
        btn.classList.toggle("saved", saved);
        btn.title = saved ? "Remove from My Locations" : "Save to My Locations";
        btn.setAttribute("aria-label", btn.title);
    }
    function toggleSaveCurrentCity() {
        const loc = state.currentWeather?.location;
        if (!loc) return;
        if (isCitySaved(loc)) {
            state.savedCities = state.savedCities.filter((city) => !sameCity(city, loc));
        } else {
            state.savedCities.unshift({
                id: loc.id,
                name: loc.name,
                country: loc.country,
                latitude: loc.latitude,
                longitude: loc.longitude,
            });
        }
        persistSavedCities();
        updateSaveButtonState();
        renderSavedLocations();
    }
    // 8. Dashboard Rendering: Current card, Highlights, Hourly, 7-Day, & Other Cities
    function renderDashboard(data) {
        const { location, current, today, hourly, daily } = data;
        const unit = state.unit;
        const setText = (id, text) => {
            const el = document.getElementById(id);
            if (el) el.textContent = text;
        };
        setText("cityName", location.name);
        setText("currentDate", "Now");
        const formattedCurrentTemp = WeatherService.formatTemp(current.tempC, unit);
        setText(
            "currentTemp",
            formattedCurrentTemp === "--" ? `--°${unit}` : `${formattedCurrentTemp}${unit}`
        );
        setText("weatherCondition", current.meta.label);
        setText("feelsLikeTemp", WeatherService.formatTemp(current.feelsLikeC, unit));
        const visual = document.getElementById("currentWeatherIcon");
        if (visual) {
            visual.innerHTML = `<img src="assets/images/weather-${WeatherService.getIllustration(current.code)}.svg" alt="${current.meta.label}" />`;
        }
        setText("maxTemp", today ? WeatherService.formatTemp(today.maxC, unit) : "--°");
        setText("minTemp", today ? WeatherService.formatTemp(today.minC, unit) : "--°");
        setText("maxTempTime", today && today.maxTime ? formatTimeShort(today.maxTime) : "--:--");
        setText("minTempTime", today && today.minTime ? formatTimeShort(today.minTime) : "--:--");
        setText("sunriseTime", today ? formatTimeShort(today.sunrise) : "--:--");
        setText("sunsetTime", today ? formatTimeShort(today.sunset) : "--:--");
        setText("dayLength", today ? formatDayLength(today.sunrise, today.sunset) : "--");
        const tomorrow = daily[1];
        setText("tomorrowCondition", tomorrow ? tomorrow.meta.label : "--");
        const formattedTomorrowTemp = tomorrow
            ? WeatherService.formatTemp(tomorrow.maxC, unit)
            : "--";
        setText(
            "tomorrowTemp",
            formattedTomorrowTemp === "--" ? `--°${unit}` : `${formattedTomorrowTemp}${unit}`
        );
        const tomorrowIcon = document.getElementById("tomorrowWeatherIcon");
        if (tomorrowIcon && tomorrow) {
            tomorrowIcon.src = `assets/images/weather-${WeatherService.getIllustration(tomorrow.code)}.svg`;
            tomorrowIcon.alt = tomorrow.meta.label;
        }
        const humidity = Number.isFinite(current.humidity) ? current.humidity : null;
        setText(
            "humidityValue",
            humidity === null ? "--%" : `${Math.round(humidity)}%`
        );
        setText(
            "humidityNote",
            humidity === null
                ? "Unavailable"
                : humidity >= 70
                    ? "Humid air"
                    : humidity <= 35
                        ? "Dry air"
                        : "Comfortable"
        );
        const humidityDropCount = humidity === null ? 0 : Math.min(Math.ceil(humidity / 15), 6);
        const humidityDrops = document.querySelector("#humidityVisual .humidity-drops");
        if (humidityDrops) {
            humidityDrops.innerHTML = Array.from(
                { length: humidityDropCount },
                (_, index) => `<span class="humidity-drop" style="--drop-index:${index}"></span>`
            ).join("");
        }
        const windSpeed = Number.isFinite(current.windKmh) ? current.windKmh : null;
        setText(
            "windValue",
            windSpeed === null ? "--" : WeatherService.formatSpeed(windSpeed, unit)
        );
        const windDirection = Number.isFinite(current.windDirectionDeg)
            ? ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][
            Math.round(current.windDirectionDeg / 45) % 8
            ]
            : null;
        const windDescription =
            windSpeed === null
                ? "Unavailable"
                : windSpeed < 1
                    ? "Calm"
                    : windSpeed < 12
                        ? "Light breeze"
                        : windSpeed < 29
                            ? "Moderate breeze"
                            : windSpeed < 50
                                ? "Fresh breeze"
                                : "Strong wind";
        setText("windNote", windDirection ? `${windDescription} · ${windDirection}` : windDescription);
        const windBars = document.getElementById("windMeterBars");
        const windProfile = [0.34, 0.5, 0.68, 0.84, 0.96, 1, 0.96, 0.84, 0.68, 0.5, 0.34];
        if (windBars) {
            const windStrength =
                windSpeed === null ? 0 : 0.25 + Math.min(windSpeed / 40, 1) * 0.75;
            windBars.innerHTML = windProfile
                .map((profile, index) => {
                    const height = Math.round(7 + profile * windStrength * 43);
                    const accent = index >= 4 && index <= 6 ? " wind-meter-bar-accent" : "";
                    return `<span class="wind-meter-bar${accent}" style="height:${height}px"></span>`;
                })
                .join("");
        }
        const uv = today && Number.isFinite(today.uvMax) ? Math.round(today.uvMax) : null;
        const uvStatus =
            uv === null
                ? "Unavailable"
                : uv >= 11
                    ? "Extreme"
                    : uv >= 8
                        ? "Very high"
                        : uv >= 6
                            ? "High"
                            : uv >= 3
                                ? "Moderate"
                                : "Low";
        setText("uvValue", uv === null ? "--" : String(uv));
        setText("uvNote", uvStatus);
        const uvProgress = document.getElementById("uvGaugeProgress");
        const uvGauge = document.getElementById("uvGauge");
        if (uvProgress && uvGauge) {
            const uvRatio = uv === null ? 0 : Math.min(uv / 11, 1);
            const uvColor =
                uv === null || uv < 3
                    ? "#a3e635"
                    : uv < 6
                        ? "#facc15"
                        : uv < 8
                            ? "#fb923c"
                            : "#f87171";
            uvProgress.style.strokeDasharray = `${Math.round(uvRatio * 100)} 100`;
            uvProgress.style.stroke = uvColor;
            uvGauge.setAttribute(
                "aria-label",
                uv === null ? "UV index unavailable" : `UV index ${uv}, ${uvStatus}`
            );
        }
        const rain = today && Number.isFinite(today.rainChance) ? Math.round(today.rainChance) : null;
        setText("rainChanceValue", rain === null ? "--%" : `${rain}%`);
        setText(
            "rainNote",
            rain === null ? "Unavailable" : rain >= 50 ? "Likely showers" : "Low chance"
        );
        const rainPoints = daily.slice(0, 7);
        const rainBars = document.getElementById("rainChartBars");
        const rainLabels = document.getElementById("rainChartLabels");
        if (rainBars && rainLabels) {
            rainBars.innerHTML = rainPoints
                .map((day) => {
                    const chance = Number.isFinite(day.rainChance) ? day.rainChance : 0;
                    const height = Math.max(3, Math.round((chance / 100) * 56));
                    return `<span class="rain-chart-bar" style="height:${height}px" title="${day.date}: ${Math.round(chance)}%" aria-hidden="true"></span>`;
                })
                .join("");
            rainLabels.innerHTML = rainPoints
                .map((day) => {
                    const date = new Date(`${day.date}T12:00:00`);
                    const label = Number.isNaN(date.getTime())
                        ? day.date
                        : date.toLocaleDateString([], { weekday: "short" });
                    return `<span>${label}</span>`;
                })
                .join("");
            document.getElementById("rainChart")?.setAttribute(
                "aria-label",
                `Rain chance: ${rain === null ? "unavailable" : `${rain}%`}; daily probabilities are shown`
            );
        }
        const hourlyList = document.getElementById("hourlyForecastList");
        if (hourlyList) {
            const todayHourly = today
                ? hourly.filter((item) => item.time.slice(0, 10) === today.date)
                : [];
            hourlyList.innerHTML =
                todayHourly.slice(0, 6)
                    .map(
                        (item) => `
          <div class="hourly-item ${item.isNow ? "now" : ""}">
            <span class="hourly-time">${item.isNow ? "Now" : formatTimeShort(item.time)}</span>
            <i data-lucide="${item.meta.icon}"></i>
            <span class="hourly-temp">${WeatherService.formatTemp(item.tempC, unit)}</span>
          </div>
        `
                    )
                    .join("") || '<p class="hourly-empty">No hourly forecast available today.</p>';
        }
        const forecastList = document.getElementById("sevenDayForecastList");
        if (forecastList) {
            forecastList.innerHTML = daily
                .map(
                    (day, idx) => `
          <div class="forecast-row">
            <span class="forecast-day">${formatDayName(day.date, idx)}</span>
            <span class="forecast-cond">
              <i data-lucide="${day.meta.icon}"></i>
              ${day.meta.label}
            </span>
            <span class="forecast-temps">
              ${WeatherService.formatTemp(day.maxC, unit)}
              <span>${WeatherService.formatTemp(day.minC, unit)}</span>
            </span>
          </div>
        `
                )
                .join("");
        }
        updateSaveButtonState();
        refreshIcons();
    }
    // 9. Other Cities Sidebar Card: Preset cities ka live temperature load karna
    async function loadOtherCities() {
        const container = document.getElementById("otherCitiesList");
        if (!container) return;
        const cities = OTHER_CITIES.slice(0, 2);
        const results = await Promise.allSettled(
            cities.map((city) =>
                WeatherService.fetchWeather(city.latitude, city.longitude, city)
            )
        );
        container.innerHTML = results
            .map((res, idx) => {
                const city = cities[idx];
                if (res.status !== "fulfilled") return "";
                const data = res.value;
                const formattedTemp = WeatherService.formatTemp(data.current.tempC, state.unit);
                const temperature =
                    formattedTemp === "--" ? `--°${state.unit}` : `${formattedTemp}${state.unit}`;
                return `
          <div class="city-mini-card" data-lat="${city.latitude}" data-lon="${city.longitude}" data-name="${city.name}" data-country="${city.country}" role="button" tabindex="0">
            <div class="city-mini-temp">${temperature}</div>
            <div class="city-mini-bottom">
            <div class="city-mini-info">
              <h4>${city.name}</h4>
              <p>${data.current.meta.label}</p>
            </div>
              <img class="city-mini-icon" src="assets/images/weather-${WeatherService.getIllustration(data.current.code)}.svg" alt="" loading="lazy" />
            </div>
          </div>
        `;
            })
            .join("");
        container.querySelectorAll(".city-mini-card").forEach((card) => {
            const openCity = () => {
                loadCityWeather({
                    name: card.dataset.name,
                    country: card.dataset.country,
                    latitude: Number(card.dataset.lat),
                    longitude: Number(card.dataset.lon),
                });
            };
            card.addEventListener("click", openCity);
            card.addEventListener("keydown", (event) => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    openCity();
                }
            });
        });
    }
    // 10. All Cities View: Featured cities ka live weather dikhana
    async function renderAllCities() {
        const grid = document.getElementById("allCitiesGrid");
        if (!grid) return;
        const results = await Promise.allSettled(
            OTHER_CITIES.map((city) =>
                WeatherService.fetchWeather(city.latitude, city.longitude, city)
            )
        );
        grid.innerHTML = OTHER_CITIES.map((city, idx) => {
            const result = results[idx];
            const tempText =
                result.status === "fulfilled"
                    ? WeatherService.formatTemp(result.value.current.tempC, state.unit)
                    : "--°";
            const condition =
                result.status === "fulfilled" ? result.value.current.meta.label : "Weather unavailable";
            return `
        <div
          class="saved-city-card"
          data-name="${city.name}"
          data-country="${city.country}"
          data-lat="${city.latitude}"
          data-lon="${city.longitude}"
          role="button"
          tabindex="0"
        >
          <div class="saved-city-top">
            <div>
              <h3>${city.name}</h3>
              <p>${city.country}</p>
            </div>
          </div>
          <div class="city-mini-temp">${tempText}</div>
          <p>${condition}</p>
        </div>
      `;
        }).join("");
        grid.querySelectorAll(".saved-city-card").forEach((card) => {
            const openCity = () => {
                switchView("dashboard");
                loadCityWeather({
                    name: card.dataset.name,
                    country: card.dataset.country,
                    latitude: Number(card.dataset.lat),
                    longitude: Number(card.dataset.lon),
                });
            };
            card.addEventListener("click", openCity);
            card.addEventListener("keydown", (event) => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    openCity();
                }
            });
        });
        refreshIcons();
    }
    // 11. My Locations View: Sirf saved cities ka live weather dikhana
    async function renderSavedLocations() {
        const grid = document.getElementById("savedLocationsGrid");
        const empty = document.getElementById("emptyLocationsState");
        if (!grid || !empty) return;
        const cities = state.savedCities.map((city, savedIndex) => ({ ...city, savedIndex }));
        if (!cities.length) {
            grid.replaceChildren(empty);
            empty.classList.remove("hidden");
            return;
        }
        empty.classList.add("hidden");
        const results = await Promise.allSettled(
            cities.map((city) =>
                WeatherService.fetchWeather(city.latitude, city.longitude, city)
            )
        );
        grid.innerHTML = cities
            .map((city, idx) => {
                const result = results[idx];
                const tempText =
                    result.status === "fulfilled"
                        ? WeatherService.formatTemp(result.value.current.tempC, state.unit)
                        : "--°";
                const condition =
                    result.status === "fulfilled" ? result.value.current.meta.label : "Weather unavailable";
                return `
          <div
            class="saved-city-card"
            data-name="${city.name}"
            data-country="${city.country || ""}"
            data-lat="${city.latitude}"
            data-lon="${city.longitude}"
          >
            <div class="saved-city-top">
              <div>
                <h3>${city.name}</h3>
                <p>${city.country || condition}</p>
              </div>
              <button class="remove-city-btn" data-remove="${city.savedIndex}" title="Remove saved location" aria-label="Remove ${city.name} from saved locations">
                <i data-lucide="trash-2"></i>
              </button>
            </div>
            <div class="city-mini-temp">${tempText}</div>
            <p>${condition}</p>
          </div>
        `;
            })
            .join("");
        grid.querySelectorAll(".remove-city-btn").forEach((button) => {
            button.addEventListener("click", (event) => {
                event.stopPropagation();
                const removeIndex = Number(button.dataset.remove);
                state.savedCities.splice(removeIndex, 1);
                persistSavedCities();
                updateSaveButtonState();
                renderSavedLocations();
            });
        });
        grid.querySelectorAll(".saved-city-card").forEach((card) => {
            card.addEventListener("click", () => {
                switchView("dashboard");
                loadCityWeather({
                    name: card.dataset.name,
                    country: card.dataset.country,
                    latitude: Number(card.dataset.lat),
                    longitude: Number(card.dataset.lon),
                });
            });
        });
        refreshIcons();
    }
    // 12. Core Load Flow: Coordinates se weather fetch karke UI update karna
    async function loadCityWeather(locationMeta) {
        hideError();
        setLoading(true);
        try {
            const weatherData = await WeatherService.fetchWeather(
                locationMeta.latitude,
                locationMeta.longitude,
                locationMeta
            );
            state.currentWeather = weatherData;
            renderDashboard(weatherData);
        } catch (err) {
            showError(err.message || "Could not load weather data.");
        } finally {
            setLoading(false);
        }
    }
    function getCitySearchResults(query) {
        const key = query.trim().toLowerCase();
        if (citySearchCache?.key === key) {
            if (citySearchCache.promise) return citySearchCache.promise;
            if (citySearchCache.results !== null) {
                return Promise.resolve(citySearchCache.results);
            }
        }
        const entry = { key, promise: null, results: null };
        citySearchCache = entry;
        entry.promise = WeatherService.searchCities(query).then(
            (results) => {
                entry.results = results;
                entry.promise = null;
                return results;
            },
            (error) => {
                if (citySearchCache === entry) citySearchCache = null;
                entry.promise = null;
                throw error;
            }
        );
        return entry.promise;
    }
    // 13. Search & GPS Listeners: Autocomplete, form submit, aur geolocation
    function bindEvents() {
        document.querySelectorAll("[data-view]").forEach((button) => {
            button.addEventListener("click", (event) => {
                if (button.tagName === "A") event.preventDefault();
                switchView(button.dataset.view);
            });
        });
        document.getElementById("openSidebarBtn")?.addEventListener("click", toggleSidebar);
        document.getElementById("closeSidebarBtn")?.addEventListener("click", closeMobileSidebar);
        document.getElementById("sidebarOverlay")?.addEventListener("click", closeMobileSidebar);
        document.getElementById("closeErrorBtn")?.addEventListener("click", hideError);
        document.querySelectorAll(".unit-toggle [data-unit]").forEach((button) => {
            button.addEventListener("click", () => setUnit(button.dataset.unit));
        });
        document.getElementById("saveCityBtn")?.addEventListener("click", toggleSaveCurrentCity);
        document.getElementById("clearLocationsBtn")?.addEventListener("click", () => {
            state.savedCities = [];
            persistSavedCities();
            updateSaveButtonState();
            renderSavedLocations();
        });
        document.getElementById("settingsThemeBtn")?.addEventListener("click", () => {
            ThemeManager.toggleTheme();
        });
        document.getElementById("resetAppBtn")?.addEventListener("click", () => {
            state.savedCities = [];
            persistSavedCities();
            setUnit("C");
            ThemeManager.applyTheme("dark");
            updateSaveButtonState();
            renderSavedLocations();
        });
        const input = document.getElementById("citySearchInput");
        const dropdown = document.getElementById("searchDropdown");
        const form = document.getElementById("searchForm");
        input?.addEventListener("input", () => {
            clearTimeout(state.searchTimer);
            const requestId = ++state.searchRequest;
            dropdown?.classList.add("hidden");
            const query = input.value.trim();
            if (query.length < 2) {
                dropdown?.classList.add("hidden");
                return;
            }
            state.searchTimer = setTimeout(async () => {
                state.searchTimer = null;
                try {
                    const matches = await getCitySearchResults(query);
                    if (requestId !== state.searchRequest || input.value.trim() !== query) return;
                    if (!dropdown) return;
                    if (!matches.length) {
                        dropdown.classList.add("hidden");
                        return;
                    }
                    dropdown.innerHTML = matches
                        .map(
                            (m, i) => `
              <li data-idx="${i}">
                <span><strong>${m.name}</strong>${m.admin1 ? `, ${m.admin1}` : ""}</span>
                <span class="section-subtitle">${m.country}</span>
              </li>
            `
                        )
                        .join("");
                    dropdown.classList.remove("hidden");
                    dropdown.querySelectorAll("li").forEach((li) => {
                        li.addEventListener("click", () => {
                            const chosen = matches[Number(li.dataset.idx)];
                            clearTimeout(state.searchTimer);
                            state.searchTimer = null;
                            state.searchRequest += 1;
                            dropdown.classList.add("hidden");
                            input.value = chosen.name;
                            switchView("dashboard");
                            loadCityWeather(chosen);
                        });
                    });
                } catch {
                    if (requestId === state.searchRequest) {
                        dropdown?.classList.add("hidden");
                    }
                }
            }, 280);
        });
        form?.addEventListener("submit", async (e) => {
            e.preventDefault();
            clearTimeout(state.searchTimer);
            state.searchTimer = null;
            state.searchRequest += 1;
            const query = input?.value.trim() || "";
            if (!query) return;
            dropdown?.classList.add("hidden");
            setLoading(true);
            try {
                const matches = await getCitySearchResults(query);
                if (!matches.length) {
                    showError(`No city found matching "${query}".`);
                    return;
                }
                switchView("dashboard");
                await loadCityWeather(matches[0]);
            } catch (err) {
                showError(err.message || "Search failed.");
            } finally {
                setLoading(false);
            }
        });
        document.addEventListener("click", (e) => {
            if (!e.target.closest(".search-wrapper")) {
                dropdown?.classList.add("hidden");
            }
        });
        document.getElementById("currentLocationBtn")?.addEventListener("click", () => {
            if (!navigator.geolocation) {
                showError("Geolocation is not supported in this browser.");
                return;
            }
            setLoading(true);
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    switchView("dashboard");
                    loadCityWeather({
                        name: "Current Location",
                        country: "",
                        latitude: pos.coords.latitude,
                        longitude: pos.coords.longitude,
                    });
                },
                () => {
                    setLoading(false);
                    showError("Could not access your location. Showing the default city.");
                    loadCityWeather(DEFAULT_CITY);
                }
            );
        });
    }
    // 14. Startup: Theme, unit buttons, default weather, aur other cities load karna
    document.addEventListener("DOMContentLoaded", () => {
        ThemeManager.init();
        bindViewHistory();
        syncSidebarForViewport();
        window.addEventListener("resize", syncSidebarForViewport);
        syncUnitButtons();
        bindEvents();
        refreshIcons();
        loadCityWeather(DEFAULT_CITY);
        loadOtherCities();
    });
})();
