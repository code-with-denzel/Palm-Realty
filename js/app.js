
// PAM REALTY — Main website functionality
(() => {

  // --------------------------------------------------
  // MOBILE NAVIGATION
  // --------------------------------------------------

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

  // --------------------------------------------------
  // FOOTER YEAR
  // --------------------------------------------------

  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();

  // --------------------------------------------------
  // SHARED PROPERTY HELPERS
  // --------------------------------------------------

  const typeMap = {
    bnb: "short-stay",
    short_stay: "short-stay",
    studio: "studio",
    rental: "for-rent",
    for_rent: "for-rent",
    sale: "for-sale",
    for_sale: "for-sale"
  };

  // Format property prices consistently across the website.
  const formatPrice = property => {
    if (property.price == null || property.price_period === "on_request") {
      return "Enquire for details";
    }

    const amount = new Intl.NumberFormat("en-KE").format(property.price);

    const periods = {
      per_night: " / night",
      night: " / night",
      per_month: " / month",
      month: " / month",
      total: "",
      fixed: ""
    };

    return `KES ${amount}${periods[property.price_period] ?? ""}`;
  };

  // --------------------------------------------------
  // HOMEPAGE PROPERTY SEARCH
  // --------------------------------------------------

  const searchForm = document.getElementById("propertySearch");

  if (searchForm) {
    searchForm.addEventListener("submit", event => {
      event.preventDefault();

      const type = document.getElementById("searchType")?.value;
      const location = document.getElementById("searchLocation")?.value;
      const params = new URLSearchParams();

      if (type && type !== "all") params.set("type", type);
      if (location && location !== "all") params.set("location", location);

      window.location.href = `properties.html${params.toString() ? "?" + params : ""}`;
    });
  }

  // --------------------------------------------------
  // PROPERTY CATALOGUE
  // --------------------------------------------------

  const catalogGrid = document.getElementById("catalogGrid");
  const applyFilters = document.getElementById("applyFilters");

  if (catalogGrid) {
    const typeFilter = document.getElementById("catalogType");
    const locationFilter = document.getElementById("catalogLocation");

    const sampleCards = [...catalogGrid.querySelectorAll(".catalog-card")];
    let liveProperties = [];

    // Display matching sample and Supabase properties.
    const renderLiveProperties = () => {
      const selectedType = typeFilter?.value || "all";
      const selectedLocation = locationFilter?.value || "all";

      sampleCards.forEach(card => {
        const typeMatch = selectedType === "all" ||
          card.dataset.type === selectedType;

        const locationMatch = selectedLocation === "all" ||
          (card.dataset.location || "").includes(selectedLocation);

        card.hidden = !(typeMatch && locationMatch);
      });

      const liveMatches = liveProperties.filter(property => {
        const propertyType =
          typeMap[String(property.property_type || "").toLowerCase()] || "";

        const propertyLocation = String(property.location || "").toLowerCase();

        return (
          (selectedType === "all" || propertyType === selectedType) &&
          (selectedLocation === "all" || propertyLocation.includes(selectedLocation))
        );
      });

      catalogGrid.querySelectorAll(".live-property-card").forEach(card => card.remove());

      liveMatches.forEach(property => {
        const image = property.property_images?.[0]?.image_url;

        const card = document.createElement("article");
        card.className = "catalog-card live-property-card";

        const imageLink = document.createElement("a");
        imageLink.href = `property-details.html?slug=${encodeURIComponent(property.slug || "")}`;

        if (image) {
          const photo = document.createElement("img");
          photo.src = image;
          photo.alt = property.property_images?.[0]?.alt_text || property.title || "Property";
          photo.loading = "lazy";
          imageLink.appendChild(photo);
        }

        const body = document.createElement("div");
        body.className = "card-body";

        const tag = document.createElement("span");
        tag.className = "property-tag";
        tag.textContent = (typeMap[String(property.property_type || "").toLowerCase()] || "property")
          .replace("-", " ").toUpperCase();

        const heading = document.createElement("h3");
        heading.textContent = property.title || "Property";

        const details = document.createElement("p");
        details.textContent = [
          property.location,
          property.bedrooms ? `${property.bedrooms} bedrooms` : null,
          property.bathrooms ? `${property.bathrooms} bathrooms` : null
        ].filter(Boolean).join(" · ");

        const bottom = document.createElement("div");
        bottom.className = "property-bottom";

        const price = document.createElement("span");
        price.className = "price";
        price.textContent = formatPrice(property);

        const link = document.createElement("a");
        link.href = imageLink.href;
        link.textContent = "↗";
        link.setAttribute("aria-label", `View ${property.title}`);

        bottom.append(price, link);
        body.append(tag, heading, details, bottom);
        card.append(imageLink, body);
        catalogGrid.appendChild(card);
      });

      // Show a message when no properties match the filters.
      const empty = catalogGrid.querySelector(".empty-state");
      const hasResults = sampleCards.some(card => !card.hidden) || liveMatches.length > 0;

      if (!hasResults && !empty) {
        const message = document.createElement("div");
        message.className = "empty-state";
        message.textContent = "No properties match those filters. Please try another selection.";
        catalogGrid.appendChild(message);
      } else if (hasResults && empty) {
        empty.remove();
      }
    };

    // Fetch published properties and their images.
    const loadProperties = async () => {
      if (!window.supabaseClient) {
        console.error("Supabase client not found.");
        return;
      }

      const { data, error } = await window.supabaseClient
        .from("properties")
        .select(`
          *,
          property_images (
            image_url,
            alt_text,
            display_order
          )
        `)
        .eq("status", "published")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Property loading failed:", error);
        return;
      }

      liveProperties = (data || []).map(property => ({
        ...property,
        property_images: (property.property_images || []).sort(
          (a, b) => (a.display_order || 0) - (b.display_order || 0)
        )
      }));

      // Apply filters passed from the homepage.
      const params = new URLSearchParams(window.location.search);
      const requestedType = params.get("type");
      const requestedLocation = params.get("location");

      if (typeFilter && requestedType) {
        const requestedTypes = {
          rent: "for-rent",
          sale: "for-sale",
          studio: "studio",
          stay: "short-stay",
          bnb: "short-stay"
        };

        typeFilter.value = requestedTypes[requestedType] || requestedType;
      }

      if (locationFilter && requestedLocation) {
        locationFilter.value = requestedLocation.toLowerCase();
      }

      renderLiveProperties();
    };

    applyFilters?.addEventListener("click", renderLiveProperties);
    loadProperties();
  }

  // --------------------------------------------------
  // INDIVIDUAL PROPERTY DETAILS
  // --------------------------------------------------

  const detailsContainer = document.getElementById("propertyDetails");

  if (detailsContainer) {
    const showError = message => {
      detailsContainer.hidden = true;

      const errorBox = document.getElementById("detailMessage");

      if (errorBox) {
        errorBox.hidden = false;
        errorBox.querySelector("p").textContent = message;
      }
    };

    // Load the property identified by its URL slug.
    const loadPropertyDetails = async () => {
      const slug = new URLSearchParams(window.location.search).get("slug");

      if (!slug) {
        showError("No property was selected. Please browse our available properties.");
        return;
      }

      if (!window.supabaseClient) {
        showError("The property service is currently unavailable.");
        return;
      }

      const { data: property, error } = await window.supabaseClient
        .from("properties")
        .select(`
          *,
          property_images (
            image_url,
            alt_text,
            display_order
          )
        `)
        .eq("slug", slug)
        .eq("status", "published")
        .maybeSingle();

      if (error) {
        console.error("Property details loading failed:", error);
        showError("We couldn't load this property. Please try again later.");
        return;
      }

      if (!property) {
        showError("This property is unavailable or may have been removed.");
        return;
      }

      // Sort uploaded images into their display order.
      const images = (property.property_images || []).sort(
        (a, b) => (a.display_order || 0) - (b.display_order || 0)
      );

      const mainImage = document.getElementById("detailMainImage");

      if (images.length && mainImage) {
        mainImage.src = images[0].image_url;
        mainImage.alt = images[0].alt_text || property.title;
      } else if (mainImage) {
        mainImage.hidden = true;
      }

      // Populate the property information.
      document.getElementById("detailTitle").textContent = property.title || "Property";
      document.getElementById("panelTitle").textContent = property.title || "Property";

      document.getElementById("detailDescription").textContent =
        property.description || "Contact Pam Realty for more information.";

      document.getElementById("detailLocation").textContent =
        [property.location, property.address].filter(Boolean).join(" · ");

      const propertyType =
        typeMap[String(property.property_type || "").toLowerCase()] || "property";

      document.getElementById("detailType").textContent =
        propertyType.replace("-", " ").toUpperCase();

      document.getElementById("detailSpecifications").textContent = [
        property.bedrooms ? `${property.bedrooms} bedrooms` : null,
        property.bathrooms ? `${property.bathrooms} bathrooms` : null,
        property.guests ? `${property.guests} guests` : null
      ].filter(Boolean).join(" · ") || "Contact us for property specifications.";

      document.getElementById("detailPrice").textContent = formatPrice(property);

      // Display amenities whether stored as an array or text.
      const amenities = document.getElementById("detailAmenities");

      const amenityList = Array.isArray(property.amenities)
        ? property.amenities
        : typeof property.amenities === "string"
          ? property.amenities.split(",").map(item => item.trim()).filter(Boolean)
          : [];

      amenities.textContent = amenityList.length
        ? amenityList.join(" · ")
        : "Contact us for information about available amenities.";

      // Display the remaining gallery images.
      const gallery = document.getElementById("detailGallery");
      gallery.replaceChildren();

      images.slice(1).forEach(image => {
        const photo = document.createElement("img");
        photo.src = image.image_url;
        photo.alt = image.alt_text || property.title || "Property image";
        photo.loading = "lazy";
        gallery.appendChild(photo);
      });

      // Pass the selected property name to the enquiry page.
      const enquiryLink = document.getElementById("propertyEnquiry");
      enquiryLink.href = `contact.html?property=${encodeURIComponent(property.title || "")}`;

      document.title = `${property.title || "Property details"} | Pam Realty`;
    };

    loadPropertyDetails();
  }

  // --------------------------------------------------
  // CUSTOMER BOOKING SYSTEM
  // --------------------------------------------------

  const bookingForm = document.getElementById("bookingForm");

  if (bookingForm) {
    const propertySelect = document.getElementById("bookingProperty");
    const checkInInput = document.getElementById("checkIn");
    const checkOutInput = document.getElementById("checkOut");
    const guestCountInput = document.getElementById("guestCount");
    const bookingTotal = document.getElementById("bookingTotal");
    const bookingFeedback = document.getElementById("bookingFeedback");
    const bookingSubmit = document.getElementById("bookingSubmit");

    let bookingProperties = [];

    // Use local dates to prevent timezone-related date errors.
    const getLocalDate = date => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const day = String(date.getDate()).padStart(2, "0");

      return `${year}-${month}-${day}`;
    };

    // Set today's date as the earliest possible check-in.
    const today = getLocalDate(new Date());
    checkInInput.min = today;
    checkOutInput.min = today;

    // Calculate the number of nights between two dates.
    const getNights = () => {
      if (!checkInInput.value || !checkOutInput.value) return 0;

      const start = new Date(`${checkInInput.value}T00:00:00`);
      const end = new Date(`${checkOutInput.value}T00:00:00`);

      return Math.round((end - start) / 86400000);
    };

    // Find the currently selected property.
    const getSelectedProperty = () => {
      return bookingProperties.find(property =>
        property.id === propertySelect.value
      );
    };

    // Calculate and display the estimated booking amount.
    const updateBookingTotal = () => {
      const property = getSelectedProperty();
      const nights = getNights();

      if (!property) {
        bookingTotal.textContent = "Select a property and dates";
        return;
      }

      if (nights <= 0) {
        bookingTotal.textContent = "Select valid dates";
        return;
      }

      const price = Number(property.price || 0);
      let total = 0;

      switch (property.price_period) {
        case "night":
        case "per_night":
          total = price * nights;
          break;

        case "month":
        case "per_month":
          total = price * (nights / 30);
          break;

        case "fixed":
        case "total":
          total = price;
          break;

        case "on_request":
        default:
          bookingTotal.textContent = "Price to be confirmed";
          return;
      }

      bookingTotal.textContent = `KES ${new Intl.NumberFormat("en-KE", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }).format(total)}`;
    };

    // Keep check-out at least one day after check-in.
    checkInInput.addEventListener("change", () => {
      if (checkInInput.value) {
        const nextDay = new Date(`${checkInInput.value}T00:00:00`);
        nextDay.setDate(nextDay.getDate() + 1);

        checkOutInput.min = getLocalDate(nextDay);

        if (checkOutInput.value && getNights() <= 0) {
          checkOutInput.value = "";
        }
      }

      updateBookingTotal();
    });

    checkOutInput.addEventListener("change", updateBookingTotal);
    propertySelect.addEventListener("change", updateBookingTotal);

    // Load published bookable properties into the dropdown.
    const loadBookingProperties = async () => {
      if (!window.supabaseClient) {
        propertySelect.innerHTML = '<option value="">Booking service unavailable</option>';
        return;
      }

      const { data, error } = await window.supabaseClient
        .from("properties")
        .select("id,title,slug,location,property_type,price,price_period,guests")
        .eq("status", "published")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("Booking properties failed to load:", error);
        propertySelect.innerHTML = '<option value="">Could not load properties</option>';
        return;
      }

      // Properties for sale are not available for stay bookings.
      bookingProperties = (data || []).filter(property => {
        const type = String(property.property_type || "").toLowerCase();
        return !["sale", "for_sale"].includes(type);
      });

      propertySelect.innerHTML = '<option value="">Choose a property</option>';

      bookingProperties.forEach(property => {
        const option = document.createElement("option");
        option.value = property.id;
        option.textContent = `${property.title} — ${property.location || "Kenya"}`;
        propertySelect.appendChild(option);
      });

      // Allow a property to be preselected through the booking URL.
      const params = new URLSearchParams(window.location.search);
      const requestedId = params.get("property_id");
      const requestedSlug = params.get("slug");

      const requestedProperty = bookingProperties.find(property =>
        (requestedId && property.id === requestedId) ||
        (requestedSlug && property.slug === requestedSlug)
      );

      if (requestedProperty) {
        propertySelect.value = requestedProperty.id;
      }

      updateBookingTotal();
    };

    // Submit a pending booking request to Supabase.
    bookingForm.addEventListener("submit", async event => {
      event.preventDefault();

      bookingFeedback.textContent = "";

      const property = getSelectedProperty();
      const nights = getNights();
      const guests = Number(guestCountInput.value);

      if (!property) {
        bookingFeedback.textContent = "Please select a property.";
        return;
      }

      if (nights <= 0) {
        bookingFeedback.textContent = "Please select valid check-in and check-out dates.";
        return;
      }

      if (!Number.isInteger(guests) || guests < 1) {
        bookingFeedback.textContent = "Please enter a valid number of guests.";
        return;
      }

      if (property.guests > 0 && guests > property.guests) {
        bookingFeedback.textContent = `This property accommodates a maximum of ${property.guests} guests.`;
        return;
      }

      // Calculate the amount saved with the booking.
      const price = Number(property.price || 0);
      let totalAmount = 0;

      switch (property.price_period) {
        case "night":
        case "per_night":
          totalAmount = price * nights;
          break;

        case "month":
        case "per_month":
          totalAmount = price * (nights / 30);
          break;

        case "fixed":
        case "total":
          totalAmount = price;
          break;

        default:
          totalAmount = 0;
      }

      if (!window.supabaseClient) {
        bookingFeedback.textContent = "The booking service is unavailable.";
        return;
      }

      bookingSubmit.disabled = true;
      bookingSubmit.textContent = "Checking availability...";

      try {
        // Check availability through the database function.
        const { data: available, error: availabilityError } =
          await window.supabaseClient.rpc("check_booking_availability", {
            p_property_id: property.id,
            p_check_in: checkInInput.value,
            p_check_out: checkOutInput.value
          });

        if (availabilityError) {
          console.error("Availability check failed:", availabilityError);
          bookingFeedback.textContent =
            "We couldn't verify availability right now. Please try again.";
          return;
        }

        if (available !== true) {
          bookingFeedback.textContent =
            "Those dates are already reserved. Please choose different dates.";
          return;
        }

        const booking = {
          property_id: property.id,
          guest_name: document.getElementById("guestName").value.trim(),
          guest_email: document.getElementById("guestEmail").value.trim(),
          guest_phone: document.getElementById("guestPhone").value.trim(),
          check_in: checkInInput.value,
          check_out: checkOutInput.value,
          guests,
          total_amount: Number(totalAmount.toFixed(2)),
          booking_status: "pending"
        };

        bookingSubmit.textContent = "Submitting...";

        const { error } = await window.supabaseClient
          .from("bookings")
          .insert(booking);

        if (error) {
          console.error("Booking submission failed:", error);

          // The database trigger also catches simultaneous booking attempts.
          if (
            error.message?.includes("already reserved") ||
            error.message?.includes("overlap")
          ) {
            bookingFeedback.textContent =
              "Sorry, those dates have just been reserved. Please choose different dates.";
          } else {
            bookingFeedback.textContent =
              "We couldn't submit your booking. Please try again.";
          }

          return;
        }

        // A successful submission is a request, not a confirmed reservation.
        bookingForm.reset();
        checkInInput.min = getLocalDate(new Date());
        checkOutInput.min = getLocalDate(new Date());
        bookingTotal.textContent = "Select a property and dates";

        bookingFeedback.textContent =
          "Your booking request has been received. Pam Realty will contact you to confirm availability.";

      } finally {
        bookingSubmit.disabled = false;
        bookingSubmit.textContent = "Submit booking request ↗";
      }
    });

    loadBookingProperties();
  }

  // --------------------------------------------------
  // CUSTOMER ENQUIRY FORM
  // --------------------------------------------------

  const enquiryForm = document.getElementById("enquiryForm");

  if (enquiryForm) {
    const requestedService = new URLSearchParams(window.location.search).get("service");
    const serviceSelect = document.getElementById("serviceSelect");

    // Preselect a service when the enquiry page receives one in its URL.
    if (requestedService && serviceSelect) {
      const option = [...serviceSelect.options].find(option =>
        option.textContent.trim().toLowerCase() === requestedService.trim().toLowerCase() ||
        option.value.toLowerCase().replaceAll(" ", "-") === requestedService.toLowerCase()
      );

      if (option) serviceSelect.value = option.value;
    }

    enquiryForm.addEventListener("submit", async event => {
      event.preventDefault();

      const feedback = document.getElementById("formFeedback");
      const submitButton = enquiryForm.querySelector('button[type="submit"]');
      const data = new FormData(enquiryForm);

      const service = String(data.get("service") || "General enquiry");

      const enquiryTypes = {
        "Short stay / BnB": "rental",
        "Studio": "rental",
        "Long-term rental": "rental",
        "Property for sale": "sale",
        "Interior design": "interior_design",
        "Property management": "property_management"
      };

      const enquiryType = enquiryTypes[service] || "general";
      const propertyName = new URLSearchParams(window.location.search).get("property");

      const message = [
        propertyName ? `Property: ${propertyName}` : null,
        `Service requested: ${service}`,
        String(data.get("message") || "").trim()
      ].filter(Boolean).join("\n\n");

      if (!window.supabaseClient) {
        feedback.textContent = "The enquiry service is unavailable right now.";
        return;
      }

      submitButton.disabled = true;
      feedback.textContent = "Submitting your enquiry...";

      const { error } = await window.supabaseClient
        .from("enquiries")
        .insert({
          full_name: String(data.get("name") || "").trim(),
          email: String(data.get("email") || "").trim(),
          phone: String(data.get("phone") || "").trim() || null,
          enquiry_type: enquiryType,
          message,
          status: "new"
        });

      submitButton.disabled = false;

      if (error) {
        console.error("Enquiry submission failed:", error);
        feedback.textContent = "We couldn't submit your enquiry. Please try again.";
        return;
      }

      enquiryForm.reset();
      feedback.textContent = "Thank you. Your enquiry has been received.";
    });
  }

})();
