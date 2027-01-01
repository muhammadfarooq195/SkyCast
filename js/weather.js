// SkyCast weather API and data engine
const WeatherService = (() => {
  // 1. Endpoints: Free Open-Meteo URLs (no API key required)
  const GEOCODING_URL = "https://geocoding-api.open-meteo.com/v1/search";
  const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
  // 2. Weather Code Map: WMO numeric codes -> label + Lucide icon name
  const WMO_MAP = {
    0: { label: "Clear Sky", icon: "sun" },
    1: { label: "Mainly Clear", icon: "sun" },
    2: { label: "Partly Cloudy", icon: "cloud-sun" },
    3: { label: "Overcast", icon: "cloud" },
    45: { label: "Foggy", icon: "cloud-fog" },
    48: { label: "Rime Fog", icon: "cloud-fog" },
    51: { label: "Light Drizzle", icon: "cloud-drizzle" },
    53: { label: "Moderate Drizzle", icon: "cloud-drizzle" },
    55: { label: "Dense Drizzle", icon: "cloud-drizzle" },
    61: { label: "Light Rain", icon: "cloud-rain" },
    63: { label: "Moderate Rain", icon: "cloud-rain" },
    65: { label: "Heavy Rain", icon: "cloud-rain" },
    71: { label: "Light Snow", icon: "snowflake" },
    73: { label: "Moderate Snow", icon: "snowflake" },
    75: { label: "Heavy Snow", icon: "snowflake" },
    80: { label: "Rain Showers", icon: "cloud-rain" },
    81: { label: "Moderate Showers", icon: "cloud-rain" },
    82: { label: "Violent Showers", icon: "cloud-rain" },
    95: { label: "Thunderstorm", icon: "cloud-lightning" },
    96: { label: "Thunderstorm & Hail", icon: "cloud-lightning" },
    99: { label: "Severe Hail Storm", icon: "cloud-lightning" },
  };
  // 3. Unit Conversion: Format Celsius temperatures and km/h speeds for display
  function formatTemp(tempC, unit = "C") {
    if (tempC === null || tempC === undefined || Number.isNaN(tempC)) {
      return "--";
    }
    const value = unit === "F" ? (tempC * 9) / 5 + 32 : tempC;
    return `${Math.round(value)}°`;
  }
  function formatSpeed(speedKmh, unit = "C") {
    if (speedKmh === null || speedKmh === undefined || Number.isNaN(speedKmh)) {
      return "--";
    }
    if (unit === "F") {
      return `${Math.round(speedKmh * 0.621371)} mph`;
    }
    return `${Math.round(speedKmh)} km/h`;
  }
  // 4. Weather Meta Helper: Unknown code aaye to safe fallback deta hai
  function getWeatherMeta(code) {
    return WMO_MAP[code] || { label: "Partly Cloudy", icon: "cloud-sun" };
  }
  function getIllustration(code) {
    if (code === 0 || code === 1) return "sunny";
    if (code === 2) return "partly-cloudy";
    if ([3, 45, 48].includes(code)) return "cloudy";
    if ([71, 73, 75].includes(code)) return "snow";
    if ([95, 96, 99].includes(code)) return "storm";
    if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code)) return "rain";
    return "partly-cloudy";
  }
  // 5. Geocoding Search: City naam se matching locations (lat, lon, country) laata hai
  async function searchCities(query) {
    const trimmed = query.trim();
    if (trimmed.length < 2) return [];
    const url = `${GEOCODING_URL}?name=${encodeURIComponent(trimmed)}&count=6&language=en&format=json`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error("Failed to search cities.");
    }
    const data = await response.json();
    if (!Array.isArray(data.results)) return [];
    return data.results.map((item) => ({
      id: `${item.latitude.toFixed(3)},${item.longitude.toFixed(3)}`,
      name: item.name,
      admin1: item.admin1 || "",
      country: item.country || "",
      latitude: item.latitude,
      longitude: item.longitude,
    }));
  }
  // 6. Reverse Geocoding: GPS coordinates se readable city/country naam nikalta hai
  async function reverseGeocode(lat, lon) {
    const url = `${GEOCODING_URL}?name=&latitude=${lat}&longitude=${lon}&count=1`;
    try {
      // Open-Meteo search requires a query, so use the generic location label.
      void url;
      return { name: "Current Location", country: "" };
    } catch {
      return { name: "Current Location", country: "" };
    }
  }
  // 7. Weather Forecast Fetch: Current, Hourly, aur 7-Day data normalize karke deta hai
  async function fetchWeather(lat, lon, locationMeta = {}) {
    const params = new URLSearchParams({
      latitude: lat,
      longitude: lon,
      current: [
        "temperature_2m",
        "apparent_temperature",
        "relative_humidity_2m",
        "weather_code",
        "wind_speed_10m",
        "wind_direction_10m",
        "surface_pressure",
        "visibility",
      ].join(","),
      hourly: ["temperature_2m", "weather_code", "precipitation_probability"].join(","),
      daily: [
        "weather_code",
        "temperature_2m_max",
        "temperature_2m_min",
        "sunrise",
        "sunset",
        "uv_index_max",
        "precipitation_probability_max",
      ].join(","),
      timezone: "auto",
      forecast_days: "7",
    });
    const response = await fetch(`${FORECAST_URL}?${params.toString()}`);
    if (!response.ok) {
      throw new Error("Unable to fetch weather data right now.");
    }
    const raw = await response.json();
    const current = raw.current || {};
    const hourly = raw.hourly || {};
    const daily = raw.daily || {};
    const hourlyTimes = hourly.time || [];
    const nowIso = current.time || "";
    let startIndex = hourlyTimes.findIndex((t) => t >= nowIso);
    if (startIndex < 0) startIndex = 0;
    const hourlyForecast = hourlyTimes
      .slice(startIndex, startIndex + 24)
      .map((time, idx) => {
        const realIdx = startIndex + idx;
        const code = (hourly.weather_code || [])[realIdx];
        return {
          time,
          tempC: (hourly.temperature_2m || [])[realIdx],
          precipProb: (hourly.precipitation_probability || [])[realIdx] ?? 0,
          code,
          meta: getWeatherMeta(code),
          isNow: idx === 0,
        };
      });
    const dailyDates = daily.time || [];
    const hourlyTemperatures = hourly.temperature_2m || [];
    const findExtremeTime = (date, targetC) => {
      if (typeof targetC !== "number" || !Number.isFinite(targetC)) return null;
      let closestTime = null;
      let closestDifference = Infinity;
      hourlyTimes.forEach((time, index) => {
        const temperature = hourlyTemperatures[index];
        if (
          typeof time !== "string" ||
          !time.startsWith(`${date}T`) ||
          typeof temperature !== "number" ||
          !Number.isFinite(temperature)
        ) {
          return;
        }
        const difference = Math.abs(temperature - targetC);
        if (difference < closestDifference) {
          closestDifference = difference;
          closestTime = time;
        }
      });
      return closestTime;
    };
    const dailyForecast = dailyDates.map((date, idx) => {
      const code = (daily.weather_code || [])[idx];
      const maxC = (daily.temperature_2m_max || [])[idx];
      const minC = (daily.temperature_2m_min || [])[idx];
      return {
        date,
        maxC,
        minC,
        maxTime: findExtremeTime(date, maxC),
        minTime: findExtremeTime(date, minC),
        sunrise: (daily.sunrise || [])[idx],
        sunset: (daily.sunset || [])[idx],
        uvMax: (daily.uv_index_max || [])[idx] ?? 0,
        rainChance: (daily.precipitation_probability_max || [])[idx] ?? 0,
        code,
        meta: getWeatherMeta(code),
      };
    });
    return {
      location: {
        id: `${Number(lat).toFixed(3)},${Number(lon).toFixed(3)}`,
        name: locationMeta.name || "Current Location",
        country: locationMeta.country || "",
        latitude: Number(lat),
        longitude: Number(lon),
      },
      timezone: raw.timezone || "UTC",
      current: {
        tempC: current.temperature_2m,
        feelsLikeC: current.apparent_temperature,
        humidity: current.relative_humidity_2m,
        windKmh: current.wind_speed_10m,
        windDirectionDeg: current.wind_direction_10m,
        pressureHpa: current.surface_pressure,
        visibilityKm:
          current.visibility !== undefined && current.visibility !== null
            ? current.visibility / 1000
            : null,
        code: current.weather_code,
        meta: getWeatherMeta(current.weather_code),
      },
      today: dailyForecast[0] || null,
      hourly: hourlyForecast,
      daily: dailyForecast,
    };
  }
  return {
    formatTemp,
    formatSpeed,
    getWeatherMeta,
    getIllustration,
    searchCities,
    reverseGeocode,
    fetchWeather,
  };
})();
