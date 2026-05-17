(function () {
  const STORAGE_KEYS = {
    documents: "coach_appointment_calendar_billing_documents",
    payments: "coach_appointment_calendar_billing_payments",
    appointments: "coach_appointment_calendar_appointments"
  };

  function safeJsonParse(value, fallback) {
    if (!value) return fallback;
    try {
      const parsed = JSON.parse(value);
      return parsed ?? fallback;
    } catch {
      return fallback;
    }
  }

  function readJson(key, fallback) {
    try {
      return safeJsonParse(window.localStorage.getItem(key), fallback);
    } catch {
      return fallback;
    }
  }

  function safeLocalStorageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
      return true;
    } catch {
      window.alert("Storage is full or unavailable on this device. Export a backup first, then clear old data.");
      return false;
    }
  }

  function notifyPersistentDataChanged(key) {
    try {
      window.CalApptSync?.syncLocalKey?.(key);
    } catch {}

    try {
      window.dispatchEvent(new CustomEvent("calappt:local-data-changed", {
        detail: { key }
      }));
    } catch {}
  }

  function writeJson(key, value) {
    const didWrite = safeLocalStorageSet(key, JSON.stringify(value));
    if (didWrite) {
      notifyPersistentDataChanged(key);
    }
    return didWrite;
  }

  function createId(prefix) {
    const safePrefix = String(prefix || "id").replace(/[^\w-]/g, "") || "id";
    return `${safePrefix}_${Date.now().toString(36)}_${Math.random().toString(16).slice(2, 10)}`;
  }

  function normalizeAmountCents(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return 0;
    return Math.max(0, Math.round(number));
  }

  function formatDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function normalizeDateKey(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : "";
  }

  function normalizeLineItem(item) {
    const description = String(item?.description ?? "").trim();
    const quantity = Number(item?.quantity);
    const qty = Number.isFinite(quantity) && quantity > 0 ? quantity : 1;
    return {
      id: item?.id || createId("li"),
      description: description || "Service",
      quantity: qty,
      unitPriceCents: normalizeAmountCents(item?.unitPriceCents)
    };
  }

  function normalizeDocument(doc) {
    const docType = String(doc?.docType || "").toLowerCase() === "estimate" ? "estimate" : "invoice";
    const statusRaw = String(doc?.status || "").toLowerCase();
    const status = docType === "estimate"
      ? (statusRaw === "sent" || statusRaw === "accepted" || statusRaw === "declined" ? statusRaw : "draft")
      : (statusRaw === "draft" || statusRaw === "sent" || statusRaw === "paid" || statusRaw === "void" ? statusRaw : "sent");

    const lineItemsRaw = Array.isArray(doc?.lineItems) ? doc.lineItems : [];
    const lineItems = lineItemsRaw.map(normalizeLineItem).filter(Boolean);

    const issueDateKey = normalizeDateKey(doc?.issueDateKey) || normalizeDateKey(doc?.dateKey) || "";
    const dueDateKey = normalizeDateKey(doc?.dueDateKey) || issueDateKey;

    return {
      id: doc?.id || createId(docType === "estimate" ? "est" : "inv"),
      docType,
      status,
      customerId: String(doc?.customerId || doc?.entryId || doc?.customer_id || "").trim(),
      sourceType: doc?.sourceType ? String(doc.sourceType) : (doc?.appointmentId ? "appointment" : ""),
      sourceId: String(doc?.sourceId || doc?.appointmentId || "").trim(),
      issueDateKey,
      dueDateKey,
      lineItems,
      note: String(doc?.note || "").trim(),
      createdAt: String(doc?.createdAt || "").trim() || new Date().toISOString()
    };
  }

  function normalizePayment(payment) {
    return {
      id: payment?.id || createId("pay"),
      documentId: String(payment?.documentId || payment?.invoiceId || "").trim(),
      customerId: String(payment?.customerId || "").trim(),
      dateKey: normalizeDateKey(payment?.dateKey) || "",
      amountCents: normalizeAmountCents(payment?.amountCents),
      note: String(payment?.note || "").trim(),
      createdAt: String(payment?.createdAt || "").trim() || new Date().toISOString()
    };
  }

  function readDocuments() {
    const parsed = readJson(STORAGE_KEYS.documents, []);
    return Array.isArray(parsed) ? parsed.map(normalizeDocument) : [];
  }

  function writeDocuments(documents) {
    const list = Array.isArray(documents) ? documents.map(normalizeDocument) : [];
    return writeJson(STORAGE_KEYS.documents, list);
  }

  function readPayments() {
    const parsed = readJson(STORAGE_KEYS.payments, []);
    return Array.isArray(parsed) ? parsed.map(normalizePayment) : [];
  }

  function writePayments(payments) {
    const list = Array.isArray(payments) ? payments.map(normalizePayment) : [];
    return writeJson(STORAGE_KEYS.payments, list);
  }

  function computeDocumentTotalCents(doc) {
    const lineItems = Array.isArray(doc?.lineItems) ? doc.lineItems : [];
    return lineItems.reduce((acc, item) => {
      const qty = Number(item?.quantity);
      const unit = Number(item?.unitPriceCents);
      if (!Number.isFinite(qty) || !Number.isFinite(unit)) return acc;
      return acc + Math.round(qty * unit);
    }, 0);
  }

  function computeDocumentPaidCents(documentId, payments) {
    const list = Array.isArray(payments) ? payments : [];
    return list
      .filter((payment) => payment?.documentId === documentId)
      .reduce((acc, payment) => acc + normalizeAmountCents(payment?.amountCents), 0);
  }

  function computeDocumentBalanceCents(doc, payments) {
    const total = normalizeAmountCents(computeDocumentTotalCents(doc));
    const paid = normalizeAmountCents(computeDocumentPaidCents(doc?.id, payments));
    return Math.max(0, total - paid);
  }

  function isDocumentBillable(doc) {
    if (!doc) return false;
    if (String(doc.docType || "") !== "invoice") return false;
    return String(doc.status || "") !== "void";
  }

  function isDocumentPastDue(doc, now = new Date()) {
    const dueKey = normalizeDateKey(doc?.dueDateKey);
    if (!dueKey) return false;
    const todayKey = formatDateKey(now);
    return dueKey < todayKey;
  }

  function ensureMigrationFromAppointments(options = {}) {
    const force = Boolean(options.force);
    const appointmentsRaw = readJson(STORAGE_KEYS.appointments, []);
    const appointments = Array.isArray(appointmentsRaw) ? appointmentsRaw.slice() : [];
    let documents = readDocuments();
    let payments = readPayments();

    const hadDocs = documents.length > 0;
    const hadPayments = payments.length > 0;
    if (!force && (hadDocs || hadPayments)) {
      // Still ensure any appointment with amount links to a document.
    }

    const docsById = new Map(documents.map((doc) => [doc.id, doc]));
    const docsBySource = new Map(
      documents
        .filter((doc) => doc.sourceType && doc.sourceId)
        .map((doc) => [`${doc.sourceType}:${doc.sourceId}`, doc])
    );

    const existingPaymentKeys = new Set(
      payments
        .filter((payment) => payment?.documentId && payment?.amountCents)
        .map((payment) => `${payment.documentId}:${payment.amountCents}:${payment.dateKey || ""}`)
    );

    let appointmentsChanged = false;
    let docsChanged = false;
    let paymentsChanged = false;

    const nextAppointments = appointments.map((appt) => {
      if (!appt) return appt;
      const entryType = String(appt.entryType || "customer").toLowerCase();
      if (entryType !== "customer") return appt;
      const apptStatus = String(appt.status || "").toLowerCase();
      const appointmentIsBillable = apptStatus !== "canceled" && apptStatus !== "refunded";
      const amountCents = normalizeAmountCents(appt.amountCents);
      const wasPaid = Boolean(appt.isPaid);
      const hasMoney = amountCents > 0;
      if (!hasMoney) return appt;

      const linkedId = String(appt.billingDocumentId || appt.billingDocId || appt.invoiceId || "").trim();
      const byLinked = linkedId ? docsById.get(linkedId) : null;
      const bySource = docsBySource.get(`appointment:${appt.id}`) || null;
      const existing = byLinked || bySource || null;

      let document = existing;
      if (!document) {
        document = normalizeDocument({
          id: createId("inv"),
          docType: "invoice",
          status: appointmentIsBillable ? "sent" : "void",
          customerId: String(appt.entryId || appt.customerId || "").trim(),
          sourceType: "appointment",
          sourceId: String(appt.id || "").trim(),
          issueDateKey: normalizeDateKey(appt.dateKey) || "",
          dueDateKey: normalizeDateKey(appt.dateKey) || "",
          lineItems: [
            { id: createId("li"), description: "Appointment", quantity: 1, unitPriceCents: amountCents }
          ],
          note: String(appt.note || "").trim()
        });
        documents.push(document);
        docsById.set(document.id, document);
        docsBySource.set(`appointment:${appt.id}`, document);
        docsChanged = true;
      } else {
        // Keep line item in sync with the legacy appointment amount.
        const lineItems = Array.isArray(document.lineItems) ? document.lineItems.slice() : [];
        const primary = lineItems[0] ? normalizeLineItem(lineItems[0]) : normalizeLineItem({ description: "Appointment" });
        primary.unitPriceCents = amountCents;
        primary.quantity = 1;
        const nextDoc = normalizeDocument({
          ...document,
          status: appointmentIsBillable ? document.status : "void",
          customerId: document.customerId || String(appt.entryId || appt.customerId || "").trim(),
          sourceType: document.sourceType || "appointment",
          sourceId: document.sourceId || String(appt.id || "").trim(),
          issueDateKey: normalizeDateKey(document.issueDateKey) || normalizeDateKey(appt.dateKey) || "",
          dueDateKey: normalizeDateKey(document.dueDateKey) || normalizeDateKey(appt.dateKey) || "",
          lineItems: [primary, ...lineItems.slice(1)],
          note: document.note || String(appt.note || "").trim()
        });
        if (JSON.stringify(nextDoc) !== JSON.stringify(document)) {
          documents = documents.map((entry) => entry.id === document.id ? nextDoc : entry);
          docsById.set(nextDoc.id, nextDoc);
          docsBySource.set(`appointment:${appt.id}`, nextDoc);
          document = nextDoc;
          docsChanged = true;
        }
      }

      const nextAppt = { ...appt, billingDocumentId: document.id };
      if (String(appt.billingDocumentId || "") !== document.id) {
        appointmentsChanged = true;
      }

      // Migrate legacy "paid" flag into a payment record if needed.
      if (wasPaid && appointmentIsBillable) {
        const total = computeDocumentTotalCents(document);
        const key = `${document.id}:${total}:${normalizeDateKey(appt.dateKey) || ""}`;
        if (total > 0 && !existingPaymentKeys.has(key)) {
          payments.push(normalizePayment({
            id: createId("pay"),
            documentId: document.id,
            customerId: document.customerId,
            dateKey: normalizeDateKey(appt.dateKey) || "",
            amountCents: total,
            note: "Migrated payment"
          }));
          existingPaymentKeys.add(key);
          paymentsChanged = true;
        }
      }

      return nextAppt;
    });

    if (appointmentsChanged) {
      const wrote = writeJson(STORAGE_KEYS.appointments, nextAppointments);
      if (!wrote) return { ok: false, documents, payments };
    }
    if (docsChanged) {
      const wrote = writeDocuments(documents);
      if (!wrote) return { ok: false, documents, payments };
    }
    if (paymentsChanged) {
      const wrote = writePayments(payments);
      if (!wrote) return { ok: false, documents, payments };
    }

    return { ok: true, documents, payments };
  }

  function syncAppointmentsFromBilling() {
    const appointmentsRaw = readJson(STORAGE_KEYS.appointments, []);
    const appointments = Array.isArray(appointmentsRaw) ? appointmentsRaw.slice() : [];
    const documents = readDocuments();
    const payments = readPayments();

    const docsById = new Map(documents.map((doc) => [doc.id, doc]));
    const docsBySource = new Map(
      documents
        .filter((doc) => doc.sourceType && doc.sourceId)
        .map((doc) => [`${doc.sourceType}:${doc.sourceId}`, doc])
    );

    let changed = false;
    const nextAppointments = appointments.map((appt) => {
      if (!appt) return appt;
      const entryType = String(appt.entryType || "customer").toLowerCase();
      if (entryType !== "customer") return appt;
      const linkedId = String(appt.billingDocumentId || appt.billingDocId || appt.invoiceId || "").trim();
      const doc = (linkedId ? docsById.get(linkedId) : null) || docsBySource.get(`appointment:${appt.id}`) || null;
      if (!doc) return appt;

      const total = computeDocumentTotalCents(doc);
      const balance = computeDocumentBalanceCents(doc, payments);
      const isPaid = total > 0 && balance === 0;

      const next = {
        ...appt,
        billingDocumentId: doc.id,
        amountCents: total,
        isPaid
      };

      if (String(appt.billingDocumentId || "") !== doc.id) changed = true;
      if (normalizeAmountCents(appt.amountCents) !== total) changed = true;
      if (Boolean(appt.isPaid) !== isPaid) changed = true;

      return next;
    });

    if (!changed) return { ok: true, changed: false };
    const wrote = writeJson(STORAGE_KEYS.appointments, nextAppointments);
    return { ok: wrote, changed: wrote };
  }

  window.CalApptBilling = {
    STORAGE_KEYS,
    readDocuments,
    writeDocuments,
    readPayments,
    writePayments,
    normalizeDocument,
    normalizePayment,
    normalizeLineItem,
    normalizeAmountCents,
    computeDocumentTotalCents,
    computeDocumentPaidCents,
    computeDocumentBalanceCents,
    isDocumentBillable,
    isDocumentPastDue,
    formatDateKey,
    ensureMigrationFromAppointments,
    syncAppointmentsFromBilling
  };
})();
