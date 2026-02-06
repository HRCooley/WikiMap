(function () {
  "use strict";

  // Avoid running on non-article pages (Special:, Wikipedia:, etc.)
  const path = window.location.pathname;
  if (!path.startsWith("/wiki/") || path.includes(":")) return;

  // --------------- Coordinate extraction ---------------

  function getCoordinatesFromDOM() {
    // Method 1: hidden <span class="geo"> contains "lat; lng" in decimal
    const geoSpan = document.querySelector("span.geo");
    if (geoSpan) {
      const parts = geoSpan.textContent.split(";").map((s) => parseFloat(s.trim()));
      if (parts.length === 2 && isFinite(parts[0]) && isFinite(parts[1])) {
        return { lat: parts[0], lng: parts[1] };
      }
    }

    // Method 2: parse the GeoHack link inside #coordinates
    const geoLink = document.querySelector('#coordinates a[href*="geohack"]');
    if (geoLink) {
      const coords = parseGeoHackUrl(geoLink.href);
      if (coords) return coords;
    }

    return null;
  }

  function parseGeoHackUrl(url) {
    // Matches params=LAT_N_LNG_E  or  params=D_M_S_N_D_M_S_E  variants
    const m = url.match(/params=([^&]+)/);
    if (!m) return null;

    const raw = m[1].split("_");
    // Walk the tokens: collect numbers until we hit N/S, then numbers until E/W
    let latParts = [];
    let lngParts = [];
    let latSign = 1;
    let lngSign = 1;
    let phase = "lat"; // collecting lat numbers first

    for (const tok of raw) {
      if (tok === "N") { latSign = 1; phase = "lng"; }
      else if (tok === "S") { latSign = -1; phase = "lng"; }
      else if (tok === "E") { lngSign = 1; break; }
      else if (tok === "W") { lngSign = -1; break; }
      else {
        const n = parseFloat(tok);
        if (isFinite(n)) {
          if (phase === "lat") latParts.push(n);
          else lngParts.push(n);
        }
      }
    }

    if (latParts.length === 0 || lngParts.length === 0) return null;

    const toDec = (parts) => {
      let d = parts[0] || 0;
      let m = parts[1] || 0;
      let s = parts[2] || 0;
      return parts.length === 1 ? d : d + m / 60 + s / 3600;
    };

    return {
      lat: latSign * toDec(latParts),
      lng: lngSign * toDec(lngParts),
    };
  }

  async function getCoordinatesFromAPI(title) {
    try {
      const lang = window.location.hostname.split(".")[0]; // "en", "fr", etc.
      const apiUrl =
        `https://${lang}.wikipedia.org/w/api.php` +
        `?action=query&titles=${encodeURIComponent(title)}` +
        `&prop=coordinates&format=json&origin=*`;
      const res = await fetch(apiUrl);
      const data = await res.json();
      const pages = data.query.pages;
      const page = pages[Object.keys(pages)[0]];
      if (page && page.coordinates && page.coordinates.length) {
        return { lat: page.coordinates[0].lat, lng: page.coordinates[0].lon };
      }
    } catch (e) {
      console.warn("WikiMap: API lookup failed", e);
    }
    return null;
  }

  function getArticleTitle() {
    const heading = document.querySelector("#firstHeading");
    return heading
      ? heading.textContent.trim()
      : document.title.replace(/ - Wikipedia.*$/, "");
  }

  // --------------- Panel injection ---------------

  function injectPanel(lat, lng, title) {
    const container = document.createElement("div");
    container.id = "wikimap-container";

    // Toggle button (always visible)
    const toggle = document.createElement("button");
    toggle.id = "wikimap-toggle";
    toggle.setAttribute("aria-label", "Toggle WikiMap");
    toggle.innerHTML =
      '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2">' +
      '<path d="M1 6v16l7-4 8 4 7-4V2l-7 4-8-4-7 4z"/>' +
      '<path d="M8 2v16"/><path d="M16 6v16"/>' +
      "</svg>";

    // Iframe pointing to extension page (bypasses Wikipedia CSP)
    const iframe = document.createElement("iframe");
    iframe.id = "wikimap-frame";
    iframe.src =
      browser.runtime.getURL("panel.html") +
      `?lat=${lat}&lng=${lng}&title=${encodeURIComponent(title)}`;

    container.appendChild(toggle);
    container.appendChild(iframe);
    document.body.appendChild(container);

    let visible = true;
    toggle.addEventListener("click", () => {
      visible = !visible;
      iframe.style.display = visible ? "block" : "none";
      container.classList.toggle("wikimap-collapsed", !visible);
    });
  }

  // --------------- Init ---------------

  async function init() {
    const title = getArticleTitle();

    let coords = getCoordinatesFromDOM();
    if (!coords) {
      coords = await getCoordinatesFromAPI(title);
    }
    if (coords) {
      injectPanel(coords.lat, coords.lng, title);
    }
  }

  init();
})();
