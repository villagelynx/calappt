(function () {
  const CONFIG_GLOBALS = ["CALAPPT_SUPABASE_CONFIG", "CalApptSupabaseConfig"];
  const META_STORAGE_KEY = "coach_appointment_calendar_supabase_sync_meta";
  const LOCAL_CHANGE_EVENT = "calappt:local-data-changed";
  const REMOTE_CHANGE_EVENT = "calappt:remote-sync";
  const DEFAULT_TABLE = "calappt_sync";
  const DEFAULT_SCHEMA = "public";
  const DEFAULT_KEY_COLUMN = "storage_key";
  const DEFAULT_PAYLOAD_COLUMN = "payload";
  const DEFAULT_UPDATED_AT_COLUMN = "updated_at";
  const DEFAULT_CLIENT_ID_COLUMN = "client_id";
  const POLL_INTERVAL_MS = 15000;
  const LOCAL_SCAN_INTERVAL_MS = 5000;
  const RETRY_BASE_DELAY_MS = 3000;
  const RETRY_MAX_DELAY_MS = 30000;

  const DEFAULT_SYNC_KEYS = [
    "coach_appointment_calendar_customers",
    "coach_appointment_calendar_sports",
    "coach_appointment_calendar_tasks",
    "coach_appointment_calendar_appointments",
    "coach_appointment_calendar_billing_documents",
    "coach_appointment_calendar_billing_payments"
  ];

  const state = {
    client: null,
    channel: null,
    config: null,
    clientId: "",
    isStarted: false,
    isPulling: false,
    isApplyingRemote: false,
    pendingLocalKeys: new Set(),
    pushTimers: new Map(),
    localValueSignatures: new Map(),
    retryTimer: null,
    retryAttempt: 0,
    startRetryTimer: null,
    pollTimer: null,
    localScanTimer: null
  };

  function readGlobalConfig() {
    for (const name of CONFIG_GLOBALS) {
      const value = window[name];
      if (value && typeof value === "object") return value;
    }
    return null;
  }

  function readMetaConfig() {
    const readMeta = (name) => {
      try {
        return document.querySelector(`meta[name="${name}"]`)?.getAttribute("content")?.trim() || "";
      } catch {
        return "";
      }
    };

    const url = readMeta("calappt:supabase-url");
    const anonKey = readMeta("calappt:supabase-anon-key");
    if (!url || !anonKey) return null;

    return {
      url,
      anonKey,
      table: readMeta("calappt:supabase-table") || undefined,
      syncId: readMeta("calappt:supabase-sync-id") || undefined
    };
  }

  function readLocalConfig() {
    try {
      const raw = window.localStorage.getItem("coach_appointment_calendar_supabase_config");
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch {
      return null;
    }
  }

  function normalizeConfig(input) {
    const candidates = [
      input,
      readGlobalConfig(),
      readMetaConfig(),
      readLocalConfig()
    ];

    const source = candidates.find((candidate) => {
      if (!candidate || typeof candidate !== "object") return false;
      const url = String(candidate.url || candidate.supabaseUrl || "").trim();
      const anonKey = String(candidate.anonKey || candidate.key || candidate.supabaseAnonKey || "").trim();
      return Boolean(url && anonKey);
    });

    if (!source || typeof source !== "object") return null;

    const url = String(source.url || source.supabaseUrl || "").trim();
    const anonKey = String(source.anonKey || source.key || source.supabaseAnonKey || "").trim();
    if (!url || !anonKey) return null;

    const syncKeys = Array.isArray(source.syncKeys)
      ? source.syncKeys.map((key) => String(key || "").trim()).filter(Boolean)
      : DEFAULT_SYNC_KEYS.slice();

    return {
      url,
      anonKey,
      schema: String(source.schema || DEFAULT_SCHEMA).trim() || DEFAULT_SCHEMA,
      table: String(source.table || DEFAULT_TABLE).trim() || DEFAULT_TABLE,
      keyColumn: String(source.keyColumn || DEFAULT_KEY_COLUMN).trim() || DEFAULT_KEY_COLUMN,
      payloadColumn: String(source.payloadColumn || DEFAULT_PAYLOAD_COLUMN).trim() || DEFAULT_PAYLOAD_COLUMN,
      updatedAtColumn: String(source.updatedAtColumn || DEFAULT_UPDATED_AT_COLUMN).trim() || DEFAULT_UPDATED_AT_COLUMN,
      clientIdColumn: String(source.clientIdColumn || DEFAULT_CLIENT_ID_COLUMN).trim() || DEFAULT_CLIENT_ID_COLUMN,
      syncIdColumn: String(source.syncIdColumn || "").trim(),
      syncId: String(source.syncId || source.accountId || source.userId || "").trim(),
      onConflict: String(source.onConflict || "").trim(),
      syncKeys
    };
  }

  function getSupabaseFactory() {
    return window.supabase?.createClient || window.Supabase?.createClient || null;
  }

  function getClientId() {
    if (state.clientId) return state.clientId;

    const storageKey = "coach_appointment_calendar_sync_client_id";
    try {
      const existing = window.localStorage.getItem(storageKey);
      if (existing) {
        state.clientId = existing;
        return state.clientId;
      }

      const generated = `client_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(storageKey, generated);
      state.clientId = generated;
      return state.clientId;
    } catch {
      state.clientId = `client_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      return state.clientId;
    }
  }

  function readMeta() {
    try {
      const raw = window.localStorage.getItem(META_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  function writeMeta(meta) {
    try {
      window.localStorage.setItem(META_STORAGE_KEY, JSON.stringify(meta || {}));
    } catch {}
  }

  function markSynced(storageKey, timestamp) {
    const key = String(storageKey || "").trim();
    if (!key) return;
    const meta = readMeta();
    meta[key] = String(timestamp || new Date().toISOString());
    writeMeta(meta);
  }

  function getSyncedAt(storageKey) {
    const value = readMeta()[storageKey];
    return typeof value === "string" ? value : "";
  }

  function shouldApplyRemoteRow(storageKey, remoteTimestamp) {
    const remoteValue = String(remoteTimestamp || "");
    if (!remoteValue) return true;
    return remoteValue !== getSyncedAt(storageKey);
  }

  function parseLocalStorageValue(storageKey) {
    const raw = window.localStorage.getItem(storageKey);
    if (raw === null) return null;

    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  }

  function readLocalStorageRaw(storageKey) {
    try {
      return window.localStorage.getItem(storageKey);
    } catch {
      return null;
    }
  }

  function rememberLocalSignature(storageKey) {
    state.localValueSignatures.set(storageKey, readLocalStorageRaw(storageKey));
  }

  function writeLocalStorageValue(storageKey, value) {
    if (value === null || typeof value === "undefined") {
      window.localStorage.removeItem(storageKey);
      rememberLocalSignature(storageKey);
      return;
    }

    if (typeof value === "string") {
      window.localStorage.setItem(storageKey, value);
      rememberLocalSignature(storageKey);
      return;
    }

    window.localStorage.setItem(storageKey, JSON.stringify(value));
    rememberLocalSignature(storageKey);
  }

  function dispatchRemoteChange(storageKey) {
    try {
      window.dispatchEvent(new CustomEvent(REMOTE_CHANGE_EVENT, {
        detail: {
          key: storageKey,
          source: "supabase"
        }
      }));
    } catch {}
  }

  function isSyncKey(storageKey) {
    const key = String(storageKey || "").trim();
    return Boolean(key && state.config?.syncKeys?.includes(key));
  }

  function buildBaseRow(storageKey, timestamp) {
    const config = state.config;
    const row = {
      [config.keyColumn]: storageKey,
      [config.payloadColumn]: parseLocalStorageValue(storageKey),
      [config.updatedAtColumn]: timestamp,
      [config.clientIdColumn]: getClientId()
    };

    if (config.syncIdColumn && config.syncId) {
      row[config.syncIdColumn] = config.syncId;
    }

    return row;
  }

  function selectColumns() {
    const config = state.config;
    const columns = [
      config.keyColumn,
      config.payloadColumn,
      config.updatedAtColumn,
      config.clientIdColumn
    ];

    if (config.syncIdColumn) columns.push(config.syncIdColumn);
    return Array.from(new Set(columns)).join(",");
  }

  function applySyncIdFilter(query) {
    const config = state.config;
    if (!config.syncIdColumn || !config.syncId) return query;
    return query.eq(config.syncIdColumn, config.syncId);
  }

  async function pushLocalKeyNow(storageKey) {
    if (!state.client || !state.config || !isSyncKey(storageKey) || state.isApplyingRemote) return;

    const timestamp = new Date().toISOString();
    const row = buildBaseRow(storageKey, timestamp);
    const onConflict = state.config.onConflict
      || (state.config.syncIdColumn ? `${state.config.syncIdColumn},${state.config.keyColumn}` : state.config.keyColumn);
    const { data, error } = await state.client
      .from(state.config.table)
      .upsert(row, { onConflict })
      .select(selectColumns())
      .maybeSingle();

    if (error) {
      throw error;
    }

    markSynced(storageKey, data?.[state.config.updatedAtColumn] || timestamp);
    rememberLocalSignature(storageKey);
    state.retryAttempt = 0;
  }

  function scheduleRetryFlush() {
    if (!state.isStarted || state.retryTimer || !state.pendingLocalKeys.size) return;
    const attempt = Math.max(0, state.retryAttempt);
    const delay = Math.min(RETRY_MAX_DELAY_MS, RETRY_BASE_DELAY_MS * (2 ** attempt));
    state.retryAttempt = Math.min(attempt + 1, 5);

    state.retryTimer = window.setTimeout(async () => {
      state.retryTimer = null;
      try {
        await flushPendingLocalKeys();
      } catch (error) {
        if (window.console?.warn) {
          window.console.warn("CalAppt Supabase sync retry flush failed", error);
        }
        scheduleRetryFlush();
      }
    }, delay);
  }

  function syncLocalKey(storageKey, options = {}) {
    const key = String(storageKey || "").trim();
    if (!key || !isSyncKey(key) || state.isApplyingRemote) return;

    if (!state.isStarted || state.isPulling) {
      state.pendingLocalKeys.add(key);
      return;
    }

    const delay = Number.isFinite(options.delay) ? Math.max(0, options.delay) : 150;
    const existingTimer = state.pushTimers.get(key);
    if (existingTimer) {
      window.clearTimeout(existingTimer);
    }

    const timer = window.setTimeout(async () => {
      state.pushTimers.delete(key);
      try {
        await pushLocalKeyNow(key);
      } catch (error) {
        state.pendingLocalKeys.add(key);
        scheduleRetryFlush();
        if (window.console?.warn) {
          window.console.warn("CalAppt Supabase sync push failed", error);
        }
      }
    }, delay);

    state.pushTimers.set(key, timer);
  }

  async function flushPendingLocalKeys() {
    if (!state.pendingLocalKeys.size) return;

    const keys = Array.from(state.pendingLocalKeys);
    state.pendingLocalKeys.clear();

    for (const key of keys) {
      try {
        await pushLocalKeyNow(key);
      } catch (error) {
        state.pendingLocalKeys.add(key);
        if (window.console?.warn) {
          window.console.warn("CalAppt Supabase sync retry failed", error);
        }
      }
    }

    if (state.pendingLocalKeys.size) {
      scheduleRetryFlush();
    } else {
      state.retryAttempt = 0;
    }
  }

  function applyRemoteRow(row) {
    const config = state.config;
    if (!row || typeof row !== "object") return;

    const storageKey = String(row[config.keyColumn] || "").trim();
    if (!isSyncKey(storageKey)) return;

    const remoteClientId = String(row[config.clientIdColumn] || "");
    const remoteTimestamp = String(row[config.updatedAtColumn] || "");
    if (remoteClientId && remoteClientId === getClientId()) {
      markSynced(storageKey, remoteTimestamp || new Date().toISOString());
      return;
    }

    if (!shouldApplyRemoteRow(storageKey, remoteTimestamp)) return;

    state.isApplyingRemote = true;
    try {
      writeLocalStorageValue(storageKey, row[config.payloadColumn]);
      markSynced(storageKey, remoteTimestamp || new Date().toISOString());
      dispatchRemoteChange(storageKey);
    } finally {
      state.isApplyingRemote = false;
    }
  }

  function applyRemoteDelete(row) {
    const config = state.config;
    if (!row || typeof row !== "object") return;

    const storageKey = String(row[config.keyColumn] || "").trim();
    if (!isSyncKey(storageKey)) return;

    state.isApplyingRemote = true;
    try {
      window.localStorage.removeItem(storageKey);
      rememberLocalSignature(storageKey);
      markSynced(storageKey, new Date().toISOString());
      dispatchRemoteChange(storageKey);
    } finally {
      state.isApplyingRemote = false;
    }
  }

  async function pullRemoteState() {
    if (!state.client || !state.config) return;

    state.isPulling = true;
    try {
      let query = state.client
        .from(state.config.table)
        .select(selectColumns())
        .in(state.config.keyColumn, state.config.syncKeys);

      query = applySyncIdFilter(query);

      const { data, error } = await query;
      if (error) throw error;

      const remoteRows = Array.isArray(data) ? data : [];
      const remoteKeys = new Set();
      remoteRows.forEach((row) => {
        const key = String(row?.[state.config.keyColumn] || "").trim();
        if (key) remoteKeys.add(key);
        applyRemoteRow(row);
      });

      for (const key of state.config.syncKeys) {
        if (remoteKeys.has(key)) continue;
        try {
          if (window.localStorage.getItem(key) !== null) {
            state.pendingLocalKeys.add(key);
          }
        } catch {}
      }
    } finally {
      state.isPulling = false;
    }
  }

  function startPolling() {
    if (state.pollTimer) return;
    state.pollTimer = window.setInterval(async () => {
      if (!state.isStarted || state.isPulling) return;
      try {
        await pullRemoteState();
        await flushPendingLocalKeys();
      } catch (error) {
        if (window.console?.warn) {
          window.console.warn("CalAppt Supabase sync poll failed", error);
        }
        scheduleRetryFlush();
      }
    }, POLL_INTERVAL_MS);
  }

  function startLocalChangeScan() {
    if (state.localScanTimer) return;
    state.config.syncKeys.forEach((key) => {
      if (!state.localValueSignatures.has(key)) {
        rememberLocalSignature(key);
      }
    });

    state.localScanTimer = window.setInterval(() => {
      if (!state.isStarted || state.isPulling || state.isApplyingRemote) return;
      state.config.syncKeys.forEach((key) => {
        const current = readLocalStorageRaw(key);
        if (!state.localValueSignatures.has(key)) {
          state.localValueSignatures.set(key, current);
          return;
        }
        if (state.localValueSignatures.get(key) === current) return;
        state.localValueSignatures.set(key, current);
        syncLocalKey(key, { delay: 100 });
      });
    }, LOCAL_SCAN_INTERVAL_MS);
  }

  function scheduleStartRetry(inputConfig) {
    if (state.startRetryTimer) return;
    state.startRetryTimer = window.setTimeout(() => {
      state.startRetryTimer = null;
      start(inputConfig);
    }, RETRY_MAX_DELAY_MS);
  }

  function subscribeToRemoteChanges() {
    if (!state.client || !state.config || state.channel) return;

    const filter = state.config.syncIdColumn && state.config.syncId
      ? `${state.config.syncIdColumn}=eq.${state.config.syncId}`
      : undefined;

    const changes = {
      event: "*",
      schema: state.config.schema,
      table: state.config.table
    };

    if (filter) changes.filter = filter;

    state.channel = state.client
      .channel(`calappt-sync-${state.config.table}-${state.config.syncId || "default"}`)
      .on("postgres_changes", changes, (payload) => {
        if (payload?.eventType === "DELETE") {
          applyRemoteDelete(payload.old);
          return;
        }
        applyRemoteRow(payload?.new);
      })
      .subscribe();
  }

  async function start(inputConfig) {
    const config = normalizeConfig(inputConfig);
    if (!config) return { enabled: false, reason: "missing-config" };

    const createClient = getSupabaseFactory();
    if (typeof createClient !== "function") {
      return { enabled: false, reason: "missing-supabase-client" };
    }

    state.config = config;
    getClientId();

    if (!state.client) {
      state.client = createClient(config.url, config.anonKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false
        }
      });
    }

    try {
      await pullRemoteState();
      state.isStarted = true;
      subscribeToRemoteChanges();
      await flushPendingLocalKeys();
      startPolling();
      startLocalChangeScan();
      return { enabled: true };
    } catch (error) {
      state.isStarted = false;
      if (window.console?.warn) {
        window.console.warn("CalAppt Supabase sync failed to start", error);
      }
      scheduleStartRetry(inputConfig || config);
      return { enabled: false, reason: "start-failed", error };
    }
  }

  async function stop() {
    state.pushTimers.forEach((timer) => window.clearTimeout(timer));
    state.pushTimers.clear();
    if (state.retryTimer) {
      window.clearTimeout(state.retryTimer);
      state.retryTimer = null;
    }
    if (state.startRetryTimer) {
      window.clearTimeout(state.startRetryTimer);
      state.startRetryTimer = null;
    }
    if (state.pollTimer) {
      window.clearInterval(state.pollTimer);
      state.pollTimer = null;
    }
    if (state.localScanTimer) {
      window.clearInterval(state.localScanTimer);
      state.localScanTimer = null;
    }

    if (state.channel && state.client?.removeChannel) {
      try {
        await state.client.removeChannel(state.channel);
      } catch {}
    }

    state.channel = null;
    state.client = null;
    state.isStarted = false;
  }

  window.addEventListener(LOCAL_CHANGE_EVENT, (event) => {
    const key = event?.detail?.key || "";
    if (key) rememberLocalSignature(key);
    syncLocalKey(key);
  });

  window.addEventListener("online", () => {
    if (!state.isStarted) {
      start(state.config);
      return;
    }
    flushPendingLocalKeys().catch((error) => {
      if (window.console?.warn) {
        window.console.warn("CalAppt Supabase sync online flush failed", error);
      }
      scheduleRetryFlush();
    });
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || !state.isStarted) return;
    pullRemoteState()
      .then(() => flushPendingLocalKeys())
      .catch((error) => {
        if (window.console?.warn) {
          window.console.warn("CalAppt Supabase sync resume failed", error);
        }
        scheduleRetryFlush();
      });
  });

  window.CalApptSync = {
    start,
    stop,
    syncLocalKey,
    isEnabled: () => Boolean(state.isStarted),
    getConfig: () => state.config ? { ...state.config } : null
  };

  window.CalApptSync.start();
})();
