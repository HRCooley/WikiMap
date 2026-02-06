(function () {
  const params = new URLSearchParams(window.location.search);
  const lat = params.get("lat");
  const lng = params.get("lng");
  const title = params.get("title") || "Location";

  if (!lat || !lng) {
    document.getElementById("title").textContent = "No coordinates found";
    return;
  }

  // Header title
  document.getElementById("title").textContent = title;

  // "Open in Google Maps" link
  const openLink = document.getElementById("open-link");
  openLink.href =
    `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

  // Embedded Google Map (free embed, no API key required)
  const mapFrame = document.getElementById("map");
  mapFrame.src =
    `https://maps.google.com/maps?q=${lat},${lng}&z=12&output=embed`;
})();
