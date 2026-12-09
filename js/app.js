// PAM REALTY 254 — homepage interactions
(() => {
  const menuButton = document.querySelector(".menu-toggle");
  const navigation = document.querySelector(".main-nav");

  if (menuButton && navigation) {
    menuButton.addEventListener("click", () => {
      const isOpen = navigation.classList.toggle("open");
      menuButton.setAttribute("aria-expanded", String(isOpen));
      menuButton.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
    });

    navigation.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", () => {
        navigation.classList.remove("open");
        menuButton.setAttribute("aria-expanded", "false");
        menuButton.setAttribute("aria-label", "Open navigation");
      });
    });
  }

  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  const searchForm = document.getElementById("propertySearch");
  const feedback = document.getElementById("searchFeedback");

  if (searchForm && feedback) {
    searchForm.addEventListener("submit", event => {
      event.preventDefault();
      const type = document.getElementById("searchType").value;
      const location = document.getElementById("searchLocation").value;
      const params = new URLSearchParams();

      if (type !== "all") params.set("type", type);
      if (location !== "all") params.set("location", location);

      // The catalogue page will consume these filters in the next development phase.
      feedback.textContent = "Your search preferences are ready. The property catalogue is being prepared.";
      const query = params.toString();
      if (query) {
        // Keep the search intent in the URL for the next page implementation.
        searchForm.dataset.searchQuery = query;
      }
    });
  }
})();

const catalogGrid = document.getElementById("catalogGrid");
const applyFilters = document.getElementById("applyFilters");
if (catalogGrid && applyFilters) {
  const params = new URLSearchParams(location.search);
  const type = document.getElementById("catalogType");
  const locationFilter = document.getElementById("catalogLocation");
  const requestedType = params.get("type");
  if (requestedType === "rent") type.value = "for-rent";
  else if (requestedType === "sale") type.value = "for-sale";
  else if (requestedType === "studio") type.value = "studio";
  else if (requestedType === "stay") type.value = "short-stay";
  if (params.get("location")) locationFilter.value = params.get("location");
  const filter = () => {
    let visible = 0;
    catalogGrid.querySelectorAll(".catalog-card").forEach(card => {
      const typeMatch = type.value === "all" || card.dataset.type === type.value;
      const locMatch = locationFilter.value === "all" || card.dataset.location === locationFilter.value;
      card.hidden = !(typeMatch && locMatch); if (!card.hidden) visible++;
    });
    let empty = catalogGrid.querySelector(".empty-state");
    if (!visible && !empty) { empty = document.createElement("div"); empty.className = "empty-state"; empty.textContent = "No sample listings match those filters. Try another selection or contact us for assistance."; catalogGrid.appendChild(empty); }
    if (visible && empty) empty.remove();
  };
  applyFilters.addEventListener("click", filter);
  if (requestedType || params.get("location")) filter();
}
const enquiryForm = document.getElementById("enquiryForm");
if (enquiryForm) {
  const requestedService = new URLSearchParams(location.search).get("service");
  const serviceSelect = document.getElementById("serviceSelect");
  if (requestedService && serviceSelect) { const option = [...serviceSelect.options].find(o => o.value.toLowerCase().replaceAll(" ", "-") === requestedService.toLowerCase()); if (option) serviceSelect.value = option.value; }
  enquiryForm.addEventListener("submit", e => { e.preventDefault(); const data = new FormData(enquiryForm); const message = `Pam Realty 254 enquiry\nName: ${data.get("name")}\nEmail: ${data.get("email")}\nPhone: ${data.get("phone")}\nInterest: ${data.get("service")}\nMessage: ${data.get("message")}`; const feedback = document.getElementById("formFeedback"); feedback.textContent = "Your enquiry details are ready. A live submission channel still needs to be connected before launch."; const url = `mailto:?subject=${encodeURIComponent("Pam Realty 254 enquiry")}&body=${encodeURIComponent(message)}`; const link = document.createElement("a"); link.href = url; link.textContent = "Open your email app to send this enquiry ↗"; link.className = "text-link"; feedback.appendChild(document.createElement("br")); feedback.appendChild(link); });
}
