/* PAM REALTY ADMIN — Supabase-backed dashboard */
(() => {
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const client = window.supabaseClient;
  const loginScreen = $('#adminLogin');
  const appShell = $('.app-shell');
  const loginForm = $('#adminLoginForm');
  const loginFeedback = $('#loginFeedback');
  const logoutButton = $('#logoutBtn');
  const toastElement = $('#toast');

  const state = { properties: [], bookings: [], enquiries: [], payments: [], propertyImages: {}, profile: null, editingPropertyId: null };
  const propertyTypes = { bnb: 'BnB / Short stay', studio: 'Studio', rental: 'Rental', sale: 'For sale' };
  const enquiryTypes = {
    rental: 'Rental / Accommodation', sale: 'Property for sale',
    interior_design: 'Interior design', property_management: 'Property management',
    general: 'General / Travel request', tour_travel: 'Tours & travel',
    airport_transfer: 'Airport transfer', local_transport: 'Local transport'
  };

  function toast(message) {
    if (!toastElement) return;
    toastElement.textContent = message;
    toastElement.classList.add('show');
    window.setTimeout(() => toastElement.classList.remove('show'), 3000);
  }
  function escapeHtml(value = '') {
    return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  }
  function formatMoney(value, currency = 'KES') {
    if (value === null || value === undefined || value === '') return '—';
    const amount = Number(value);
    if (!Number.isFinite(amount)) return '—';
    const currencyCode = /^[A-Z]{3}$/.test(String(currency)) ? currency : 'KES';
    return new Intl.NumberFormat('en-KE', { style: 'currency', currency: currencyCode, maximumFractionDigits: 0 }).format(amount);
  }
  function safeImageUrl(value) {
    if (!value) return '';
    try {
      const url = new URL(value, window.location.href);
      return url.protocol === 'https:' ? url.href : '';
    } catch { return ''; }
  }
  function formatDate(value) {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('en-KE', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
  }
  function setFeedback(message, isError = false) {
    if (!loginFeedback) return;
    loginFeedback.textContent = message;
    loginFeedback.classList.toggle('error', isError);
  }
  function showLogin() {
    if (loginScreen) loginScreen.hidden = false;
    if (appShell) appShell.hidden = true;
  }
  function showDashboard() {
    if (loginScreen) loginScreen.hidden = true;
    if (appShell) appShell.hidden = false;
  }

  async function requireAdmin() {
    if (!client) throw new Error('Supabase is not loaded. Check the Supabase script tags.');
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    const user = sessionData.session?.user;
    if (!user) { showLogin(); return false; }
    const { data: profile, error } = await client.from('profiles').select('full_name, role').eq('id', user.id).single();
    if (error) throw error;
    if (profile?.role !== 'admin') {
      await client.auth.signOut();
      throw new Error('This account does not have administrator access.');
    }
    state.profile = profile;
    const name = profile.full_name || user.email || 'Administrator';
    const profileName = $('.admin-profile strong');
    const profileRole = $('.admin-profile small');
    const initials = name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
    if (profileName) profileName.textContent = name;
    if (profileRole) profileRole.textContent = 'Administrator';
    const avatar = $('.admin-profile .avatar');
    const topAvatar = $('.top-avatar');
    if (avatar) avatar.textContent = initials;
    if (topAvatar) topAvatar.textContent = initials;
    showDashboard();
    return true;
  }

  async function signIn(event) {
    event.preventDefault();
    const email = $('#adminEmail')?.value.trim();
    const password = $('#adminPassword')?.value;
    const submit = $('#adminLoginSubmit');
    if (!email || !password) return setFeedback('Enter your admin email and password.', true);
    submit.disabled = true;
    setFeedback('Signing in…');
    try {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
      const allowed = await requireAdmin();
      if (allowed) { setFeedback(''); await loadDashboard(); }
    } catch (error) {
      setFeedback(error.message || 'Unable to sign in. Check your connection and try again.', true);
    } finally {
      if (submit) submit.disabled = false;
    }
  }

  async function loadProperties() {
    const { data, error } = await client.from('properties')
      .select('id,title,slug,property_type,description,location,address,price,price_period,bedrooms,bathrooms,guests,amenities,status,featured,created_at')
      .order('created_at', { ascending: false });
    if (error) throw error;
    state.properties = data || [];
    const { data: imageRows, error: imageError } = await client.from('property_images')
      .select('id,property_id,image_url,alt_text,display_order').order('display_order', { ascending: true });
    if (!imageError) {
      state.propertyImages = {};
      (imageRows || []).forEach(image => { (state.propertyImages[image.property_id] ||= []).push(image); });
    }
    renderProperties();
    const count = $('#propertyCount');
    if (count) count.textContent = state.properties.length;
    const published = state.properties.filter(item => item.status === 'published').length;
    const propertyNavCount = $('.nav-item[data-view="properties"] .nav-count');
    if (propertyNavCount) propertyNavCount.textContent = state.properties.length;
    const available = $('#availablePropertyCount');
    if (available) available.textContent = published;
  }

  async function loadEnquiries() {
    const { data, error } = await client.from('enquiries')
      .select('id,full_name,email,phone,enquiry_type,message,status,created_at')
      .order('created_at', { ascending: false });
    if (error) throw error;
    state.enquiries = data || [];
    renderEnquiries();
    const newCount = state.enquiries.filter(item => item.status === 'new').length;
    if ($('#newEnquiryCount')) $('#newEnquiryCount').textContent = newCount;
    const navCount = $('.nav-item[data-view="enquiries"] .nav-count');
    if (navCount) navCount.textContent = newCount;
  }

  async function loadBookings() {
    const { data, error } = await client.from('bookings')
      .select('id,guest_name,guest_email,guest_phone,check_in,check_out,guests,total_amount,booking_status,properties(title)')
      .order('created_at', { ascending: false });
    if (error) throw error;
    state.bookings = data || [];
    renderBookings();
    const pending = state.bookings.filter(item => item.booking_status === 'pending').length;
    if ($('#activeBookingCount')) $('#activeBookingCount').textContent = pending;
    const navCount = $('.nav-item[data-view="bookings"] .nav-count');
    if (navCount) navCount.textContent = pending;
  }

  async function loadPayments() {
    const { data, error } = await client.from('payments')
      .select('id,booking_id,amount,currency,payment_method,provider_reference,payment_status,created_at')
      .order('created_at', { ascending: false });
    if (error) throw error;
    state.payments = data || [];
    renderPayments();
  }

  function renderProperties() {
    const grid = $('#propertyGrid');
    if (!grid) return;
    const query = ($('#propertySearch')?.value || '').toLowerCase();
    const type = $('#propertyType')?.value || '';
    const status = $('#propertyStatus')?.value || '';
    const rows = state.properties.filter(item => {
      const matchesText = `${item.title} ${item.location || ''}`.toLowerCase().includes(query);
      return matchesText && (!type || item.property_type === type) && (!status || item.status === status);
    });
    grid.innerHTML = rows.length ? rows.map(item => `
      <article class="property-card">
        <div class="property-image">${safeImageUrl(state.propertyImages[item.id]?.[0]?.image_url) ? `<img src="${escapeHtml(safeImageUrl(state.propertyImages[item.id][0].image_url))}" alt="${escapeHtml(state.propertyImages[item.id][0].alt_text || item.title)}" loading="lazy">` : '<span class="property-image-placeholder" aria-hidden="true"></span>'}</div>
        <div class="property-info">
          <span class="pill ${item.status === 'published' ? 'confirmed' : item.status === 'draft' ? 'pending' : 'cancelled'}">${escapeHtml(item.status)}</span>
          <h3>${escapeHtml(item.title)}</h3>
          <p>${escapeHtml(item.location || 'Location not set')} · ${escapeHtml(propertyTypes[item.property_type] || item.property_type)}</p>
          <div class="property-meta"><strong>${item.price !== null && item.price !== undefined && item.price !== '' ? formatMoney(item.price) : 'Price on request'}</strong>
            <select class="property-status-select" data-property-status="${escapeHtml(item.id)}" aria-label="Update ${escapeHtml(item.title)} status">
              ${['draft','published','unavailable','archived'].map(value => `<option value="${value}" ${item.status === value ? 'selected' : ''}>${value}</option>`).join('')}
            </select>
          </div>
          <button type="button" class="btn btn-light property-edit-btn" data-edit-property="${escapeHtml(item.id)}">Edit details</button>
        </div>
      </article>`).join('') : '<div class="panel empty-state">No properties found. Add your first property to get started.</div>';
  }

  function renderEnquiries() {
    const grid = $('#enquiryGrid');
    if (!grid) return;
    const query = ($('#enquirySearch')?.value || '').toLowerCase();
    const status = $('#enquiryFilter')?.value || '';
    const rows = state.enquiries.filter(item => {
      const haystack = `${item.full_name} ${item.email} ${item.phone || ''} ${item.message || ''} ${item.enquiry_type}`.toLowerCase();
      return haystack.includes(query) && (!status || item.status === status);
    });
    grid.innerHTML = rows.length ? rows.map(item => `
      <article class="enquiry-card">
        <span class="pill ${item.status === 'new' ? 'pending' : item.status === 'closed' ? 'confirmed' : 'cancelled'}">${escapeHtml(item.status)}</span>
        <h3>${escapeHtml(item.full_name)}</h3>
        <small>${escapeHtml(enquiryTypes[item.enquiry_type] || item.enquiry_type)} · ${formatDate(item.created_at)}</small>
        <p>${escapeHtml(item.message || 'No message provided')}</p>
        <p><a href="mailto:${encodeURIComponent(item.email || '')}">${escapeHtml(item.email || 'No email')}</a>${item.phone ? ` · ${escapeHtml(item.phone)}` : ''}</p>
        <label class="status-control">Update status
          <select data-enquiry-status="${escapeHtml(item.id)}">
            <option value="new" ${item.status === 'new' ? 'selected' : ''}>New</option>
            <option value="contacted" ${item.status === 'contacted' ? 'selected' : ''}>Contacted</option>
            <option value="closed" ${item.status === 'closed' ? 'selected' : ''}>Closed</option>
          </select>
        </label>
      </article>`).join('') : '<div class="panel empty-state">No enquiries yet.</div>';
  }

  function renderBookings() {
    const body = $('#bookingRows');
    if (!body) return;
    const query = ($('#bookingSearch')?.value || '').toLowerCase();
    const status = $('#bookingStatus')?.value || '';
    const rows = state.bookings.filter(item => `${item.guest_name} ${item.guest_email} ${item.properties?.title || ''}`.toLowerCase().includes(query) && (!status || item.booking_status === status));
    body.innerHTML = rows.length ? rows.map(item => `<tr>
      <td><b>${escapeHtml(item.guest_name)}</b><small>${escapeHtml(item.guest_email || item.guest_phone || '')}</small></td>
      <td>${escapeHtml(item.properties?.title || 'Property')}</td>
      <td>${formatDate(item.check_in)} – ${formatDate(item.check_out)}</td>
      <td>${escapeHtml(item.guests ?? '—')}</td><td>${formatMoney(item.total_amount)}</td>
      <td><span class="pill ${item.booking_status === 'confirmed' ? 'confirmed' : item.booking_status === 'pending' ? 'pending' : 'cancelled'}">${escapeHtml(item.booking_status)}</span></td>
      <td><select data-booking-status="${escapeHtml(item.id)}" aria-label="Update booking status"><option value="pending" ${item.booking_status === 'pending' ? 'selected' : ''}>Pending</option><option value="confirmed" ${item.booking_status === 'confirmed' ? 'selected' : ''}>Confirmed</option><option value="cancelled" ${item.booking_status === 'cancelled' ? 'selected' : ''}>Cancelled</option><option value="completed" ${item.booking_status === 'completed' ? 'selected' : ''}>Completed</option></select></td>
    </tr>`).join('') : '<tr><td colspan="7">No bookings have been recorded.</td></tr>';
  }

  function renderPayments() {
    const table = $('#paymentRows');
    if (!table) return;
    table.innerHTML = state.payments.length ? state.payments.map(item => `<tr>
      <td>${escapeHtml(item.provider_reference || item.id)}</td><td>${escapeHtml(item.booking_id || '—')}</td>
      <td>${escapeHtml(item.payment_method || '—')}</td><td>${formatDate(item.created_at)}</td>
      <td>${formatMoney(item.amount, item.currency || 'KES')}</td><td>${escapeHtml(item.payment_status)}</td>
    </tr>`).join('') : '<tr><td colspan="6">No payment records have been recorded.</td></tr>';
  }

  async function updateStatus(table, id, column, value, reload) {
    // Only known table/column/value combinations can be changed from this dashboard.
    const allowedValues = {
      properties: { status: ['draft', 'published', 'unavailable', 'archived'] },
      enquiries: { status: ['new', 'contacted', 'closed'] },
      bookings: { booking_status: ['pending', 'confirmed', 'cancelled', 'completed'] }
    };
    if (!allowedValues[table]?.[column]?.includes(value)) {
      toast('That status change is not permitted.');
      await reload();
      return;
    }
    try {
      const { error } = await client.from(table).update({ [column]: value }).eq('id', id);
      if (error) throw error;
      await reload();
      toast('Record updated.');
    } catch (error) {
      toast(error.message || 'Unable to update this record.');
      try { await reload(); } catch (reloadError) { console.error('Pam Realty record refresh failed:', reloadError); }
    }
  }

  async function loadDashboard() {
    const today = $('#today');
    if (today) today.textContent = new Intl.DateTimeFormat('en-KE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date());
    try {
      await Promise.all([loadProperties(), loadEnquiries(), loadBookings(), loadPayments()]);
      const recentBody = document.querySelector('#view-overview .table-panel tbody');
      if (recentBody) {
        recentBody.innerHTML = state.bookings.slice(0, 4).map(item => `<tr><td><b>${escapeHtml(item.guest_name)}</b><small>${escapeHtml(item.guest_email || '')}</small></td><td>${escapeHtml(item.properties?.title || 'Property')}</td><td>${formatDate(item.check_in)}</td><td>${formatMoney(item.total_amount)}</td><td><span class="pill ${item.booking_status === 'confirmed' ? 'confirmed' : 'pending'}">${escapeHtml(item.booking_status)}</span></td></tr>`).join('') || '<tr><td colspan="5">No bookings yet.</td></tr>';
      }
      const statValues = $$('.stats-grid .stat-card > strong');
      if (statValues[0]) statValues[0].textContent = state.properties.length;
      if (statValues[1]) statValues[1].textContent = state.bookings.filter(item => item.booking_status === 'confirmed').length;
      if (statValues[2]) statValues[2].textContent = state.properties.filter(item => item.status === 'published').length;
      if (statValues[3]) statValues[3].textContent = state.enquiries.filter(item => item.status === 'new').length;
      const activity = $('.activity-list');
      if (activity) activity.innerHTML = state.enquiries.slice(0, 3).map(item => `<div class="activity"><span class="activity-icon blue">✉</span><div><p><b>${escapeHtml(item.full_name)}</b><br>${escapeHtml(enquiryTypes[item.enquiry_type] || item.enquiry_type)}</p><small>${formatDate(item.created_at)}</small></div></div>`).join('') || '<p class="muted">No recent enquiries.</p>';
    } catch (error) {
      toast(`Could not load dashboard: ${error.message}`);
      console.error('Pam Realty dashboard load error:', error);
    }
  }

  const titles = {
    overview: ['Overview', 'Here’s what’s happening across Pam Realty.'],
    properties: ['Properties', 'Manage your published and unpublished listings.'],
    bookings: ['Bookings', 'Review and update accommodation reservations.'],
    enquiries: ['Enquiries', 'Follow up with customers and property owners.'],
    payments: ['Payments', 'Payment records from the database.'],
    interiors: ['Interior enquiries', 'Interior design requests are available under Enquiries.'],
    reports: ['Reports & analytics', 'Live reporting will grow as verified booking and payment records are added.'],
    settings: ['Settings', 'Account and business configuration.']
  };
  function exportCsv(filename, rows) {
    const csv = rows.map(row => row.map(value => `\"${String(value ?? '').replaceAll('\"', '\"\"')}\"`).join(',')).join('\n');
    const blobUrl = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = blobUrl; link.download = filename; link.click(); URL.revokeObjectURL(blobUrl);
  }

  function showView(name) {
    $$('.view').forEach(view => view.classList.toggle('active', view.id === `view-${name}`));
    $$('.nav-item').forEach(button => button.classList.toggle('active', button.dataset.view === name));
    if ($('#crumb')) $('#crumb').textContent = name[0].toUpperCase() + name.slice(1);
    if ($('#pageTitle')) $('#pageTitle').textContent = titles[name]?.[0] || name;
    if ($('#pageSub')) $('#pageSub').textContent = titles[name]?.[1] || '';
    $('#sidebar')?.classList.remove('open');
  }

  function selectedPropertyImages() {
    return Array.from($('#newImages')?.files || []);
  }

  async function uploadPropertyImages(propertyId, files) {
    const uploaded = [];
    const uploadedPaths = [];
    const insertedIds = [];
    const currentImages = state.propertyImages[propertyId] || [];
    const firstOrder = currentImages.reduce((max, image) => Math.max(max, Number(image.display_order) || 0), -1) + 1;

    try {
      for (let index = 0; index < files.length; index++) {
        const file = files[index];
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error(`${file.name}: use JPG, PNG or WebP images.`);
        if (file.size > 5 * 1024 * 1024) throw new Error(`${file.name}: image is larger than 5 MB.`);
        const safeName = file.name.toLowerCase().replace(/[^a-z0-9.-]+/g, '-') || 'property-image';
        const path = `${propertyId}/${Date.now()}-${index}-${safeName}`;
        const { error: uploadError } = await client.storage.from('property-images').upload(path, file, { contentType: file.type, upsert: false });
        if (uploadError) throw new Error(`Image upload failed (${file.name}): ${uploadError.message}`);
        uploadedPaths.push(path);

        const { data: publicData } = client.storage.from('property-images').getPublicUrl(path);
        const { data: imageRow, error: rowError } = await client.from('property_images').insert({
          property_id: propertyId,
          image_url: publicData.publicUrl,
          alt_text: file.name.replace(/\.[^.]+$/, ''),
          display_order: firstOrder + index
        }).select('id').single();
        if (rowError) throw new Error(`Image record could not be saved (${file.name}): ${rowError.message}`);
        insertedIds.push(imageRow.id);
        uploaded.push(publicData.publicUrl);
      }
      return uploaded;
    } catch (error) {
      // Roll back this batch so a retry does not create duplicate image files or rows.
      if (insertedIds.length) {
        const { error: deleteError } = await client.from('property_images').delete().in('id', insertedIds);
        if (deleteError) console.error('Pam Realty image-record rollback failed:', deleteError);
      }
      if (uploadedPaths.length) {
        const { error: removeError } = await client.storage.from('property-images').remove(uploadedPaths);
        if (removeError) console.error('Pam Realty image-file rollback failed:', removeError);
      }
      throw error;
    }
  }

  async function saveProperty(event) {
    event.preventDefault();
    const title = $('#newName').value.trim();
    const location = $('#newLocation').value.trim();
    const propertyType = $('#newType').value;
    const priceValue = $('#newPrice')?.value.trim();
    const numberOrNull = id => $('#'+id)?.value === '' ? null : Number($('#'+id).value);
    const amenities = ($('#newAmenities')?.value || '').split(',').map(value => value.trim()).filter(Boolean);
    const payload = {
      title,
      location,
      property_type: propertyType,
      address: $('#newAddress')?.value.trim() || null,
      description: $('#newDescription')?.value.trim() || '',
      price: priceValue === '' ? null : Number(priceValue),
      price_period: priceValue === '' ? 'on_request' : ($('#newPricePeriod')?.value || 'on_request'),
      bedrooms: numberOrNull('newBedrooms'),
      bathrooms: numberOrNull('newBathrooms'),
      guests: numberOrNull('newGuests'),
      amenities
    };
    if (!title || !location || !propertyType) return toast('Complete the property name, location and type.');
    if (payload.price !== null && (!Number.isFinite(payload.price) || payload.price < 0)) return toast('Enter a valid property price.');
    for (const field of ['bedrooms', 'bathrooms', 'guests']) {
      if (payload[field] !== null && (!Number.isInteger(payload[field]) || payload[field] < 0)) return toast('Bedrooms, bathrooms and guest capacity must be whole numbers of zero or more.');
    }
    const files = selectedPropertyImages();
    const wasEditing = Boolean(state.editingPropertyId);
    if (files.some(file => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type))) return toast('Use JPG, PNG or WebP images only.');
    if (files.some(file => file.size > 5 * 1024 * 1024)) return toast('Each image must be 5 MB or smaller.');
    const submit = $('#propertyForm button[type="submit"]');
    if (submit) { submit.disabled = true; submit.textContent = 'Saving…'; }
    let createdProperty = false;
    try {
      let propertyId = state.editingPropertyId;
      if (propertyId) {
        const { error } = await client.from('properties').update(payload).eq('id', propertyId);
        if (error) throw error;
      } else {
        const slug = title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + Date.now().toString().slice(-5);
        const { data, error } = await client.from('properties').insert({ ...payload, slug, status: 'draft', featured: false }).select('id').single();
        if (error) throw error;
        propertyId = data.id;
        createdProperty = true;
        // Keep the new record in edit mode if photo upload or refresh needs to be retried.
        state.editingPropertyId = propertyId;
      }
      if (files.length) await uploadPropertyImages(propertyId, files);
      await loadProperties();
      $('#propertyForm').reset();
      const preview = $('#imagePreview'); if (preview) preview.innerHTML = '';
      closeModal();
      showView('properties');
      toast(files.length ? `Property saved with ${files.length} photo(s).` : (wasEditing ? 'Property details updated.' : 'Property saved as a draft.'));
    } catch (error) {
      if (createdProperty) {
        if ($('#modalTitle')) $('#modalTitle').textContent = 'Complete property';
        if ($('#modalText')) $('#modalText').textContent = 'The property record has been saved. Correct the issue below and save again to finish any remaining changes.';
      }
      toast(error.message || 'Unable to save property.');
    } finally {
      if (submit) { submit.disabled = false; submit.textContent = state.editingPropertyId ? 'Save changes' : 'Save as draft'; }
    }
  }

  const modal = $('#modal');
  let modalTrigger = null;
  function openModal() {
    modalTrigger = document.activeElement;
    state.editingPropertyId = null;
    $('#propertyForm')?.reset();
    if ($('#imagePreview')) $('#imagePreview').innerHTML = '';
    if ($('#modalTitle')) $('#modalTitle').textContent = 'Add a property';
    if ($('#modalText')) $('#modalText').textContent = 'New listings are saved as drafts and can be published after their details are complete.';
    const submit = $('#propertyForm button[type="submit"]');
    if (submit) submit.textContent = 'Save as draft';
    modal?.classList.add('open');
    $('#newName')?.focus();
  }
  function openEditModal(id) {
    modalTrigger = document.activeElement;
    const item = state.properties.find(property => String(property.id) === String(id));
    if (!item) return toast('Property record not found. Refresh and try again.');
    state.editingPropertyId = item.id;
    $('#newName').value = item.title || '';
    $('#newLocation').value = item.location || '';
    $('#newType').value = item.property_type || 'bnb';
    $('#newAddress').value = item.address || '';
    $('#newDescription').value = item.description || '';
    $('#newPrice').value = item.price ?? '';
    $('#newPricePeriod').value = item.price_period || 'on_request';
    $('#newBedrooms').value = item.bedrooms ?? '';
    $('#newBathrooms').value = item.bathrooms ?? '';
    $('#newGuests').value = item.guests ?? '';
    $('#newAmenities').value = Array.isArray(item.amenities) ? item.amenities.join(', ') : '';
    $('#newImages').value = '';
    if ($('#imagePreview')) $('#imagePreview').innerHTML = '';
    if ($('#modalTitle')) $('#modalTitle').textContent = 'Edit property';
    if ($('#modalText')) $('#modalText').textContent = 'Update the basic details for this listing.';
    const submit = $('#propertyForm button[type="submit"]');
    if (submit) submit.textContent = 'Save changes';
    modal?.classList.add('open');
    $('#newName')?.focus();
  }
  function closeModal() {
    modal?.classList.remove('open');
    state.editingPropertyId = null;
    modalTrigger?.focus?.();
    modalTrigger = null;
  }

  async function start() {
    if (!client) { showLogin(); setFeedback('Supabase client did not load. Check the connection scripts.', true); return; }
    try {
      const allowed = await requireAdmin();
      if (allowed) await loadDashboard();
    } catch (error) {
      showLogin();
      setFeedback(error.message || 'Unable to verify your admin account.', true);
    }
  }

  loginForm?.addEventListener('submit', signIn);
  logoutButton?.addEventListener('click', async () => {
    try { await client.auth.signOut(); showLogin(); }
    catch (error) { toast(error.message || 'Unable to sign out.'); }
  });
  $$('.nav-item').forEach(button => button.addEventListener('click', () => showView(button.dataset.view)));
  $$('[data-go]').forEach(button => button.addEventListener('click', () => showView(button.dataset.go)));
  $('#propertySearch')?.addEventListener('input', renderProperties);
  $('#propertyType')?.addEventListener('change', renderProperties);
  $('#propertyStatus')?.addEventListener('change', renderProperties);
  $('#enquirySearch')?.addEventListener('input', renderEnquiries);
  $('#enquiryFilter')?.addEventListener('change', renderEnquiries);
  $('#bookingSearch')?.addEventListener('input', renderBookings);
  $('#bookingStatus')?.addEventListener('change', renderBookings);
  $('#propertyGrid')?.addEventListener('click', event => {
    const editButton = event.target.closest('[data-edit-property]');
    if (editButton) openEditModal(editButton.dataset.editProperty);
  });
  $('#propertyGrid')?.addEventListener('change', event => {
    const select = event.target.closest('[data-property-status]');
    if (select) updateStatus('properties', select.dataset.propertyStatus, 'status', select.value, loadProperties);
  });
  $('#enquiryGrid')?.addEventListener('change', event => {
    const select = event.target.closest('[data-enquiry-status]');
    if (select) updateStatus('enquiries', select.dataset.enquiryStatus, 'status', select.value, loadEnquiries);
  });
  $('#bookingRows')?.addEventListener('change', event => {
    const select = event.target.closest('[data-booking-status]');
    if (!select) return;
    if (select.value === 'confirmed' && !window.confirm('Confirm this booking only after availability and any required payment have been checked outside this dashboard. Continue?')) {
      loadBookings();
      return;
    }
    updateStatus('bookings', select.dataset.bookingStatus, 'booking_status', select.value, loadBookings);
  });
  $('#addPropertyBtn')?.addEventListener('click', openModal);
  $('#addPropertyBtn2')?.addEventListener('click', openModal);
  $('#modalClose')?.addEventListener('click', closeModal);
  $('#cancelModal')?.addEventListener('click', closeModal);
  modal?.addEventListener('click', event => { if (event.target === modal) closeModal(); });
  $('#newImages')?.addEventListener('change', event => {
    const preview = $('#imagePreview');
    if (!preview) return;
    preview.innerHTML = '';
    Array.from(event.target.files || []).forEach(file => {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return;
      const image = document.createElement('img');
      image.alt = file.name;
      image.src = URL.createObjectURL(file);
      image.onload = () => URL.revokeObjectURL(image.src);
      image.onerror = () => URL.revokeObjectURL(image.src);
      preview.appendChild(image);
    });
  });
  $('#propertyForm')?.addEventListener('submit', saveProperty);
  $('#menuToggle')?.addEventListener('click', () => {
    const isOpen = $('#sidebar')?.classList.toggle('open') || false;
    $('#menuToggle')?.setAttribute('aria-expanded', String(isOpen));
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      closeModal();
      $('#sidebar')?.classList.remove('open');
      $('#menuToggle')?.setAttribute('aria-expanded', 'false');
    }
  });
  $('#reportsExport')?.addEventListener('click', () => exportCsv('pam-realty-summary.csv', [['Metric','Live value'], ['Properties', state.properties.length], ['Confirmed bookings', state.bookings.filter(item => item.booking_status === 'confirmed').length], ['New enquiries', state.enquiries.filter(item => item.status === 'new').length]]));
  $$('[data-export]').forEach(button => button.addEventListener('click', () => {
    if (button.dataset.export === 'bookings') exportCsv('pam-realty-bookings.csv', [['Guest','Email','Property','Check in','Check out','Guests','Amount','Status'], ...state.bookings.map(item => [item.guest_name, item.guest_email, item.properties?.title, item.check_in, item.check_out, item.guests, item.total_amount, item.booking_status])]);
    if (button.dataset.export === 'payments') exportCsv('pam-realty-payments.csv', [['Reference','Booking ID','Method','Date','Amount','Currency','Status'], ...state.payments.map(item => [item.provider_reference, item.booking_id, item.payment_method, item.created_at, item.amount, item.currency, item.payment_status])]);
  }));
  start();
})();
