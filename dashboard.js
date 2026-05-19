/* ═══════════════════════════════════════════════════════════════
   dashboard.js — DASHBOARD PAGE
═══════════════════════════════════════════════════════════════ */
let clockInterval = null;

(function initDashboard() {
  const s = loadSettings();
  applySettings(s);

  // Sync unit buttons from settings
  document.getElementById('btnC')?.classList.toggle('active', s.tempUnit === 'C');
  document.getElementById('btnF')?.classList.toggle('active', s.tempUnit === 'F');

  // Populate city chips
  const chips = document.getElementById('dashCityChips');
  if (chips) {
    chips.innerHTML = POPULAR_CITIES.map(c => `
      <button class="city-chip" onclick="selectChipCity('${c.name}')">
        ${c.name} <small>${c.country}</small>
      </button>`).join('');
  }

  // Load from storage and render
  loadWeatherFromStorage();
  if (currentWeather) {
    renderDashboard(currentWeather);
    applyWeatherTheme(currentWeather);
    startLiveClock();
  } else {
    // Try auto-detect if nothing cached
    if (s.autoDetect) getLocation();
    else if (s.defaultCity) geocodeAndFetch(s.defaultCity);
  }
})();

function selectChipCity(name) { geocodeAndFetch(name); }

function dashSearch() {
  const city = document.getElementById('dashSearchInput').value.trim();
  if (city) geocodeAndFetch(city);
}

/* Called by shared.js after fresh data loads */
function onPageWeatherLoaded() {
  if (currentWeather) {
    renderDashboard(currentWeather);
    applyWeatherTheme(currentWeather);
    startLiveClock();
  }
}

/* ── Dashboard Renderer ─────────────────────────────────── */
function renderDashboard(d) {
  const s = loadSettings();
  setText('mainCity',    d.city_name);
  setText('mainCountry', d.country_code || '');
  setText('mainTemp',    toDisplay(d.temp));
  setText('mainFeels',   toDisplay(d.app_temp));
  setText('mainDesc',    d.weather.description);
  setText('mainHigh',    toDisplay(d.high_temp));
  setText('mainLow',     toDisplay(d.low_temp));
  setText('mainHumidity', d.rh + '%');
  setText('mainWind',    windDisplay(d.wind_spd));

  document.getElementById('mainIconWrap').innerHTML =
    `<span style="font-size:5rem;line-height:1">${wmoEmoji(d.weather.code, d.is_day)}</span>`;

  // UV Index
  const uv    = d.uv || 0;
  const uvMax = d.uv_max || 0;
  const uvDisp = d.is_day ? uv : uvMax;
  setText('uvIndex', uvDisp.toFixed(1));
  setText('uvLabel',  d.is_day ? uvLabel(uv) : `Today's max: ${uvMax.toFixed(1)}`);
  document.getElementById('uvBar').style.width = Math.min((uvDisp / 11) * 100, 100) + '%';

  // Visibility
  setText('visValue', d.vis);

  // Pressure
  setText('pressValue', pressureDisplay(d.pres));
  const pUnit = { hpa:'hPa', inhg:'inHg', mmhg:'mmHg' }[s.pressureUnit] || 'hPa';
  setText('pressUnit', pUnit);

  // Sunrise / Sunset
  setText('sunriseVal', d.sunrise);
  setText('sunsetVal',  d.sunset);
  animateSunDot(d.sunrise, d.sunset);

  // AQI
  const aqi = d.aqi || 0;
  setText('aqiVal',      aqi);
  setText('aqiCategory', aqiLabel(aqi));
  animateAQIRing(aqi);

  // Wind compass
  setText('windDir',  windCardinal(d.wind_dir) + ' ' + d.wind_dir + '°');
  setText('windGust', windDisplay(d.wind_gust));
  document.getElementById('compassNeedleWrap').style.transform = `rotate(${d.wind_dir}deg)`;

  // Sync search input
  document.getElementById('dashSearchInput').value = d.city_name;

  // Re-apply visibility settings
  applySettings(s);
}

/* ── Animations ─────────────────────────────────────────── */
function animateAQIRing(aqi) {
  const circle = document.getElementById('aqiRingCircle');
  if (!circle) return;
  const pct   = Math.min(aqi / 200, 1);
  const color = aqi < 50 ? '#22c55e' : aqi < 100 ? '#f59e0b' : '#f43f5e';
  circle.style.stroke = color;
  setTimeout(() => {
    circle.style.transition = 'stroke-dashoffset 1s ease';
    circle.style.strokeDashoffset = 188.5 - pct * 188.5;
  }, 400);
}

function animateSunDot(sunrise, sunset) {
  const dot = document.getElementById('sunDot');
  if (!dot || !sunrise || !sunset) return;
  try {
    const now   = new Date();
    const rise  = parseHHMM(sunrise);
    const set   = parseHHMM(sunset);
    const total = set - rise;
    if (total <= 0) return;
    const pct = Math.max(0, Math.min(1, (now - rise) / total));
    const t = pct;
    const x = (1-t)*(1-t)*10 + 2*(1-t)*t*60 + t*t*110;
    const y = (1-t)*(1-t)*60 + 2*(1-t)*t*(-5) + t*t*60;
    dot.setAttribute('cx', x.toFixed(1));
    dot.setAttribute('cy', y.toFixed(1));
  } catch (_) {}
}

/* ── Live Clock ─────────────────────────────────────────── */
function startLiveClock() {
  clearInterval(clockInterval);
  updateClock();
  clockInterval = setInterval(updateClock, 1000);
}

function updateClock() {
  const tz  = currentWeather?.timezone || 'UTC';
  const now = new Date();
  const s   = loadSettings();
  const timeStr = now.toLocaleTimeString('en-US', {
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: s.timeFormat === '12h', timeZone: tz
  });
  const dateStr = now.toLocaleDateString('en-IN', {
    weekday:'long', year:'numeric', month:'long', day:'numeric', timeZone: tz
  });
  setText('mainTime',      timeStr);
  setText('mainDateSmall', dateStr);
  const tzAbbr = new Intl.DateTimeFormat('en', { timeZoneName:'short', timeZone: tz })
    .formatToParts(now).find(p => p.type === 'timeZoneName')?.value || '';
  setText('mainTimezone', tzAbbr);
}