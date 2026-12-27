/**
 * المنطق الرئيسي لتطبيق «مساحة العقار»
 * - صفحة العميل: بيت على قد دخلك، فلاتر، بحث طبيعي، خرائط Leaflet، مشاركة واتساب بدون إظهار الدخل
 * - نسخة المكتب: شغلك النهارده، 4 بلوكات، شريط تقدم، 3 قوائم، رسائل واتساب جاهزة، زر تم فوري
 */

const state = {
  activeTab: 'client',
  monthlyIncome: 12000,
  searchQuery: '',
  filtersOpen: false,
  filters: {
    type: '',
    district: '',
    rooms: '',
    affordability: '',
    maxPrice: '',
  },
  officeTasks: INITIAL_OFFICE_TASKS.map((t) => ({ ...t })),
  activeMap: null,
};

// عناصر DOM
const dom = {
  tabClient: document.getElementById('tab-client'),
  tabOffice: document.getElementById('tab-office'),
  clientView: document.getElementById('client-view'),
  officeView: document.getElementById('office-view'),

  incomeSlider: document.getElementById('income-slider'),
  incomeDisplay: document.getElementById('income-display'),
  maxInstallmentDisplay: document.getElementById('max-installment-display'),
  purchasePowerDisplay: document.getElementById('purchase-power-display'),

  nlpSearchInput: document.getElementById('nlp-search-input'),
  nlpClearBtn: document.getElementById('nlp-clear-btn'),
  nlpRelaxationBanner: document.getElementById('nlp-relaxation-banner'),

  toggleFiltersBtn: document.getElementById('toggle-filters-btn'),
  activeFiltersCount: document.getElementById('active-filters-count'),
  filtersPanel: document.getElementById('filters-panel'),
  filterType: document.getElementById('filter-type'),
  filterDistrict: document.getElementById('filter-district'),
  filterRooms: document.getElementById('filter-rooms'),
  filterAffordability: document.getElementById('filter-affordability'),
  filterMaxPrice: document.getElementById('filter-max-price'),
  resetFiltersBtn: document.getElementById('reset-filters-btn'),

  resultsCountText: document.getElementById('results-count-text'),
  propertiesList: document.getElementById('properties-list'),

  // Office
  statCalls: document.getElementById('stat-calls'),
  statViewings: document.getElementById('stat-viewings'),
  statRentAmount: document.getElementById('stat-rent-amount'),
  statRentCount: document.getElementById('stat-rent-count'),
  statDoneRatio: document.getElementById('stat-done-ratio'),
  progressText: document.getElementById('progress-text'),
  progressPercent: document.getElementById('progress-percent'),
  progressFill: document.getElementById('progress-fill'),
  officeCallsList: document.getElementById('office-calls-list'),
  officeViewingsList: document.getElementById('office-viewings-list'),
  officeRentsList: document.getElementById('office-rents-list'),

  // Modals
  propertyModal: document.getElementById('property-modal'),
  closePropertyModal: document.getElementById('close-property-modal'),
  modalPropTitle: document.getElementById('modal-prop-title'),
  propertyModalBody: document.getElementById('property-modal-body'),

  whatsappModal: document.getElementById('whatsapp-modal'),
  closeWaModal: document.getElementById('close-wa-modal'),
  waModalTitle: document.getElementById('wa-modal-title'),
  waNotice: document.getElementById('wa-notice'),
  waTextarea: document.getElementById('wa-message-textarea'),
  waCopyBtn: document.getElementById('wa-copy-btn'),
  waCopyFeedback: document.getElementById('wa-copy-feedback'),
  waOpenLink: document.getElementById('wa-open-link'),

  assistantFab: document.getElementById('assistant-fab'),
  assistantModal: document.getElementById('assistant-modal'),
  closeAssistantModal: document.getElementById('close-assistant-modal'),
  assistantSummaryBox: document.getElementById('assistant-summary-box'),
};

function init() {
  populateDistrictFilter();
  bindEvents();
  renderIncomeSection();
  renderClientProperties();
  renderOfficeDashboard();
  handleInitialHash();
}

function populateDistrictFilter() {
  const districts = Array.from(new Set(PROPERTIES_DATA.map((p) => p.district)));
  districts.forEach((d) => {
    const opt = document.createElement('option');
    opt.value = d;
    opt.textContent = d;
    dom.filterDistrict.appendChild(opt);
  });
}

function bindEvents() {
  // تبديل الواجهة
  dom.tabClient.addEventListener('click', () => switchTab('client'));
  dom.tabOffice.addEventListener('click', () => switchTab('office'));

  // شريط الدخل الشهري
  dom.incomeSlider.addEventListener('input', (e) => {
    state.monthlyIncome = Number(e.target.value);
    renderIncomeSection();
    renderClientProperties();
  });

  // البحث بالجملة الطبيعية
  dom.nlpSearchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    dom.nlpClearBtn.classList.toggle('hidden', !state.searchQuery.trim());
    renderClientProperties();
  });

  dom.nlpClearBtn.addEventListener('click', () => {
    state.searchQuery = '';
    dom.nlpSearchInput.value = '';
    dom.nlpClearBtn.classList.add('hidden');
    renderClientProperties();
  });

  // زرار الفلترة المطوي
  dom.toggleFiltersBtn.addEventListener('click', () => {
    state.filtersOpen = !state.filtersOpen;
    dom.filtersPanel.classList.toggle('hidden', !state.filtersOpen);
    dom.toggleFiltersBtn.setAttribute('aria-expanded', String(state.filtersOpen));
  });

  const filterInputs = [
    [dom.filterType, 'type'],
    [dom.filterDistrict, 'district'],
    [dom.filterRooms, 'rooms'],
    [dom.filterAffordability, 'affordability'],
    [dom.filterMaxPrice, 'maxPrice'],
  ];

  filterInputs.forEach(([el, key]) => {
    el.addEventListener('change', (e) => {
      state.filters[key] = e.target.value;
      updateActiveFiltersCounter();
      renderClientProperties();
    });
  });

  dom.resetFiltersBtn.addEventListener('click', () => {
    state.filters = {
      type: '',
      district: '',
      rooms: '',
      affordability: '',
      maxPrice: '',
    };
    dom.filterType.value = '';
    dom.filterDistrict.value = '';
    dom.filterRooms.value = '';
    dom.filterAffordability.value = '';
    dom.filterMaxPrice.value = '';
    updateActiveFiltersCounter();
    renderClientProperties();
  });

  // إغلاق المودالات
  dom.closePropertyModal.addEventListener('click', closePropertyModal);
  dom.propertyModal.addEventListener('click', (e) => {
    if (e.target === dom.propertyModal) closePropertyModal();
  });

  dom.closeWaModal.addEventListener('click', closeWhatsAppModal);
  dom.whatsappModal.addEventListener('click', (e) => {
    if (e.target === dom.whatsappModal) closeWhatsAppModal();
  });

  dom.waCopyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(dom.waTextarea.value);
    } catch (_) {
      dom.waTextarea.select();
      document.execCommand('copy');
    }
    dom.waCopyFeedback.classList.remove('hidden');
    setTimeout(() => dom.waCopyFeedback.classList.add('hidden'), 2000);
  });

  // المساعد العقاري
  dom.assistantFab.addEventListener('click', openAssistantModal);
  dom.closeAssistantModal.addEventListener('click', closeAssistantModal);
  dom.assistantModal.addEventListener('click', (e) => {
    if (e.target === dom.assistantModal) closeAssistantModal();
  });

  document.querySelectorAll('.assistant-chip-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const q = btn.getAttribute('data-query') || '';
      switchTab('client');
      state.searchQuery = q;
      dom.nlpSearchInput.value = q;
      dom.nlpClearBtn.classList.remove('hidden');
      renderClientProperties();
      closeAssistantModal();
    });
  });
}

function switchTab(tab) {
  state.activeTab = tab;
  const isClient = tab === 'client';
  dom.tabClient.classList.toggle('active', isClient);
  dom.tabClient.setAttribute('aria-selected', String(isClient));
  dom.tabOffice.classList.toggle('active', !isClient);
  dom.tabOffice.setAttribute('aria-selected', String(!isClient));

  dom.clientView.classList.toggle('hidden', !isClient);
  dom.officeView.classList.toggle('hidden', isClient);
}

function renderIncomeSection() {
  const maxInstallment = Math.round(calcMaxInstallment(state.monthlyIncome));
  const purchasePower = calcPurchasePower(state.monthlyIncome);

  dom.incomeDisplay.textContent = formatSAR(state.monthlyIncome);
  dom.maxInstallmentDisplay.textContent = formatSAR(maxInstallment);
  dom.purchasePowerDisplay.textContent = formatSAR(purchasePower);
}

function updateActiveFiltersCounter() {
  const count = Object.values(state.filters).filter((v) => v !== '').length;
  dom.activeFiltersCount.textContent = String(count);
}

function applyDropdownFilters(list) {
  const { type, district, rooms, affordability, maxPrice } = state.filters;
  const purchasePower = calcPurchasePower(state.monthlyIncome);

  return list.filter((p) => {
    if (type && p.type !== type) return false;
    if (district && p.district !== district) return false;
    if (rooms && p.rooms < Number(rooms)) return false;
    if (maxPrice && p.price > Number(maxPrice)) return false;
    if (affordability === 'affordable' && p.price > purchasePower) return false;
    if (affordability === 'needs_down' && p.price <= purchasePower) return false;
    return true;
  });
}

function renderClientProperties() {
  // 1) البحث بالجملة الطبيعية
  const nlpResult = searchWithNaturalLanguage(state.searchQuery, PROPERTIES_DATA);

  // إظهار رسالة إزالة الشروط فقط إذا أُزيلت شروط فعلًا
  if (nlpResult.removedConditions.length > 0) {
    dom.nlpRelaxationBanner.textContent =
      'مفيش تطابق كامل — عرضنا أقرب البدائل بعد إزالة: ' +
      nlpResult.removedConditions.join('، ');
    dom.nlpRelaxationBanner.classList.remove('hidden');
  } else {
    dom.nlpRelaxationBanner.textContent = '';
    dom.nlpRelaxationBanner.classList.add('hidden');
  }

  // 2) الفلاتر المطوية
  const finalResults = applyDropdownFilters(nlpResult.results);
  dom.resultsCountText.textContent = `${finalResults.length} عقار`;

  dom.propertiesList.innerHTML = '';
  if (finalResults.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = 'لا توجد عقارات مطابقة للفلاتر الحالية. جرّب تعديل الفلاتر أو مسحها.';
    dom.propertiesList.appendChild(empty);
    return;
  }

  finalResults.forEach((prop) => {
    const aff = calcAffordabilityDetails(prop.price, state.monthlyIncome);
    const card = document.createElement('article');
    card.className = 'property-card';
    card.id = `property-${prop.id}`;

    card.innerHTML = `
      <div class="property-image-wrap">
        <img class="property-image" src="${prop.image}" alt="${prop.title}" />
        <span class="afford-chip ${aff.isAffordable ? 'affordable' : 'needs-down'}">
          ${aff.isAffordable ? 'في قدرتك' : 'محتاج مقدم'}
        </span>
      </div>
      <div class="property-body">
        <div class="property-price-row">
          <div class="property-price">${formatSAR(prop.price)}</div>
          <div class="property-installment">قسط ${formatSAR(aff.estimatedInstallment)} (تقديري)</div>
        </div>
        <h2 class="property-title">${prop.title}</h2>
        <div class="property-meta">
          ${prop.type} · حي ${prop.district} · ${prop.rooms} غرف · ${prop.area} م²
        </div>
        <div class="property-actions">
          <button class="btn-primary js-open-details" type="button" data-id="${prop.id}">
            التفاصيل والموقع
          </button>
          <button class="btn-gold js-share-family" type="button" data-id="${prop.id}">
            ابعت لأهلك
          </button>
        </div>
      </div>
    `;

    dom.propertiesList.appendChild(card);
  });

  // ربط أزرار الكروت
  dom.propertiesList.querySelectorAll('.js-open-details').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-id'));
      const prop = PROPERTIES_DATA.find((p) => p.id === id);
      if (prop) openPropertyModal(prop);
    });
  });

  dom.propertiesList.querySelectorAll('.js-share-family').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.getAttribute('data-id'));
      const prop = PROPERTIES_DATA.find((p) => p.id === id);
      if (prop) openFamilyShareModal(prop);
    });
  });
}

/* ==================== ٢) ابعت لأهلك (بدون أي ذكر للدخل) ==================== */
function openFamilyShareModal(prop) {
  const estimatedInstallment = calcEstimatedInstallment(prop.price);
  const baseUrl = window.location.href.split('#')[0];
  const propLink = `${baseUrl}#property-${prop.id}`;

  // ممنوع ظهور دخل العميل — القسط التقديري فقط ومكتوب جنبه «تقديري»
  const message = [
    `شوفوا هذا العقار في مساحة العقار:`,
    `العقار: ${prop.title}`,
    `الحي: حي ${prop.district} (${prop.city})`,
    `السعر: ${formatSAR(prop.price)}`,
    `القسط التقديري: ${formatSAR(estimatedInstallment)} شهريًا (تقديري)`,
    `رابط العقار: ${propLink}`,
  ].join('\n');

  openWhatsAppModal({
    title: 'ابعت لأهلك عبر واتساب',
    message,
    showReviewNotice: false,
  });
}

function openWhatsAppModal({ title, message, showReviewNotice }) {
  dom.waModalTitle.textContent = title;
  dom.waTextarea.value = message;
  dom.waNotice.classList.toggle('hidden', !showReviewNotice);
  dom.waCopyFeedback.classList.add('hidden');
  dom.waOpenLink.href = `https://wa.me/?text=${encodeURIComponent(message)}`;
  dom.whatsappModal.classList.remove('hidden');
}

function closeWhatsAppModal() {
  dom.whatsappModal.classList.add('hidden');
}

/* ==================== ٣) تفاصيل العقار + حالات الموقع التلاتة ==================== */
function openPropertyModal(prop) {
  const aff = calcAffordabilityDetails(prop.price, state.monthlyIncome);
  dom.modalPropTitle.textContent = prop.title;

  const affordabilityHtml = aff.isAffordable
    ? `<div class="affordable-box">هذا العقار ضمن قدرتك الشرائية التقديرية بمقدم 10% (${formatSAR(aff.standardDownPayment)}).</div>`
    : `<div class="shortfall-box">
        <strong>المبلغ الناقص في المقدم: ${formatSAR(aff.shortfall)}</strong>
        المقدم الأساسي (10%): ${formatSAR(aff.standardDownPayment)} · إجمالي المقدم المطلوب لهذا العقار: ${formatSAR(aff.totalRequiredDownPayment)}
      </div>`;

  let locationHtml = '';
  if (prop.locationVisibility === 'hidden') {
    locationHtml = `
      <div class="map-section">
        <div class="map-section-title">الموقع</div>
        <div class="map-hidden-box">
          الموقع مش معروض — صاحب العقار طلب عدم إظهار الموقع
        </div>
      </div>
    `;
  } else if (prop.locationVisibility === 'district') {
    locationHtml = `
      <div class="map-section">
        <div class="map-section-title">الموقع على الخريطة</div>
        <div id="detail-leaflet-map" class="leaflet-map-box"></div>
        <div class="location-status-line">
          حالة الموقع: الحي بس — حي ${prop.district}، ${prop.city}
        </div>
      </div>
    `;
  } else {
    locationHtml = `
      <div class="map-section">
        <div class="map-section-title">الموقع على الخريطة</div>
        <div id="detail-leaflet-map" class="leaflet-map-box"></div>
        <div class="location-status-line">
          حالة الموقع: بالضبط — ${prop.streetAddress}
        </div>
      </div>
    `;
  }

  dom.propertyModalBody.innerHTML = `
    <img class="detail-img" src="${prop.image}" alt="${prop.title}" />
    <div class="detail-price-box">
      <div class="detail-price">${formatSAR(prop.price)}</div>
      <div class="detail-installment">القسط التقديري: ${formatSAR(aff.estimatedInstallment)} شهريًا (تقديري)</div>
    </div>
    ${affordabilityHtml}
    <div class="detail-specs">
      <div class="spec-item"><span>النوع</span><strong>${prop.type}</strong></div>
      <div class="spec-item"><span>الغرف</span><strong>${prop.rooms} غرف</strong></div>
      <div class="spec-item"><span>المساحة</span><strong>${prop.area} م²</strong></div>
    </div>
    <p style="font-size: 13px; color: var(--text-muted); margin-bottom: 10px;">${prop.summary}</p>
    ${locationHtml}
    <button id="modal-share-family-btn" class="btn-gold" style="width: 100%;" type="button">
      ابعت لأهلك
    </button>
  `;

  document.getElementById('modal-share-family-btn').addEventListener('click', () => {
    openFamilyShareModal(prop);
  });

  dom.propertyModal.classList.remove('hidden');

  if (prop.locationVisibility !== 'hidden') {
    initPropertyMap(prop);
  }
}

function initPropertyMap(prop) {
  if (state.activeMap) {
    state.activeMap.remove();
    state.activeMap = null;
  }

  const mapEl = document.getElementById('detail-leaflet-map');
  if (!mapEl || typeof L === 'undefined') return;

  const map = L.map(mapEl, {
    zoomControl: true,
    attributionControl: true,
  }).setView([prop.lat, prop.lng], prop.locationVisibility === 'exact' ? 15 : 13);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap',
  }).addTo(map);

  if (prop.locationVisibility === 'district') {
    const polygon = L.polygon(prop.districtPolygon, {
      color: '#114B36',
      weight: 2,
      fillColor: '#C49A3D',
      fillOpacity: 0.22,
    }).addTo(map);

    L.circleMarker([prop.lat, prop.lng], {
      radius: 7,
      color: '#114B36',
      fillColor: '#C49A3D',
      fillOpacity: 0.9,
      weight: 2,
    })
      .addTo(map)
      .bindPopup(`مركز حي ${prop.district}`);

    map.fitBounds(polygon.getBounds(), { padding: [16, 16] });
  } else if (prop.locationVisibility === 'exact') {
    L.marker([prop.lat, prop.lng])
      .addTo(map)
      .bindPopup(prop.streetAddress)
      .openPopup();
  }

  state.activeMap = map;
  setTimeout(() => {
    if (state.activeMap) state.activeMap.invalidateSize();
  }, 150);
}

function closePropertyModal() {
  if (state.activeMap) {
    state.activeMap.remove();
    state.activeMap = null;
  }
  dom.propertyModal.classList.add('hidden');
}

/* ==================== ٤) نسخة المكتب — شغلك النهارده ==================== */
function renderOfficeDashboard() {
  const tasks = state.officeTasks;
  const calls = tasks.filter((t) => t.category === 'call');
  const viewings = tasks.filter((t) => t.category === 'viewing');
  const rents = tasks.filter((t) => t.category === 'rent');

  const pendingCalls = calls.filter((t) => !t.done).length;
  const pendingViewings = viewings.filter((t) => !t.done).length;
  const pendingRents = rents.filter((t) => !t.done);
  const remainingRentAmount = pendingRents.reduce((sum, t) => sum + t.amount, 0);

  const totalCount = tasks.length;
  const doneCount = tasks.filter((t) => t.done).length;
  const percent = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  dom.statCalls.textContent = String(pendingCalls);
  dom.statViewings.textContent = String(pendingViewings);
  dom.statRentAmount.textContent = formatSAR(remainingRentAmount);
  dom.statRentCount.textContent = `${pendingRents.length} متأخر`;
  dom.statDoneRatio.textContent = `${doneCount} من ${totalCount}`;

  dom.progressText.textContent = `خلصت ${doneCount} من ${totalCount} مهام`;
  dom.progressPercent.textContent = `${percent}%`;
  dom.progressFill.style.width = `${percent}%`;

  renderTaskList(dom.officeCallsList, calls);
  renderTaskList(dom.officeViewingsList, viewings);
  renderTaskList(dom.officeRentsList, rents);
}

function renderTaskList(container, list) {
  container.innerHTML = '';

  list.forEach((task) => {
    const card = document.createElement('div');
    card.className = `task-card ${task.done ? 'is-done' : ''}`;

    let badgeHtml = '';
    if (task.done) {
      badgeHtml = '<span class="task-badge done-badge">منجزة</span>';
    } else if (task.category === 'viewing') {
      badgeHtml = `<span class="task-badge">${task.time}</span>`;
    } else if (task.category === 'rent') {
      badgeHtml = `<span class="task-badge overdue-badge">متأخر ${task.daysOverdue} يوم</span>`;
    } else {
      badgeHtml = '<span class="task-badge">اتصال</span>';
    }

    const extraInfo =
      task.category === 'rent'
        ? `المبلغ المتأخر: <strong>${formatSAR(task.amount)}</strong>`
        : task.category === 'viewing'
        ? `الوقت: ${task.time} · قيمة العقار: ${formatSAR(task.amount)}`
        : `قيمة العقار: ${formatSAR(task.amount)}`;

    card.innerHTML = `
      <div class="task-top">
        <div class="task-client">${task.clientName}</div>
        ${badgeHtml}
      </div>
      <div class="task-detail">${task.propertyTitle}</div>
      <div class="task-detail">${extraInfo}</div>
      <div class="task-phone">${task.phone} (رقم تجريبي)</div>
      <div class="task-actions">
        <button class="btn-gold js-office-wa" type="button" data-id="${task.id}">
          رسالة واتساب جاهزة
        </button>
        <button class="btn-done ${task.done ? 'done-state' : ''} js-office-done" type="button" data-id="${task.id}">
          ${task.done ? 'تراجع' : 'تم'}
        </button>
      </div>
    `;

    container.appendChild(card);
  });

  container.querySelectorAll('.js-office-wa').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      const task = state.officeTasks.find((t) => t.id === id);
      if (task) openOfficeWhatsAppModal(task);
    });
  });

  container.querySelectorAll('.js-office-done').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      const task = state.officeTasks.find((t) => t.id === id);
      if (task) {
        task.done = !task.done;
        renderOfficeDashboard();
      }
    });
  });
}

function openOfficeWhatsAppModal(task) {
  let message = '';
  if (task.category === 'rent') {
    message = `السلام عليكم أستاذ ${task.clientName}،\nنذكركم بلطف بموعد سداد الإيجار المستحق لـ (${task.propertyTitle}) بمبلغ ${formatSAR(task.amount)} (متأخر ${task.daysOverdue} يوم).\nيرجى التواصل معنا عند التحويل. شكرًا لتعاونكم — مساحة العقار.`;
  } else if (task.category === 'viewing') {
    message = `السلام عليكم أستاذ ${task.clientName}،\nنؤكد موعد معاينة عقار (${task.propertyTitle}) بقيمة ${formatSAR(task.amount)} اليوم الساعة ${task.time}.\nفي انتظار تشريفكم — مساحة العقار.`;
  } else {
    message = `السلام عليكم أستاذ ${task.clientName}،\nمعكم مكتب مساحة العقار بخصوص استفساركم عن (${task.propertyTitle}) بقيمة ${formatSAR(task.amount)}.\nيسعدنا تواصلكم لتحديد الخطوة المناسبة.`;
  }

  openWhatsAppModal({
    title: `رسالة واتساب جاهزة — ${task.clientName}`,
    message,
    showReviewNotice: true,
  });
}

/* ==================== المساعد العقاري ==================== */
function openAssistantModal() {
  const maxInstallment = Math.round(calcMaxInstallment(state.monthlyIncome));
  const purchasePower = calcPurchasePower(state.monthlyIncome);

  dom.assistantSummaryBox.innerHTML = `
    <div>الدخل المحدد حاليًا: <strong>${formatSAR(state.monthlyIncome)}</strong> (حساب تقديري)</div>
    <div>أقصى قسط (45%): <strong>${formatSAR(maxInstallment)}</strong></div>
    <div>قدرة الشراء التقديرية: <strong>${formatSAR(purchasePower)}</strong></div>
  `;
  dom.assistantModal.classList.remove('hidden');
}

function closeAssistantModal() {
  dom.assistantModal.classList.add('hidden');
}

function handleInitialHash() {
  const hash = window.location.hash;
  if (hash && hash.startsWith('#property-')) {
    const id = Number(hash.replace('#property-', ''));
    const prop = PROPERTIES_DATA.find((p) => p.id === id);
    if (prop) openPropertyModal(prop);
  }
}

document.addEventListener('DOMContentLoaded', init);

