# 🌦️ SkyCast — Modern Weather Dashboard

**SkyCast** is a responsive, real-time weather dashboard built with semantic HTML5, modular CSS3, and Vanilla JavaScript [0.1.4, 0.1.5, 0.1.6, 0.1.7, 0.1.8, 0.1.9]. Powered by the free **Open-Meteo API**, it delivers live forecasts, interactive visual weather highlights, city search with autocomplete, GPS geolocation, saved locations, and persistent Dark/Light themes without requiring an API key [0.1.4, 0.1.5, 0.1.6].

---

## ✨ Features

- **Live Weather Overview:** Displays current temperature, "feels like" reading, high/low temperatures with exact peak times, weather condition illustrations, and sunrise/sunset/day-length metrics [0.1.5, 0.1.6].
- **Today's Highlights:**
  - **Chance of Rain:** 7-day precipitation probability bar chart [0.1.6].
  - **UV Index:** Dynamic SVG arc gauge with risk-level color indicators [0.1.6, 0.1.8].
  - **Wind Status:** Animated wind-intensity meter with speed and compass direction [0.1.6, 0.1.8].
  - **Humidity:** Visual humidity indicator with animated droplets and comfort status [0.1.6, 0.1.8].
- **Hourly & 7-Day Forecasts:** Scrollable hourly breakdown for today alongside a complete 7-day outlook and tomorrow preview [0.1.6].
- **Smart City Search & Geolocation:** Debounced autocomplete city search via Open-Meteo Geocoding API plus one-click browser GPS weather detection [0.1.5, 0.1.6].
- **Multi-View SPA Navigation:** Switch smoothly between **Dashboard**, **All Cities**, **My Locations** (bookmarked cities stored in `localStorage`), and **Settings** [0.1.6].
- **Theme & Unit Preferences:** Instant toggle between **Dark Forest Green** and **Clean Light** themes, as well as **Celsius (°C)** and **Fahrenheit (°F)**, persisted across sessions [0.1.4, 0.1.6, 0.1.8, 0.1.9].
- **Fully Responsive:** Adaptive layout for desktop, tablet, and mobile viewports with a collapsible navigation drawer [0.1.6, 0.1.7].

---

## 🛠️ Tech Stack

- **Markup:** HTML5 [0.1.9]
- **Styling:** CSS3 (Custom Properties, CSS Grid, Flexbox, Keyframe Animations, Responsive Media Queries) [0.1.7, 0.1.8]
- **Scripting:** Vanilla JavaScript (ES6+, IIFE Module Pattern, `async`/`await`, `fetch`, `Promise.allSettled`, `localStorage`, History API) [0.1.4, 0.1.5, 0.1.6]
- **Icons & Typography:** [Lucide Icons](https://lucide.dev) & [Plus Jakarta Sans](https://google.com) [0.1.4, 0.1.8]
- **APIs:** [Open-Meteo Weather Forecast & Geocoding API](https://open-meteo.com) [0.1.5]

---

## 📁 Project Structure

```text
SkyCast/
├── assets/
│   └── images/
│       ├── skycast-logo.svg
│       ├── weather-cloudy.svg
│       ├── weather-partly-cloudy.svg
│       ├── weather-rain.svg
│       ├── weather-snow.svg
│       ├── weather-storm.svg
│       └── weather-sunny.svg
├── css/
│   ├── responsive.css
│   └── style.css
├── js/
│   ├── app.js
│   ├── theme.js
│   └── weather.js
├── index.html
└── README.md


## 🚀 How to Run Locally

1. Clone or download this repository:

   git clone:  https://github.com/muhammadfarooq195/apple-store-ecommerce.git

2. Open the project folder and launch `index.html` directly in any modern web browser (or via VS Code Live Server).

## 🌐 Live Demo

- **Live Website:** [Apple Store E-Commerce](https://muhammadfarooq195.github.io/apple-store-ecommerce/)


## 👨‍💻 Author

**Muhammad Farooq**