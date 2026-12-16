/* PAM REALTY — shared public-site interactions */
(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const client = window.supabaseClient || null;

  // Shared navigation and footer behaviour.
  const menuButton = $('.menu-toggle');
  const navigation = $('.main-nav');
  if (menuButton && navigation) {
    menuButton.addEventListener('click', () => {
      const isOpen = navigation.classList.toggle('open');
      menuButton.setAttribute('aria-expanded', String(isOpen));
      menuButton.setAttribute('aria-label', isOpen ? 'Close navigation' : 'Open navigation');
    });
    $$('a', navigation).forEach(link => link.addEventListener('click', () => {
      navigation.classList.remove('open');
      menuButton.setAttribute('aria-expanded', 'false');
      menuButton.setAttribute('aria-label', 'Open navigation');
    }));
  }

  const year = $('#year');
  if (year) year.textContent = new Date().getFullYear();

  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));

  const safeImageUrl = value => {
    if (!value) return '';
    try {
      const url = new URL(value, window.location.href);
      return url.protocol === 'https:' ? url.href : '';
    } catch {
      return '';
    }
  };

  const propertyTypeLabels = {
    bnb: 'Short stay',
    studio: 'Studio',
    rental: 'For rent',
    sale: 'For sale'
  };

  const propertyTypeFromQuery = {
    stay: 'bnb',
    'short-stay': 'bnb',
    rent: 'rental',
    'for-rent': 'rental',
    sale: 'sale',
    'for-sale': 'sale',
    studio: 'studio'
  };

  const propertyTypeForFilter = {
    bnb: 'short-stay',
    studio: 'studio',
    rental: 'for-rent',
    sale: 'for-sale'
  };

  function formatMoney(value, currency = 'KES') {
    if (value === null || value === undefined || value === '') return 'Price on request';
    const amount = Number(value);
    if (!Number.isFinite(amount)) return 'Price on request';
    return new Intl.NumberFormat('en-KE', {
      style: 'currency', currency, maximumFractionDigits: 0
    }).format(amount);
  }

  function formatPricePeriod(period) {
    return ({ per_night: ' / night', per_month: ' / month', total: '', on_request: '' })[period] ?? '';
  }

  function propertyLocationMatches(propertyLocation, selectedLocation) {
    if (!selectedLocation || selectedLocation === 'all') return true;
    const location = String(propertyLocation || '').toLowerCase();
    if (selectedLocation === 'other') return !['nairobi', 'kiambu', 'ruiru'].some(term => location.includes(term));
    return location.includes(selectedLocation.toLowerCase());
  }

  function propertyCard(property, imageUrl) {
    const image = safeImageUrl(imageUrl);
    const type = propertyTypeLabels[property.property_type] || 'Property';
    const bedrooms = Number.isFinite(Number(property.bedrooms)) && property.bedrooms !== null
      ? `${property.bedrooms} bedroom${Number(property.bedrooms) === 1 ? '' : 's'}` : '';
    const details = [bedrooms, property.guests ? `${property.guests} guests` : '', property.address ? property.address : '']
      .filter(Boolean).slice(0, 2).join(' · ');
    const slug = encodeURIComponent(property.slug || property.id);
    return `<article class="catalog-card" data-type="${escapeHtml(propertyTypeForFilter[property.property_type] || '')}">
      <a href="property-details.html?slug=${slug}" aria-label="View ${escapeHtml(property.title)}">
        ${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(property.title)}" loading="lazy">` : '<div class="catalog-image-placeholder" aria-hidden="true"></div>'}
      </a>
      <div class="card-body"><span class="property-tag">${escapeHtml(type)}</span>
        <h3>${escapeHtml(property.title)}</h3>
        <p>${escapeHtml(property.location || 'Location available on request')}${details ? ` · ${escapeHtml(details)}` : ''}</p>
        <div class="property-bottom"><span class="price">${escapeHtml(formatMoney(property.price))}${escapeHtml(formatPricePeriod(property.price_period))}</span>
          <a href="property-details.html?slug=${slug}" aria-label="View property details">↗</a></div>
      </div>
    </article>`;
  }

  // Homepage search transfers the selected filters to the live catalogue.
  const searchForm = $('#propertySearch');
  if (searchForm) {
    searchForm.addEventListener('submit', event => {
      event.preventDefault();
      const type = $('#searchType')?.value || 'all';
      const location = $('#searchLocation')?.value || 'all';
      const params = new URLSearchParams();
      if (type !== 'all') params.set('type', type);
      if (location !== 'all') params.set('location', location);
      window.location.href = `properties.html${params.size ? `?${params.toString()}` : ''}`;
    });
  }

  // Public property catalogue: only published records are requested from Supabase.
  const catalogGrid = $('#catalogGrid');
  if (catalogGrid) {
    const typeFilter = $('#catalogType');
    const locationFilter = $('#catalogLocation');
    const applyButton = $('#applyFilters');
    const params = new URLSearchParams(window.location.search);
    const requestedType = propertyTypeFromQuery[params.get('type') || ''];
    if (requestedType && typeFilter) typeFilter.value = propertyTypeForFilter[requestedType] || 'all';
    if (locationFilter && params.has('location')) {
      const location = params.get('location').toLowerCase();
      const option = [...locationFilter.options].find(item => item.value === location);
      if (option) locationFilter.value = option.value;
      else if (['nairobi', 'kiambu', 'ruiru', 'other'].includes(location)) {
        if (![...locationFilter.options].some(item => item.value === location)) {
          const newOption = document.createElement('option');
          newOption.value = location;
          newOption.textContent = location.charAt(0).toUpperCase() + location.slice(1);
          locationFilter.appendChild(newOption);
        }
        locationFilter.value = location;
      }
    }

    let liveProperties = [];
    let liveImages = {};

    const renderCatalog = () => {
      const type = typeFilter?.value || 'all';
      const location = locationFilter?.value || 'all';
      const rows = liveProperties.filter(property =>
        (type === 'all' || propertyTypeForFilter[property.property_type] === type) &&
        propertyLocationMatches(property.location, location)
      );
      catalogGrid.innerHTML = rows.length
        ? rows.map(property => propertyCard(property, liveImages[property.id]?.[0]?.image_url)).join('')
        : '<div class="empty-state">No published properties match those filters. Please contact Pam Realty for assistance.</div>';
    };

    async function loadCatalog() {
      if (!client) {
        catalogGrid.innerHTML = '<div class="empty-state">The property catalogue is temporarily unavailable. Please try again later.</div>';
        return;
      }
      catalogGrid.innerHTML = '<div class="empty-state" role="status">Loading available properties…</div>';
      try {
        const { data, error } = await client.from('properties')
          .select('id,title,slug,property_type,description,location,address,price,price_period,bedrooms,bathrooms,guests,amenities,featured,status,created_at')
          .eq('status', 'published')
          .order('featured', { ascending: false })
          .order('created_at', { ascending: false });
        if (error) throw error;
        liveProperties = data || [];

        const ids = liveProperties.map(item => item.id);
        if (ids.length) {
          const { data: images, error: imageError } = await client.from('property_images')
            .select('id,property_id,image_url,alt_text,display_order')
            .in('property_id', ids)
            .order('display_order', { ascending: true });
          if (!imageError) {
            liveImages = {};
            (images || []).forEach(image => (liveImages[image.property_id] ||= []).push(image));
          }
        }
        renderCatalog();
      } catch (error) {
        console.error('Pam Realty catalogue load failed:', error);
        catalogGrid.innerHTML = '<div class="empty-state">We could not load properties right now. Please refresh or contact Pam Realty.</div>';
      }
    }

    applyButton?.addEventListener('click', renderCatalog);
    typeFilter?.addEventListener('change', renderCatalog);
    locationFilter?.addEventListener('change', renderCatalog);
    loadCatalog();
  }

  // Homepage featured properties are live published records, not demonstration cards.
  const featuredGrid = $('#featuredProperties');
  if (featuredGrid) {
    async function loadFeaturedProperties() {
      if (!client) {
        featuredGrid.innerHTML = '<div class="empty-state">Featured properties are temporarily unavailable. Please visit the catalogue or contact Pam Realty.</div>';
        return;
      }
      try {
        const { data, error } = await client.from('properties')
          .select('id,title,slug,property_type,location,price,price_period,bedrooms,featured,status')
          .eq('status', 'published')
          .order('featured', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(3);
        if (error) throw error;
        const properties = data || [];
        if (!properties.length) {
          featuredGrid.innerHTML = '<div class="empty-state">There are no published properties yet. Contact Pam Realty to discuss your requirements.</div>';
          return;
        }
        const ids = properties.map(item => item.id);
        const { data: images, error: imageError } = await client.from('property_images')
          .select('property_id,image_url,alt_text,display_order')
          .in('property_id', ids)
          .order('display_order', { ascending: true });
        if (imageError) console.warn('Pam Realty featured images could not be loaded:', imageError);
        const imageMap = {};
        (images || []).forEach(image => (imageMap[image.property_id] ||= []).push(image));
        featuredGrid.innerHTML = properties.map((property, index) => {
          const image = safeImageUrl(imageMap[property.id]?.[0]?.image_url);
          const type = propertyTypeLabels[property.property_type] || 'Property';
          const detail = property.bedrooms !== null && property.bedrooms !== undefined
            ? `${property.bedrooms} bedroom${Number(property.bedrooms) === 1 ? '' : 's'}` : type;
          const slug = encodeURIComponent(property.slug || property.id);
          return `<article class="property-card">
            <a class="property-image" href="property-details.html?slug=${slug}">${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(property.title)}" loading="lazy">` : '<span class="catalog-image-placeholder" aria-hidden="true"></span>'}<span class="property-tag">${escapeHtml(type)}</span></a>
            <div class="property-meta"><span>${escapeHtml(property.location || 'Location on request')}</span><span>0${index + 1} / 0${properties.length}</span></div>
            <h3>${escapeHtml(property.title)}</h3><p class="property-detail">${escapeHtml(detail)}</p>
            <div class="property-bottom"><span class="price">${escapeHtml(formatMoney(property.price))}${escapeHtml(formatPricePeriod(property.price_period))}</span><a href="property-details.html?slug=${slug}" aria-label="View ${escapeHtml(property.title)}">↗</a></div>
          </article>`;
        }).join('');
      } catch (error) {
        console.error('Pam Realty featured properties could not be loaded:', error);
        featuredGrid.innerHTML = '<div class="empty-state">Featured properties could not be loaded. Please visit the catalogue or contact Pam Realty.</div>';
      }
    }
    loadFeaturedProperties();
  }

  // Property detail page is resolved by the public slug, never by a hardcoded sample.
  const detailRoot = $('#propertyDetail');
  if (detailRoot) {
    async function loadPropertyDetail() {
      const slug = new URLSearchParams(window.location.search).get('slug');
      if (!slug || !client) {
        detailRoot.innerHTML = '<div class="empty-state">Choose a property from the catalogue to view its details.</div>';
        return;
      }
      detailRoot.innerHTML = '<div class="empty-state" role="status">Loading property details…</div>';
      try {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(slug);
        let propertyQuery = client.from('properties')
          .select('id,title,slug,property_type,description,location,address,price,price_period,bedrooms,bathrooms,guests,amenities,status')
          .eq('status', 'published');
        propertyQuery = isUuid ? propertyQuery.eq('id', slug) : propertyQuery.eq('slug', slug);
        const { data: property, error } = await propertyQuery.single();
        if (error) throw error;
        const { data: images, error: imageError } = await client.from('property_images')
          .select('id,image_url,alt_text,display_order')
          .eq('property_id', property.id)
          .order('display_order', { ascending: true });
        if (imageError) console.warn('Pam Realty property images could not be loaded:', imageError);
        const gallery = (images || []).filter(item => safeImageUrl(item.image_url));
        const mainImage = gallery[0]?.image_url;
        const amenities = Array.isArray(property.amenities) ? property.amenities : [];
        const facts = [
          property.bedrooms !== null && property.bedrooms !== undefined ? `${property.bedrooms} bedroom${Number(property.bedrooms) === 1 ? '' : 's'}` : '',
          property.bathrooms !== null && property.bathrooms !== undefined ? `${property.bathrooms} bathroom${Number(property.bathrooms) === 1 ? '' : 's'}` : '',
          property.guests ? `${property.guests} guests` : ''
        ].filter(Boolean);
        const service = property.property_type === 'sale' ? 'Property for sale' : property.property_type === 'rental' ? 'Long-term rental' : property.property_type === 'studio' ? 'Studio' : 'Short stay / BnB';
        const enquiryUrl = `contact.html?service=${encodeURIComponent(service)}&property=${encodeURIComponent(property.title)}`;
        detailRoot.innerHTML = `<div class="detail-layout">
          <div class="detail-main">
            ${mainImage ? `<img class="detail-hero-image" src="${escapeHtml(safeImageUrl(mainImage))}" alt="${escapeHtml(gallery[0].alt_text || property.title)}">` : '<div class="catalog-image-placeholder detail-hero-placeholder"></div>'}
            <p class="eyebrow" style="margin-top:28px">PROPERTY OVERVIEW</p>
            <h2>${escapeHtml(property.title)}</h2>
            <p>${escapeHtml(property.description || 'Contact Pam Realty for further property information.')}</p>
            ${gallery.length > 1 ? `<div class="gallery-grid">${gallery.slice(1).map(image => `<img src="${escapeHtml(safeImageUrl(image.image_url))}" alt="${escapeHtml(image.alt_text || property.title)}" loading="lazy">`).join('')}</div>` : ''}
            ${amenities.length ? `<h2 class="detail-subheading">Features & amenities</h2><ul class="amenities-list">${amenities.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : ''}
          </div>
          <aside class="detail-panel"><span class="property-tag">${escapeHtml(propertyTypeLabels[property.property_type] || 'PROPERTY')}</span>
            <h2>${escapeHtml(property.title)}</h2><p>${escapeHtml([property.location, property.address].filter(Boolean).join(' · '))}</p>
            <hr style="border:0;border-top:1px solid var(--line);margin:20px 0">
            <p>${escapeHtml(facts.join(' · ') || 'Contact us for property details')}</p>
            <h3>${escapeHtml(formatMoney(property.price))}${escapeHtml(formatPricePeriod(property.price_period))}</h3>
            <a class="button button-dark" href="${escapeHtml(enquiryUrl)}">Enquire about this property ↗</a>
            <p class="form-note">Availability and final rates are confirmed directly by the Pam Realty team.</p>
          </aside>
        </div>`;
      } catch (error) {
        console.error('Pam Realty property detail load failed:', error);
        detailRoot.innerHTML = '<div class="empty-state">This property could not be found or is no longer available. <a href="properties.html">Return to properties</a>.</div>';
      }
    }
    loadPropertyDetail();
  }

  // Public enquiry form. Always restore the submit control, including on network failure.
  const enquiryForm = $('#enquiryForm');
  if (enquiryForm) {
    const params = new URLSearchParams(window.location.search);
    const requestedService = params.get('service');
    const serviceSelect = $('#serviceSelect');
    if (requestedService && serviceSelect) {
      const normalise = value => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      const option = [...serviceSelect.options].find(item => normalise(item.textContent) === normalise(requestedService) || normalise(item.value) === normalise(requestedService));
      if (option) serviceSelect.value = option.value;
    }
    const messageField = $('textarea[name="message"]', enquiryForm);
    const requestedProperty = params.get('property');
    if (requestedProperty && messageField && !messageField.value) {
      messageField.value = `I'm enquiring about: ${requestedProperty}\n\n`;
    }

    enquiryForm.addEventListener('submit', async event => {
      event.preventDefault();
      const feedback = $('#formFeedback');
      const submitButton = $('button[type="submit"]', enquiryForm);
      const formData = new FormData(enquiryForm);
      const service = String(formData.get('service') || 'General enquiry').trim();
      const typeMap = {
        'Short stay / BnB': 'rental',
        Studio: 'rental',
        'Long-term rental': 'rental',
        'Property for sale': 'sale',
        'Interior design': 'interior_design',
        'Property management': 'property_management'
      };
      const enquiryType = typeMap[service] || 'general';
      const message = `Service requested: ${service}\n\n${String(formData.get('message') || '').trim()}`;

      if (!client) {
        if (feedback) feedback.textContent = 'The enquiry service is unavailable right now. Please try again later.';
        return;
      }
      if (submitButton) {
        submitButton.disabled = true;
        submitButton.dataset.originalText ||= submitButton.textContent;
        submitButton.textContent = 'Submitting…';
      }
      if (feedback) feedback.textContent = 'Submitting your enquiry…';
      try {
        const { error } = await client.from('enquiries').insert({
          full_name: String(formData.get('name') || '').trim(),
          email: String(formData.get('email') || '').trim(),
          phone: String(formData.get('phone') || '').trim() || null,
          enquiry_type: enquiryType,
          message,
          status: 'new'
        });
        if (error) throw error;
        enquiryForm.reset();
        if (feedback) feedback.textContent = 'Thank you. Your enquiry has been received. The Pam Realty team will follow up to confirm the next steps.';
      } catch (error) {
        console.error('Pam Realty enquiry submission failed:', error);
        if (feedback) feedback.textContent = 'We could not submit your enquiry. Please check your connection and try again.';
      } finally {
        if (submitButton) {
          submitButton.disabled = false;
          submitButton.textContent = submitButton.dataset.originalText || 'Submit enquiry';
        }
      }
    });
  }
})();
