// PAM REALTY — homepage interactions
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
  if (requestedService && serviceSelect) { const option = [...serviceSelect.options].find(o => o.textContent.trim().toLowerCase() === requestedService.trim().toLowerCase() || o.value.toLowerCase().replaceAll(" ", "-") === requestedService.toLowerCase()); if (option) serviceSelect.value = option.value; }
  enquiryForm.addEventListener("submit", async e => {
    e.preventDefault();
    const feedback = document.getElementById("formFeedback");
    const submitButton = enquiryForm.querySelector('button[type="submit"]');
    const data = new FormData(enquiryForm);
    const service = String(data.get("service") || "General enquiry");
    const typeMap = {
      "Short stay / BnB": "rental",
      "Studio": "rental",
      "Long-term rental": "rental",
      "Property for sale": "sale",
      "Interior design": "interior_design",
      "Property management": "property_management"
    };
    // Travel services are temporarily stored as general enquiries; the exact service is
    // preserved in the message until the database's enquiry categories are expanded.
    const enquiryType = typeMap[service] || "general";
    const message = `Service requested: ${service}\n\n${String(data.get("message") || "").trim()}`;
    if (!window.supabaseClient) {
      feedback.textContent = "The enquiry service is unavailable right now. Please try again later.";
      return;
    }
    submitButton.disabled = true;
    feedback.textContent = "Submitting your enquiry…";
    const { error } = await window.supabaseClient.from("enquiries").insert({
      full_name: String(data.get("name") || "").trim(),
      email: String(data.get("email") || "").trim(),
      phone: String(data.get("phone") || "").trim() || null,
      enquiry_type: enquiryType,
      message,
      status: "new"
    });
    submitButton.disabled = false;
    if (error) {
      console.error("Pam Realty enquiry submission failed:", error);
      feedback.textContent = "We couldn't submit your enquiry. Please check your details and try again.";
      return;
    }
    enquiryForm.reset();
    feedback.textContent = "Thank you. Your enquiry has been received. The Pam Realty team will follow up to confirm the next steps.";
  });
}
