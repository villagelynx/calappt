(function () {
  const STORAGE_KEY = "coach_appointment_calendar_branding_settings";

  const DEFAULTS = Object.freeze({
    businessName: "",
    logoDataUrl: "",
    accent: "",
    accentDeep: "",
    currency: "USD",
    timeZone: "",
    receiptFooter: "",
    confirmationTemplate: "",
    paymentReminderTemplate: ""
  });

  function safeJsonParse(value, fallback) {
    if (!value) return fallback;
    try {
      const parsed = JSON.parse(value);
      return parsed ?? fallback;
    } catch {
      return fallback;
    }
  }

  function normalizeString(value) {
    return String(value ?? "").trim();
  }

  function normalizeHex(value, fallback = "") {
    const raw = normalizeString(value);
    if (!raw) return fallback;
    const normalized = raw.startsWith("#") ? raw : `#${raw}`;
    if (!/^#[0-9a-fA-F]{6}$/.test(normalized)) return fallback;
    return normalized;
  }

  function normalizeCurrency(value, fallback = "USD") {
    const raw = normalizeString(value).toUpperCase();
    if (!raw) return fallback;
    if (!/^[A-Z]{3}$/.test(raw)) return fallback;
    return raw;
  }

  function normalizeSettings(input) {
    const data = input && typeof input === "object" ? input : {};
    return {
      businessName: normalizeString(data.businessName),
      logoDataUrl: normalizeString(data.logoDataUrl || data.logo),
      accent: normalizeHex(data.accent, ""),
      accentDeep: normalizeHex(data.accentDeep, ""),
      currency: normalizeCurrency(data.currency, DEFAULTS.currency),
      timeZone: normalizeString(data.timeZone),
      receiptFooter: normalizeString(data.receiptFooter),
      confirmationTemplate: normalizeString(data.confirmationTemplate),
      paymentReminderTemplate: normalizeString(data.paymentReminderTemplate)
    };
  }

  function readSettings() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed = safeJsonParse(raw, {});
      return normalizeSettings({ ...DEFAULTS, ...parsed });
    } catch {
      return normalizeSettings(DEFAULTS);
    }
  }

  function writeSettings(nextSettings) {
    const normalized = normalizeSettings({ ...DEFAULTS, ...(nextSettings || {}) });
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      return { ok: true, settings: normalized };
    } catch {
      window.alert("Storage is full or unavailable on this device. Export a backup first, then clear old data.");
      return { ok: false, settings: normalized };
    }
  }

  function getBusinessName(settings) {
    const name = normalizeString(settings?.businessName);
    return name || "CalAppt";
  }

  function formatMoneyCents(amountCents, options = {}) {
    const cents = Number(amountCents);
    const safeCents = Number.isFinite(cents) ? cents : 0;
    const settings = options.settings || readSettings();
    const currency = normalizeCurrency(options.currency || settings.currency, DEFAULTS.currency);
    const value = safeCents / 100;
    const locale = options.locale || undefined;
    const currencyDisplay = options.currencyDisplay || "symbol";
    const minFractionDigits = Number.isFinite(options.minimumFractionDigits) ? options.minimumFractionDigits : 2;
    const maxFractionDigits = Number.isFinite(options.maximumFractionDigits) ? options.maximumFractionDigits : 2;

    try {
      const formatter = new Intl.NumberFormat(locale, {
        style: "currency",
        currency,
        currencyDisplay,
        minimumFractionDigits: minFractionDigits,
        maximumFractionDigits: maxFractionDigits
      });
      return formatter.format(value);
    } catch {
      const dollars = (safeCents / 100).toFixed(2);
      return `$${dollars}`;
    }
  }

  function applyCssVars(settings) {
    const root = document.documentElement;
    if (!root) return;
    if (settings.accent) root.style.setProperty("--accent", settings.accent);
    if (settings.accentDeep) root.style.setProperty("--accent-deep", settings.accentDeep);
  }

  function applyBrandingText(settings) {
    const businessName = getBusinessName(settings);
    document.querySelectorAll("[data-brand-name='true']").forEach((node) => {
      node.textContent = businessName;
    });

    const hasCustomName = normalizeString(settings.businessName);
    if (hasCustomName && document.title) {
      const replaced = document.title.replace(/CalAppt(\.com)?/gi, businessName).trim();
      document.title = replaced && replaced !== document.title ? replaced : document.title;
      if (!document.title.includes(businessName)) {
        document.title = `${document.title} · ${businessName}`;
      }

      const metaAppName = document.querySelector('meta[name="application-name"]');
      if (metaAppName) metaAppName.setAttribute("content", businessName);
      const metaAppleTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]');
      if (metaAppleTitle) metaAppleTitle.setAttribute("content", businessName);
    }
  }

  function applyBrandingLogos(settings) {
    const logo = normalizeString(settings.logoDataUrl);
    if (!logo) return;
    document.querySelectorAll("img[data-brand-logo='true']").forEach((img) => {
      img.src = logo;
    });
  }

  function renderTemplate(template, context) {
    const body = normalizeString(template);
    if (!body) return "";
    const safeContext = context && typeof context === "object" ? context : {};
    return body.replace(/\{(\w+)\}/g, (match, key) => {
      if (!(key in safeContext)) return match;
      return String(safeContext[key] ?? "");
    });
  }

  function getConfirmationMessage(context, settings = readSettings()) {
    const template = normalizeString(settings.confirmationTemplate);
    if (!template) return "";
    return renderTemplate(template, {
      businessName: getBusinessName(settings),
      ...context
    });
  }

  function getPaymentReminderMessage(context, settings = readSettings()) {
    const template = normalizeString(settings.paymentReminderTemplate);
    if (!template) return "";
    return renderTemplate(template, {
      businessName: getBusinessName(settings),
      ...context
    });
  }

  function applyBranding(settings = readSettings()) {
    applyCssVars(settings);
    applyBrandingText(settings);
    applyBrandingLogos(settings);
  }

  window.CalApptBranding = {
    STORAGE_KEY,
    DEFAULTS,
    readSettings,
    writeSettings,
    applyBranding,
    getBusinessName,
    formatMoneyCents,
    renderTemplate,
    getConfirmationMessage,
    getPaymentReminderMessage
  };

  try {
    applyBranding(readSettings());
  } catch {}
})();
