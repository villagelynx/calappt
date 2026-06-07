(function () {
  function readStoragePrefix() {
    try {
      return window.sessionStorage.getItem("calappt_storage_prefix") || "";
    } catch {
      return "";
    }
  }

  function readSessionValue(key) {
    try {
      return window.sessionStorage.getItem(key) || "";
    } catch {
      return "";
    }
  }

  // Safety: Sample mode is intended to be ephemeral (session-scoped) and should not leak into the
  // normal app experience. Some navigation flows (new-tab, BFCache restores, etc.) can retain a
  // sample sessionStorage snapshot. If we're top-level (not inside the sample viewer iframe),
  // clear sample flags so real user data + weather render correctly.
  (function maybeClearStaleSampleSession() {
    try {
      if (window.top !== window.self) return;
    } catch {
      // If we can't read `top` (should be rare for same-origin), assume top-level.
    }

    try {
      const keys = [
        "calappt_sample_preset",
        "calappt_storage_prefix",
        "calappt_sample_disable_cloud",
        "calappt_sample_disable_autosave"
      ];

      const hasSample = keys.some((k) => {
        try {
          return Boolean(String(window.sessionStorage.getItem(k) || "").trim());
        } catch {
          return false;
        }
      });
      if (!hasSample) return;

      keys.forEach((k) => {
        try {
          window.sessionStorage.removeItem(k);
        } catch {}
      });
    } catch {}
  })();

  const SAMPLE_PRESET = String(readSessionValue("calappt_sample_preset") || "").trim();
  const DISABLE_AUTOSAVE = String(readSessionValue("calappt_sample_disable_autosave") || "").trim() === "1";
  const IS_SAMPLE_MODE = Boolean(SAMPLE_PRESET);

  const STORAGE_PREFIX = readStoragePrefix();
  const withPrefix = (value) => `${STORAGE_PREFIX}${value}`;

  const STORAGE_KEYS = {
    customers: withPrefix("coach_appointment_calendar_customers"),
    sports: withPrefix("coach_appointment_calendar_sports"),
    tasks: withPrefix("coach_appointment_calendar_tasks"),
    appointments: withPrefix("coach_appointment_calendar_appointments"),
    weatherCity: withPrefix("coach_appointment_calendar_weather_city"),
    userEmail: withPrefix("coach_appointment_calendar_user_email"),
    autoBackups: withPrefix("coach_appointment_calendar_auto_backups"),
    autoBackupEnabled: withPrefix("coach_appointment_calendar_auto_backup_enabled"),
    scheduledAutosaveState: withPrefix("coach_appointment_calendar_scheduled_autosave_state"),
    leftMode: withPrefix("coach_appointment_calendar_left_mode"),
    selectedCustomerId: withPrefix("coach_appointment_calendar_selected_customer_id"),
    mobileViewMode: withPrefix("coach_appointment_calendar_mobile_view_mode"),
    statementMonth: withPrefix("coach_appointment_calendar_statement_month"),
    statementYear: withPrefix("coach_appointment_calendar_statement_year"),
    lastDailyAutosaveDate: withPrefix("coach_appointment_calendar_last_daily_autosave_date")
  };

  function maybeMigrateWeatherCityFromOtherPrefixes() {
    // Only attempt this in the real app (not samples).
    if (IS_SAMPLE_MODE) return;
    try {
      const suffix = "coach_appointment_calendar_weather_city";
      const targetKey = STORAGE_KEYS.weatherCity;
      const existing = String(window.localStorage.getItem(targetKey) || "").trim();
      if (existing) return;

      // If we are using a prefixed key (ex: stale sample prefix), first look for the base key.
      if (STORAGE_PREFIX) {
        const baseExisting = String(window.localStorage.getItem(suffix) || "").trim();
        if (baseExisting) {
          window.localStorage.setItem(targetKey, baseExisting);
          return;
        }
      }

      // Otherwise migrate the first non-empty match from any other prefix so weather doesn't appear "lost".
      const storage = window.localStorage;
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (!key || key === targetKey) continue;
        if (!String(key).endsWith(suffix)) continue;
        const value = String(storage.getItem(key) || "").trim();
        if (!value) continue;
        storage.setItem(targetKey, value);
        break;
      }
    } catch {}
  }

  maybeMigrateWeatherCityFromOtherPrefixes();

  function maybeMigrateUserEmailFromOtherPrefixes() {
    if (IS_SAMPLE_MODE) return;
    try {
      const suffix = "coach_appointment_calendar_user_email";
      const targetKey = STORAGE_KEYS.userEmail;
      const existing = String(window.localStorage.getItem(targetKey) || "").trim();
      if (existing) return;

      if (STORAGE_PREFIX) {
        const baseExisting = String(window.localStorage.getItem(suffix) || "").trim();
        if (baseExisting) {
          window.localStorage.setItem(targetKey, baseExisting);
          return;
        }
      }

      const storage = window.localStorage;
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (!key || key === targetKey) continue;
        if (!String(key).endsWith(suffix)) continue;
        const value = String(storage.getItem(key) || "").trim();
        if (!value) continue;
        storage.setItem(targetKey, value);
        break;
      }
    } catch {}
  }

  maybeMigrateUserEmailFromOtherPrefixes();

  const DEMO_KEYS = {
    disabled: withPrefix("coach_appointment_calendar_demo_disabled")
  };

  const BRANDING = window.CalApptBranding || null;
  const BRAND_SETTINGS = (() => {
    try {
      return BRANDING?.readSettings?.() || null;
    } catch {
      return null;
    }
  })();
  const BRAND_BUSINESS_NAME = BRANDING?.getBusinessName?.(BRAND_SETTINGS) || "CalAppt";
  const BRAND_LOGO_SRC = String(BRAND_SETTINGS?.logoDataUrl || "").trim() || "./apple-touch-icon.png";

  const TEMPLATE_KEYS = {
    selected: withPrefix("coach_appointment_calendar_business_template"),
    nudgeDismissed: withPrefix("coach_appointment_calendar_business_template_nudge_dismissed"),
    customTemplates: withPrefix("coach_appointment_calendar_custom_business_templates")
  };

  const DEFAULT_CUSTOMERS = [
    { id: "c1", name: "Ava Reynolds", sportId: "s1", cell: "604-555-0141", email: "ava.reynolds@example.com", note: "Weekly session", isSample: true },
    { id: "c2", name: "Mason Carter", sportId: "s1", cell: "604-555-0177", email: "mason.carter@example.com", note: "New client intake", isSample: true },
    { id: "c3", name: "Lila Thompson", sportId: "s2", cell: "604-555-0128", email: "lila.thompson@example.com", note: "On-site consult", isSample: true },
    { id: "c4", name: "Noah Patel", sportId: "s3", cell: "604-555-0194", email: "noah.patel@example.com", note: "Project review", isSample: true },
    { id: "c5", name: "Chloe Nguyen", sportId: "s4", cell: "604-555-0116", email: "chloe.nguyen@example.com", note: "Recurring appointment", isSample: true },
    { id: "c6", name: "Ethan Brooks", sportId: "s1", cell: "604-555-0182", email: "ethan.brooks@example.com", note: "Priority follow-up", isSample: true }
  ];
  const DEFAULT_SPORTS = [
    { id: "s1", name: "Tennis", iconKey: "tennis", color: "#49dcb1" },
    { id: "s2", name: "Pickleball", iconKey: "pickleball", color: "#8fd4ff" },
    { id: "s3", name: "Soccer", iconKey: "soccer", color: "#ffb84d" },
    { id: "s4", name: "Basketball", iconKey: "basketball", color: "#f4845f" }
  ];
  const SPORT_ICON_CHOICES = [
    { value: "tennis", label: "Tennis" },
    { value: "pickleball", label: "Pickleball" },
    { value: "soccer", label: "Soccer" },
    { value: "basketball", label: "Basketball" },
    { value: "baseball", label: "Baseball" },
    { value: "hockey", label: "Hockey" },
    { value: "swim", label: "Swimming" },
    { value: "fitness", label: "Fitness" }
  ];
	  const TASK_COLOR = "#8fd4ff";
	  const DRAWER_NEW_CUSTOMER_VALUE = "__new_customer__";
	  const MOBILE_BREAKPOINT = 780;
	  // Treat phone landscape as "mobile" too so the 2-day Week view + compact time labels apply.
	  // Many modern phones exceed the width breakpoint in landscape (e.g., ~932px wide) but still
	  // need the mobile layout. We gate the landscape rule to coarse pointers to avoid desktops.
	  const MOBILE_LANDSCAPE_HEIGHT_BREAKPOINT = 520;
	  const mobileMediaQuery = window.matchMedia(
	    `(max-width: ${MOBILE_BREAKPOINT}px), (max-height: ${MOBILE_LANDSCAPE_HEIGHT_BREAKPOINT}px) and (hover: none) and (pointer: coarse)`
	  );
  const MOBILE_VIEW_MODES = {
    day: "day",
    week: "week",
    month: "month",
    agenda: "agenda"
  };

  const SCHEDULE_START_MINUTES = 6 * 60;
  const SCHEDULE_END_MINUTES = 22 * 60;
  const SLOT_MINUTES = 30;
  const SLOT_HEIGHT = 34;
  const TIME_OPTIONS = buildTimeOptions(SCHEDULE_START_MINUTES, SCHEDULE_END_MINUTES, SLOT_MINUTES);
  const SCHEDULE_SLOTS = buildTimeOptions(SCHEDULE_START_MINUTES, SCHEDULE_END_MINUTES - SLOT_MINUTES, SLOT_MINUTES);
  const AUTO_BACKUP_MAX = 12;
  const AUTO_BACKUP_DEBOUNCE_MS = 2500;
  const AUTO_BACKUP_MIN_INTERVAL_MS = 2 * 60 * 1000;
  // Auto backups can involve large localStorage writes; on mobile (esp. iOS Safari) that can
  // temporarily block taps. Run only when the user pauses and drawers are closed.
  const AUTO_BACKUP_IDLE_BEFORE_RUN_MS = 900;
  const AUTO_BACKUP_BUSY_RETRY_MS = 1400;
  const AUTOSAVE_SCHEDULE_SLOTS = [
    { slotId: "00:00", hour: 0, minute: 0, label: "Midnight" },
    { slotId: "08:00", hour: 8, minute: 0, label: "8:00 AM" },
    { slotId: "16:00", hour: 16, minute: 0, label: "4:00 PM" }
  ];
  const AUTOSAVE_MIDNIGHT_KEEP_DAYS = 14;
  const AUTOSAVE_INTRADAY_KEEP_DAYS = 7;

  const elements = {
    prevWeekBtn: document.getElementById("prevWeekBtn"),
    nextWeekBtn: document.getElementById("nextWeekBtn"),
    todayBtn: document.getElementById("todayBtn"),
    todayDayBtn: document.getElementById("todayDayBtn"),
    desktopDayViewBtn: document.getElementById("desktopDayViewBtn"),
    desktopWeekViewBtn: document.getElementById("desktopWeekViewBtn"),
    desktopMonthViewBtn: document.getElementById("desktopMonthViewBtn"),
    manageBtn: document.getElementById("manageBtn"),
    sidebarBackupsBtn: document.getElementById("sidebarBackupsBtn"),
    agendaBtn: document.getElementById("agendaBtn"),
    mobileAgendaBtn: document.getElementById("mobileAgendaBtn"),
    mobilePrevWeekBtn: document.getElementById("mobilePrevWeekBtn"),
    mobileWeekTitle: document.getElementById("mobileWeekTitle"),
    mobileNextWeekBtn: document.getElementById("mobileNextWeekBtn"),
    mobilePrevNavBtn: document.getElementById("mobilePrevNavBtn"),
    mobileNextNavBtn: document.getElementById("mobileNextNavBtn"),
    mobileWeekCityLabel: document.getElementById("mobileWeekCityLabel"),
    mobileWeekWeatherBadge: document.getElementById("mobileWeekWeatherBadge"),
    voiceAddBtn: document.getElementById("voiceAddBtn"),
    addBtn: document.getElementById("addBtn"),
    menuBtn: document.getElementById("menuBtn"),
    menuPrevWeekBtn: document.getElementById("menuPrevWeekBtn"),
    menuNextWeekBtn: document.getElementById("menuNextWeekBtn"),
    emailAgendaBtn: document.getElementById("emailAgendaBtn"),
    emailFeaturesBtn: document.getElementById("emailFeaturesBtn"),
    exportBackupBtn: document.getElementById("exportBackupBtn"),
    shareBackupBtn: document.getElementById("shareBackupBtn"),
    importBackupInput: document.getElementById("importBackupInput"),
    mergeBackupInput: document.getElementById("mergeBackupInput"),
    exportGoogleBtn: document.getElementById("exportGoogleBtn"),
    exportMonthlyStatementBtn: document.getElementById("exportMonthlyStatementBtn"),
    exportYearlyStatementBtn: document.getElementById("exportYearlyStatementBtn"),
    monthPrevBtn: document.getElementById("monthPrevBtn"),
    monthLabel: document.getElementById("monthLabel"),
    monthNextBtn: document.getElementById("monthNextBtn"),
    weekLabel: document.getElementById("weekLabel"),
    desktopCityLabel: document.getElementById("desktopCityLabel"),
    desktopWeatherBadge: document.getElementById("desktopWeatherBadge"),
    desktopSetupSummary: document.getElementById("desktopSetupSummary"),
    desktopSetupTemplate: document.getElementById("desktopSetupTemplate"),
    desktopSetupCheck: document.getElementById("desktopSetupCheck"),
    leftPanelEyebrow: document.getElementById("leftPanelEyebrow"),
    showCustomersBtn: document.getElementById("showCustomersBtn"),
    showTasksBtn: document.getElementById("showTasksBtn"),
    customerModeSection: document.getElementById("customerModeSection"),
    taskModeSection: document.getElementById("taskModeSection"),
    customerForm: document.getElementById("customerForm"),
    customerEditId: document.getElementById("customerEditId"),
    customerFirstName: document.getElementById("customerFirstName"),
    customerSurname: document.getElementById("customerSurname"),
    customerCell: document.getElementById("customerCell"),
    customerEmail: document.getElementById("customerEmail"),
    customerNote: document.getElementById("customerNote"),
    customerPhotoInput: document.getElementById("customerPhotoInput"),
    customerPhotoPreview: document.getElementById("customerPhotoPreview"),
    customerClearPhotoBtn: document.getElementById("customerClearPhotoBtn"),
    customerSportId: document.getElementById("customerSportId"),
    customerSubmitBtn: document.getElementById("customerSubmitBtn"),
    customerCancelBtn: document.getElementById("customerCancelBtn"),
    customerDeleteBtn: document.getElementById("customerDeleteBtn"),
    sportForm: document.getElementById("sportForm"),
    sportEditId: document.getElementById("sportEditId"),
    sportName: document.getElementById("sportName"),
    sportIconKey: document.getElementById("sportIconKey"),
    sportColor: document.getElementById("sportColor"),
    sportSubmitBtn: document.getElementById("sportSubmitBtn"),
    sportCancelBtn: document.getElementById("sportCancelBtn"),
    sportDeleteBtn: document.getElementById("sportDeleteBtn"),
    sportTable: document.getElementById("sportTable"),
    sportCountChip: document.getElementById("sportCountChip"),
    customerPicker: document.getElementById("customerPicker"),
    customerList: document.getElementById("customerList"),
    customerCountChip: document.getElementById("customerCountChip"),
    taskForm: document.getElementById("taskForm"),
    taskEditId: document.getElementById("taskEditId"),
    taskName: document.getElementById("taskName"),
    taskSubmitBtn: document.getElementById("taskSubmitBtn"),
    taskCancelBtn: document.getElementById("taskCancelBtn"),
    taskDeleteBtn: document.getElementById("taskDeleteBtn"),
    taskPicker: document.getElementById("taskPicker"),
    taskList: document.getElementById("taskList"),
    weatherForm: document.getElementById("weatherForm"),
    weatherCity: document.getElementById("weatherCity"),
    weatherStatus: document.getElementById("weatherStatus"),
    desktopCustomerPanel: document.getElementById("desktopCustomerPanel"),
    desktopAddCustomerBtn: document.getElementById("desktopAddCustomerBtn"),
    desktopAddEventBtn: document.getElementById("desktopAddEventBtn"),
    desktopNewCustomerBtn: document.getElementById("desktopNewCustomerBtn"),
    desktopCustomerList: document.getElementById("desktopCustomerList"),
    mobileDayBar: document.getElementById("mobileDayBar"),
    mobilePrevDayBtn: document.getElementById("mobilePrevDayBtn"),
    mobileDayLabel: document.getElementById("mobileDayLabel"),
    mobileCurrentTime: document.getElementById("mobileCurrentTime"),
    mobileDayHint: document.getElementById("mobileDayHint"),
    mobileNextDayBtn: document.getElementById("mobileNextDayBtn"),
    mobileViewKicker: document.getElementById("mobileViewKicker"),
    mobileViewSelect: document.getElementById("mobileViewSelect"),
    mobileCityLabel: document.getElementById("mobileCityLabel"),
    mobileDayViewBtn: document.getElementById("mobileDayViewBtn"),
    mobileWeekViewBtn: document.getElementById("mobileWeekViewBtn"),
    mobileMonthViewBtn: document.getElementById("mobileMonthViewBtn"),
    calendarGrid: document.getElementById("calendarGrid"),
    drawerOverlay: document.getElementById("drawerOverlay"),
    manageDrawer: document.getElementById("manageDrawer"),
    closeManageDrawerBtn: document.getElementById("closeManageDrawerBtn"),
    menuDrawer: document.getElementById("menuDrawer"),
    closeMenuDrawerBtn: document.getElementById("closeMenuDrawerBtn"),
    appointmentDrawer: document.getElementById("appointmentDrawer"),
    closeDrawerBtn: document.getElementById("closeDrawerBtn"),
    cancelAppointmentBtn: document.getElementById("cancelAppointmentBtn"),
    deleteAppointmentBtn: document.getElementById("deleteAppointmentBtn"),
    appointmentForm: document.getElementById("appointmentForm"),
    appointmentId: document.getElementById("appointmentId"),
    appointmentEntryType: document.getElementById("appointmentEntryType"),
    appointmentCustomerId: document.getElementById("appointmentCustomerId"),
    appointmentEntryName: document.getElementById("appointmentEntryName"),
    appointmentEntryNote: document.getElementById("appointmentEntryNote"),
    appointmentDateKey: document.getElementById("appointmentDateKey"),
    appointmentSubjectLabel: document.getElementById("appointmentSubjectLabel"),
    appointmentCustomerName: document.getElementById("appointmentCustomerName"),
    appointmentDayLabel: document.getElementById("appointmentDayLabel"),
    drawerTypeToggle: document.getElementById("drawerTypeToggle"),
    drawerTypeSessionBtn: document.getElementById("drawerTypeSessionBtn"),
    drawerTypeEventBtn: document.getElementById("drawerTypeEventBtn"),
    eventTitleField: document.getElementById("eventTitleField"),
    eventTitleInput: document.getElementById("eventTitleInput"),
    drawerSubjectControls: document.getElementById("drawerSubjectControls"),
    drawerSubjectPickerLabel: document.getElementById("drawerSubjectPickerLabel"),
    drawerSubjectPicker: document.getElementById("drawerSubjectPicker"),
    drawerNewCustomerField: document.getElementById("drawerNewCustomerField"),
    drawerNewCustomerName: document.getElementById("drawerNewCustomerName"),
    drawerTitle: document.getElementById("drawerTitle"),
    startTime: document.getElementById("startTime"),
    endTime: document.getElementById("endTime"),
    appointmentSportField: document.getElementById("appointmentSportField"),
    appointmentSportId: document.getElementById("appointmentSportId"),
    court: document.getElementById("court"),
    appointmentLocationMode: document.getElementById("appointmentLocationMode"),
    appointmentLocationAddress: document.getElementById("appointmentLocationAddress"),
    appointmentTravelMinutes: document.getElementById("appointmentTravelMinutes"),
    appointmentBufferMinutes: document.getElementById("appointmentBufferMinutes"),
    appointmentStatus: document.getElementById("appointmentStatus"),
    appointmentNote: document.getElementById("appointmentNote"),
    appointmentAmountLabel: document.getElementById("appointmentAmountLabel"),
    appointmentAmount: document.getElementById("appointmentAmount"),
    appointmentPaid: document.getElementById("appointmentPaid"),
    appointmentContactActions: document.getElementById("appointmentContactActions"),
    appointmentTextBtn: document.getElementById("appointmentTextBtn"),
    appointmentTextClientBtn: document.getElementById("appointmentTextClientBtn"),
    appointmentPaymentReminderBtn: document.getElementById("appointmentPaymentReminderBtn"),
    appointmentEmailBtn: document.getElementById("appointmentEmailBtn")
  };

  function maybeNudgeBusinessTemplate() {
    if (!document.body?.classList?.contains?.("page-home")) return;
    try {
      const dismissed = window.localStorage.getItem(TEMPLATE_KEYS.nudgeDismissed) === "1";
      if (dismissed) return;
      const selected = window.localStorage.getItem(TEMPLATE_KEYS.selected) || "";
      window.localStorage.setItem(TEMPLATE_KEYS.nudgeDismissed, "1");
      if (selected) return;
    } catch {}
  }

  maybeSeedDemoData();
  try {
    window.CalApptBilling?.ensureMigrationFromAppointments();
  } catch {}

  if (elements.appointmentAmountLabel) {
    const currencyCode = String(BRAND_SETTINGS?.currency || "").trim().toUpperCase();
    elements.appointmentAmountLabel.textContent = currencyCode ? `Payment (${currencyCode})` : "Payment";
  }

  maybeNudgeBusinessTemplate();

  let customers = readCustomers();
  let sports = readSports();
  let tasks = readTasks();
  let appointments = readAppointments();
  let visibleWeekStart = getStartOfWeek(new Date());
  let visibleMonthStart = getStartOfMonth(new Date());
  let monthSelectedDateKey = formatDateKey(new Date());
  let mobileDayOffset = getInitialMobileDayOffset(visibleWeekStart);
  let mobileViewMode = readMobileViewMode();
  let lastScheduleViewMode = mobileViewMode === MOBILE_VIEW_MODES.agenda ? MOBILE_VIEW_MODES.week : mobileViewMode;
  let activeDragSelection = null;
  let selectedCustomerId = readSelectedCustomerId();
  let selectedTaskId = "";
  let leftPanelMode = readLeftPanelMode();
  let weatherState = {
    city: readWeatherCity(),
    label: "",
    loading: false,
    error: "",
    dailyByDate: {}
  };
	  let lockedScrollY = 0;
	  let lastSwipeAt = 0;
	  let nowIndicatorTimeoutId = null;
	  let scheduledAutosaveTimeoutId = null;
	  let pendingCloudAppliedRender = false;
	  let autoBackupEnabled = DISABLE_AUTOSAVE || IS_SAMPLE_MODE ? false : readAutoBackupEnabled();
	  let autoBackupTimeoutId = null;
	  let lastAutoBackupAt = 0;
  let lastAutoBackupSignature = "";
  let lastUiInteractionAt = Date.now();
  let storageErrorShown = false;
  let storageRecoveryAttempted = false;
  let customerPhotoDraftUrl = "";
  let pendingVoiceAddTranscript = "";
  let drawerDraftByType = {
    customer: {
      subjectPickerValue: "",
      newCustomerName: "",
      entryId: "",
      entryName: "",
      entryNote: ""
    },
    task: {
      entryId: "",
      entryName: "",
      entryNote: ""
    }
  };

  const WEATHER_BADGE_STATE_CLASSES = [
    "is-sunny",
    "is-mostly-clear",
    "is-partly-cloudy",
    "is-cloudy",
    "is-fog",
    "is-drizzle",
    "is-rain",
    "is-snow",
    "is-storm",
    "is-neutral"
  ];

  // Run initialization only after all `let`/`const` declarations in this module have executed.
  // Calling `init()` too early can trigger TDZ errors on later-declared `let` flags used during init.

  function init() {
    wireUiInteractionTracking();
    runDueScheduledAutosaves();
    scheduleNextScheduledAutosave();

    populateTimeSelect(elements.startTime);
    populateTimeSelect(elements.endTime);
    populateSportIconSelect(elements.sportIconKey);
    if (elements.weatherCity) {
      elements.weatherCity.value = weatherState.city;
    }

    elements.prevWeekBtn?.addEventListener("click", handleDesktopPrevNav);
    elements.nextWeekBtn?.addEventListener("click", handleDesktopNextNav);
    elements.mobilePrevWeekBtn?.addEventListener("click", () => shiftWeek(-7));
    elements.mobileNextWeekBtn?.addEventListener("click", () => shiftWeek(7));
    elements.mobilePrevNavBtn?.addEventListener("click", handleMobilePrevNav);
    elements.mobileNextNavBtn?.addEventListener("click", handleMobileNextNav);
    elements.todayBtn?.addEventListener("click", () => {
      visibleWeekStart = getStartOfWeek(new Date());
      mobileDayOffset = getInitialMobileDayOffset(visibleWeekStart);
      render();
      refreshWeather();
    });
    elements.todayDayBtn?.addEventListener("click", jumpToToday);
    elements.desktopDayViewBtn?.addEventListener("click", () => setMobileViewMode(MOBILE_VIEW_MODES.day));
    elements.desktopWeekViewBtn?.addEventListener("click", () => setMobileViewMode(MOBILE_VIEW_MODES.week));
    elements.desktopMonthViewBtn?.addEventListener("click", handleDesktopMonthViewToggle);
    elements.mobilePrevDayBtn?.addEventListener("click", (event) => {
      flashMobileDayBarControl(event.currentTarget);
      handleMobilePrevNav();
    });
    elements.mobileNextDayBtn?.addEventListener("click", (event) => {
      flashMobileDayBarControl(event.currentTarget);
      handleMobileNextNav();
    });
    elements.mobileWeekViewBtn?.addEventListener("click", (event) => {
      flashMobileDayBarControl(event.currentTarget);
      if (mobileViewMode === MOBILE_VIEW_MODES.week) {
        setMobileViewMode(MOBILE_VIEW_MODES.day);
        return;
      }
      setMobileViewMode(MOBILE_VIEW_MODES.week);
    });
    elements.mobileMonthViewBtn?.addEventListener("click", (event) => {
      flashMobileDayBarControl(event.currentTarget);
      if (mobileViewMode === MOBILE_VIEW_MODES.month) {
        setMobileViewMode(MOBILE_VIEW_MODES.day);
        return;
      }
      setMobileViewMode(MOBILE_VIEW_MODES.month);
    });
    elements.manageBtn?.addEventListener("click", openManageDrawer);
    elements.sidebarBackupsBtn?.addEventListener("click", openMenuDrawer);
    elements.agendaBtn?.addEventListener("click", handleAgendaButtonClick);
    elements.mobileAgendaBtn?.addEventListener("click", handleAgendaButtonClick);
    elements.mobileViewSelect?.addEventListener("change", handleMobileViewSelectChange);
    elements.closeManageDrawerBtn?.addEventListener("click", closeManageDrawer);
    elements.menuBtn?.addEventListener("click", openMenuDrawer);
    elements.voiceAddBtn?.addEventListener("click", handleVoiceAddClick);
    elements.addBtn?.addEventListener("click", handleQuickAddClick);
    elements.closeMenuDrawerBtn?.addEventListener("click", closeMenuDrawer);
    elements.menuPrevWeekBtn?.addEventListener("click", () => {
      closeMenuDrawer();
      shiftWeek(-7);
    });
    elements.menuNextWeekBtn?.addEventListener("click", () => {
      closeMenuDrawer();
      shiftWeek(7);
    });
    elements.emailAgendaBtn?.addEventListener("click", handleEmailWeeklyAgenda);
    elements.emailFeaturesBtn?.addEventListener("click", handleEmailFeatureList);
    elements.exportBackupBtn?.addEventListener("click", handleExportBackup);
    elements.shareBackupBtn?.addEventListener("click", handleShareBackup);
    elements.importBackupInput?.addEventListener("change", handleImportBackup);
    elements.mergeBackupInput?.addEventListener("change", handleMergeBackup);
    elements.exportGoogleBtn?.addEventListener("click", handleExportGoogleCalendar);
    elements.exportMonthlyStatementBtn?.addEventListener("click", handleExportMonthlyStatementExcel);
    elements.exportYearlyStatementBtn?.addEventListener("click", handleExportYearlyStatementExcel);
    elements.monthPrevBtn?.addEventListener("click", () => shiftMonth(-1));
    elements.monthNextBtn?.addEventListener("click", () => shiftMonth(1));
    elements.desktopAddCustomerBtn?.addEventListener("click", handleDesktopCreateCustomerAppointmentClick);
    elements.desktopAddEventBtn?.addEventListener("click", handleDesktopAddEventClick);
    elements.desktopNewCustomerBtn?.addEventListener("click", handleDesktopAddNewCustomerClick);

    elements.showCustomersBtn?.addEventListener("click", () => setLeftPanelMode("customers"));
    elements.showTasksBtn?.addEventListener("click", () => setLeftPanelMode("tasks"));
    elements.customerForm?.addEventListener("submit", handleCustomerSubmit);
    elements.customerPhotoInput?.addEventListener("change", handleCustomerPhotoInputChange);
    elements.customerClearPhotoBtn?.addEventListener("click", handleCustomerClearPhotoClick);
    elements.customerCancelBtn?.addEventListener("click", resetCustomerForm);
    elements.customerDeleteBtn?.addEventListener("click", handleDeleteCustomer);
    elements.sportForm?.addEventListener("submit", handleSportSubmit);
    elements.sportCancelBtn?.addEventListener("click", resetSportForm);
    elements.sportDeleteBtn?.addEventListener("click", handleDeleteSport);
    elements.customerPicker?.addEventListener("change", handleCustomerPickerChange);
    elements.taskForm?.addEventListener("submit", handleTaskSubmit);
    elements.taskCancelBtn?.addEventListener("click", () => {
      selectedTaskId = "";
      resetTaskForm();
      renderTasks();
      renderLeftPanel();
    });
    elements.taskDeleteBtn?.addEventListener("click", handleDeleteTask);
    elements.taskPicker?.addEventListener("change", handleTaskPickerChange);
    elements.taskName?.addEventListener("input", handleTaskDraftInput);
    elements.weatherForm?.addEventListener("submit", handleWeatherSubmit);
    elements.appointmentForm?.addEventListener("submit", handleAppointmentSubmit);
    elements.drawerSubjectPicker?.addEventListener("change", handleDrawerSubjectPickerChange);
    elements.drawerNewCustomerName?.addEventListener("input", handleDrawerNewCustomerNameInput);
    elements.startTime?.addEventListener("change", updateAppointmentContactActions);
    elements.endTime?.addEventListener("change", updateAppointmentContactActions);
    elements.court?.addEventListener("input", updateAppointmentContactActions);
    elements.appointmentLocationMode?.addEventListener("change", () => {
      syncLocationModeControls();
      updateAppointmentContactActions();
    });
    elements.appointmentLocationAddress?.addEventListener("input", updateAppointmentContactActions);
    elements.appointmentTravelMinutes?.addEventListener("input", updateAppointmentContactActions);
    elements.appointmentBufferMinutes?.addEventListener("input", updateAppointmentContactActions);
    elements.appointmentStatus?.addEventListener("change", updateAppointmentContactActions);
    elements.appointmentAmount?.addEventListener("input", updateAppointmentContactActions);
    elements.appointmentPaid?.addEventListener("change", updateAppointmentContactActions);
    elements.closeDrawerBtn?.addEventListener("click", closeDrawer);
    elements.cancelAppointmentBtn?.addEventListener("click", closeDrawer);
    elements.deleteAppointmentBtn?.addEventListener("click", handleDeleteAppointment);
    elements.eventTitleInput?.addEventListener("input", handleEventTitleInput);
    elements.drawerTypeSessionBtn?.addEventListener("click", () => setDrawerEntryType("customer"));
    elements.drawerTypeEventBtn?.addEventListener("click", () => setDrawerEntryType("task"));
    elements.drawerOverlay?.addEventListener("click", handleOverlayClick);
    elements.calendarGrid?.addEventListener("click", handleCalendarClick);
    document.addEventListener("keydown", handleGlobalKeydown);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pageshow", handleSportsSync);
    window.addEventListener("calappt:cloud_applied", handleCloudApplied);
    window.addEventListener("calappt:booking_imported", handleBookingImported);
    window.addEventListener("storage", handleSportsStorageSync);
    window.addEventListener("pagehide", () => runAutoBackup({ kind: "change" }));
    if (typeof mobileMediaQuery.addEventListener === "function") {
      mobileMediaQuery.addEventListener("change", handleMobileViewportChange);
    } else if (typeof mobileMediaQuery.addListener === "function") {
      mobileMediaQuery.addListener(handleMobileViewportChange);
    }

    attachMobileSwipeNavigation();
    setupIOSDrawerInputFocusWorkaround();
    setupIOSDrawerScrollBoundaryFix();

    render();
    refreshWeather();
    startNowIndicatorClock();
  }

  function wireUiInteractionTracking() {
    try {
      const events = ["keydown", "mousedown", "touchstart", "pointerdown", "scroll"];
      events.forEach((evt) => {
        window.addEventListener(evt, () => {
          lastUiInteractionAt = Date.now();
        }, { passive: true, capture: true });
      });
    } catch {}
  }

  function render() {
    syncMobileLayoutState();
    elements.agendaBtn?.classList.toggle("is-active", mobileViewMode === MOBILE_VIEW_MODES.agenda);
    renderDesktopTopbarNav();
    renderWeekLabel();
    renderDesktopToolbarWeather();
    renderSetupSummary();
    renderSports();
    renderCustomers();
    renderDesktopCustomerList();
    renderTasks();
    renderLeftPanel();
    renderWeatherStatus();
    renderMobileDayBar();
    renderCalendar();
    updateNowIndicator();
  }

  function renderWeekLabel() {
    const selectedDay = getSelectedMobileDay();

    if (mobileViewMode === MOBILE_VIEW_MODES.month) {
      if (elements.monthLabel) {
        elements.monthLabel.textContent = formatMonthYear(visibleMonthStart);
      }
      if (elements.weekLabel) {
        elements.weekLabel.textContent = formatMonthYear(visibleMonthStart);
      }
      if (elements.mobileWeekTitle) {
        elements.mobileWeekTitle.textContent = "";
      }
      return;
    }

    if (mobileViewMode === MOBILE_VIEW_MODES.day) {
      if (elements.weekLabel) {
        const dateLabel = selectedDay.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
        elements.weekLabel.textContent = isToday(selectedDay) ? `${dateLabel} (Today)` : dateLabel;
      }
      if (elements.monthLabel) {
        elements.monthLabel.textContent = formatMonthYear(getStartOfMonth(selectedDay));
      }
      if (elements.mobileWeekTitle) {
        elements.mobileWeekTitle.textContent = "";
      }
      return;
    }

    const end = addDays(visibleWeekStart, 6);
    if (elements.monthLabel) {
      elements.monthLabel.textContent = formatVisibleMonthRange(visibleWeekStart, end);
    }
    if (elements.weekLabel) {
      const startYear = visibleWeekStart.getFullYear();
      const endYear = end.getFullYear();
      const sameYear = startYear === endYear;
      const sameMonth = sameYear && visibleWeekStart.getMonth() === end.getMonth();

      if (sameMonth) {
        const monthLabel = visibleWeekStart.toLocaleDateString(undefined, { month: "short" });
        elements.weekLabel.textContent = `${monthLabel} ${visibleWeekStart.getDate()} \u2013 ${end.getDate()}, ${startYear}`;
      } else if (sameYear) {
        elements.weekLabel.textContent = `${formatMonthDay(visibleWeekStart)} \u2013 ${formatMonthDay(end)}, ${startYear}`;
      } else {
        elements.weekLabel.textContent = `${formatMonthDay(visibleWeekStart)}, ${startYear} \u2013 ${formatMonthDay(end)}, ${endYear}`;
      }
    }
    if (elements.mobileWeekTitle) {
      if (isMobileLayout() && mobileViewMode === MOBILE_VIEW_MODES.week) {
        const startYear = visibleWeekStart.getFullYear();
        const endYear = end.getFullYear();
        const yearLabel = startYear === endYear ? `, ${startYear}` : `, ${startYear} - ${endYear}`;
        elements.mobileWeekTitle.textContent = `${formatMonthDay(visibleWeekStart)} \u2013 ${formatMonthDay(end)}${yearLabel}`;
      } else {
        elements.mobileWeekTitle.textContent = "";
      }
    }
  }

  function renderDesktopTopbarNav() {
    const isDayMode = mobileViewMode === MOBILE_VIEW_MODES.day;
    const isWeekMode = mobileViewMode === MOBILE_VIEW_MODES.week;
    const isMonthMode = mobileViewMode === MOBILE_VIEW_MODES.month;
    const isAgendaMode = mobileViewMode === MOBILE_VIEW_MODES.agenda;

    elements.desktopDayViewBtn?.classList.toggle("is-active", isDayMode);
    elements.desktopWeekViewBtn?.classList.toggle("is-active", isWeekMode);
    elements.desktopMonthViewBtn?.classList.toggle("is-active", isMonthMode);
    elements.agendaBtn?.classList.toggle("is-active", isAgendaMode);

    if (elements.desktopDayViewBtn) elements.desktopDayViewBtn.setAttribute("aria-selected", String(isDayMode));
    if (elements.desktopWeekViewBtn) elements.desktopWeekViewBtn.setAttribute("aria-selected", String(isWeekMode));
    if (elements.desktopMonthViewBtn) elements.desktopMonthViewBtn.setAttribute("aria-selected", String(isMonthMode));
    if (elements.agendaBtn) elements.agendaBtn.setAttribute("aria-selected", String(isAgendaMode));

    const prevLabel = isMonthMode ? "Previous Month" : (isDayMode ? "Previous Day" : "Previous Week");
    const nextLabel = isMonthMode ? "Next Month" : (isDayMode ? "Next Day" : "Next Week");

    if (elements.prevWeekBtn) {
      elements.prevWeekBtn.setAttribute("aria-label", prevLabel);
      elements.prevWeekBtn.title = prevLabel;
    }
    if (elements.nextWeekBtn) {
      elements.nextWeekBtn.setAttribute("aria-label", nextLabel);
      elements.nextWeekBtn.title = nextLabel;
    }
  }

  function renderDesktopToolbarWeather() {
    const cityLabel = formatCityRegionLabel(weatherState.city);
    if (elements.desktopCityLabel) {
      elements.desktopCityLabel.textContent = cityLabel || "Add weather";
    }
    if (elements.mobileWeekCityLabel) {
      elements.mobileWeekCityLabel.textContent = cityLabel || "Add weather";
    }

    const badgeNodes = [elements.desktopWeatherBadge, elements.mobileWeekWeatherBadge]
      .filter((node) => node instanceof HTMLElement);
    if (!badgeNodes.length) return;

    const setBadgeState = (badge, className) => {
      WEATHER_BADGE_STATE_CLASSES.forEach((state) => badge.classList.remove(state));
      if (className) badge.classList.add(className);
    };

    let badgeDay = getSelectedMobileDay();
    if (mobileViewMode !== MOBILE_VIEW_MODES.day) {
      const todayKey = formatDateKey(new Date());
      const startKey = formatDateKey(visibleWeekStart);
      const endKey = formatDateKey(addDays(visibleWeekStart, 6));
      badgeDay = todayKey >= startKey && todayKey <= endKey ? new Date() : visibleWeekStart;
    }

    const weather = weatherState.dailyByDate[formatDateKey(badgeDay)];
    if (!weather) {
      if (!cityLabel) {
        badgeNodes.forEach((node) => {
          node.hidden = true;
          node.innerHTML = "";
          setBadgeState(node, "");
        });
        return;
      }

      const html = `${getWeatherIconMarkup("neutral")}<span>-- / --</span>`;
      badgeNodes.forEach((node) => {
        node.hidden = false;
        node.innerHTML = html;
        setBadgeState(node, "is-neutral");
      });
      return;
    }

    const visual = getWeatherVisual(weather.weatherCode);
    const high = Number.isFinite(weather.maxTemp) ? `${Math.round(weather.maxTemp)}\u00B0` : "--";
    const low = Number.isFinite(weather.minTemp) ? `${Math.round(weather.minTemp)}\u00B0` : "--";
    const html = `${visual.icon}<span>${escapeHtml(`${high} / ${low}`)}</span>`;
    badgeNodes.forEach((node) => {
      node.hidden = false;
      node.innerHTML = html;
      setBadgeState(node, visual.className);
    });
  }

  function readBusinessTemplateSelected() {
    try {
      return window.localStorage.getItem(TEMPLATE_KEYS.selected) || "";
    } catch {
      return "";
    }
  }

  function formatBusinessTemplateFallbackLabel(templateId) {
    const raw = String(templateId || "").trim();
    if (!raw) return "Not set";

    return raw
      .replaceAll("-", " ")
      .replaceAll("_", " ")
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => `${word.slice(0, 1).toUpperCase()}${word.slice(1)}`)
      .join(" ");
  }

  function resolveBusinessTemplateLabel(templateId) {
    const id = String(templateId || "").trim();
    if (!id) return "Not set";

    const custom = readCustomBusinessTemplates().find((entry) => entry && entry.id === id && entry.label);
    if (custom?.label) return custom.label;

    return formatBusinessTemplateFallbackLabel(id);
  }

  function renderSetupSummary() {
    if (!elements.desktopSetupSummary || !elements.desktopSetupTemplate) return;

    const selectedTemplateId = readBusinessTemplateSelected();
    const hasTemplate = Boolean(selectedTemplateId);

    // Keep the sidebar clean: show only a checkmark when templates are set.
    elements.desktopSetupTemplate.textContent = "";
    elements.desktopSetupTemplate.hidden = true;
    if (elements.desktopSetupCheck) elements.desktopSetupCheck.hidden = !hasTemplate;
    elements.desktopSetupSummary.classList.toggle("is-empty", !hasTemplate);
  }

  function renderLeftPanel() {
    const isTasks = leftPanelMode === "tasks";

    if (elements.leftPanelEyebrow) {
      elements.leftPanelEyebrow.textContent = isTasks ? "Tasks & Things To Do" : "Customers";
    }

    if (elements.customerModeSection) elements.customerModeSection.hidden = isTasks;
    if (elements.taskModeSection) elements.taskModeSection.hidden = !isTasks;
    elements.showCustomersBtn?.classList.toggle("is-active", !isTasks);
    elements.showTasksBtn?.classList.toggle("is-active", isTasks);

    if (elements.customerCountChip) {
      elements.customerCountChip.textContent = String(isTasks ? tasks.length : customers.length);
    }
  }

  function renderSports() {
    if (elements.customerSportId) {
      const selectedSportId = elements.customerSportId.value;
      elements.customerSportId.innerHTML = [
        `<option value="">No service type selected</option>`,
        ...sports.map((sport) => `
          <option value="${escapeHtml(sport.id)}" ${sport.id === selectedSportId ? "selected" : ""}>
            ${escapeHtml(sport.name)}
          </option>
        `)
      ].join("");
    }

    if (elements.appointmentSportId) {
      const selectedSportId = elements.appointmentSportId.value;
      elements.appointmentSportId.innerHTML = [
        `<option value="">No service type selected</option>`,
        ...sports.map((sport) => `
          <option value="${escapeHtml(sport.id)}" ${sport.id === selectedSportId ? "selected" : ""}>
            ${escapeHtml(sport.name)}
          </option>
        `)
      ].join("");
    }

    if (elements.sportCountChip) {
      elements.sportCountChip.textContent = String(sports.length);
    }

    if (!elements.sportTable) return;

    if (!sports.length) {
      elements.sportTable.innerHTML = `<div class="appointment-empty">Add a service type here, then assign it to customers so the icon shows automatically on calendar events.</div>`;
      return;
    }

    elements.sportTable.innerHTML = sports.map((sport) => `
      <article class="sport-row" data-sport-id="${escapeHtml(sport.id)}">
        <span class="sport-icon-badge sport-row-icon" style="color:${escapeHtml(sport.color)};background:${escapeHtml(hexToRgba(sport.color, 0.12))};">
          ${renderSportIconSvg(sport.iconKey)}
        </span>
        <div class="sport-row-line">
          <strong>${escapeHtml(sport.name)}</strong>
        </div>
        <button
          class="customer-edit-button"
          type="button"
          data-sport-action="edit"
          data-sport-id="${escapeHtml(sport.id)}"
        >
          Edit
        </button>
      </article>
    `).join("");

    Array.from(elements.sportTable.querySelectorAll("[data-sport-action='edit']")).forEach((editNode) => {
      editNode.addEventListener("click", handleSportEditTrigger);
    });
  }

  function renderCustomers() {
    if (!elements.customerList || !elements.customerPicker) return;

    if (!customers.length) {
      selectedCustomerId = "";
      writeSelectedCustomerId(selectedCustomerId);
      elements.customerPicker.innerHTML = `<option value="">No customers yet</option>`;
      elements.customerList.innerHTML = `<div class="appointment-empty">Add a customer, then choose them from the dropdown.</div>`;
      return;
    }

    if (selectedCustomerId && !customers.some((customer) => customer.id === selectedCustomerId)) {
      selectedCustomerId = "";
      writeSelectedCustomerId(selectedCustomerId);
    }

    const sortedCustomers = customers
      .slice()
      .sort(compareCustomersBySurname);

    elements.customerPicker.innerHTML = [
      `<option value="" ${selectedCustomerId ? "" : "selected"}>+ New customer…</option>`,
      ...sortedCustomers.map((customer) => `
        <option value="${escapeHtml(customer.id)}" ${customer.id === selectedCustomerId ? "selected" : ""}>
          ${escapeHtml(formatNameSurnameFirst(customer.name) || customer.name)}${customer.isSample ? " (Sample)" : ""}
        </option>
      `)
    ].join("");

    if (!selectedCustomerId) {
      elements.customerList.innerHTML = `
        <article class="customer-card selected-customer-card">
          <div class="customer-card-top">
            <strong class="customer-name">New customer</strong>
          </div>
          <p class="customer-note">Close this drawer, then tap a time slot to add an event. Or choose a customer above, then tap a time slot to schedule a session.</p>
        </article>
      `;
      return;
    }

    const selectedCustomer = customers.find((customer) => customer.id === selectedCustomerId);
    if (!selectedCustomer) {
      selectedCustomerId = "";
      writeSelectedCustomerId(selectedCustomerId);
      renderCustomers();
      return;
    }

    const mobileLayout = isMobileLayout();
    const dragMarkup = mobileLayout ? "" : `
        <div
          class="customer-drag-handle"
          draggable="true"
          data-entry-type="customer"
          data-entry-id="${escapeHtml(selectedCustomer.id)}"
        >
          Drag To Schedule
        </div>
    `;
    const scheduleHint = mobileLayout
      ? "Close this drawer, then tap a time slot to schedule the selected customer."
      : "Drag this customer into a half-hour slot, or click any slot to schedule the selected customer.";
    const smsNumber = sanitizePhoneForSms(selectedCustomer.cell);
    const emailAddress = String(selectedCustomer.email || "").trim();
    const textButtonMarkup = smsNumber ? `
            <a class="customer-edit-button" href="sms:${escapeHtml(smsNumber)}">Text</a>
    ` : "";
    const emailButtonMarkup = emailAddress ? `
            <a class="customer-edit-button" href="mailto:${escapeHtml(emailAddress)}">Email</a>
    ` : "";

    const samplePillMarkup = selectedCustomer.isSample ? `<span class="sample-pill">Sample</span>` : "";
    const selectedCustomerDisplayName = formatNameSurnameFirst(selectedCustomer.name) || selectedCustomer.name;

    elements.customerList.innerHTML = `
      <article
        class="customer-card selected-customer-card"
        data-customer-id="${escapeHtml(selectedCustomer.id)}"
      >
        <div
          class="customer-card-top"
          data-customer-action="edit"
          data-customer-id="${escapeHtml(selectedCustomer.id)}"
        >
          <div class="customer-title-row">
            <strong class="customer-name">${escapeHtml(selectedCustomerDisplayName)}</strong>
            ${samplePillMarkup}
          </div>
          <div class="customer-card-actions">
            ${textButtonMarkup}
            ${emailButtonMarkup}
            <button
              class="customer-edit-button"
              type="button"
              data-customer-action="edit"
              data-customer-id="${escapeHtml(selectedCustomer.id)}"
            >
              Edit
            </button>
            <span class="customer-dot" style="background:${escapeHtml(getCustomerColor(selectedCustomer.id))}"></span>
          </div>
        </div>
        <p class="customer-note">${escapeHtml(selectedCustomer.note || "Ready to schedule")}</p>
        ${dragMarkup}
        <p class="selected-customer-hint">${escapeHtml(scheduleHint)}</p>
      </article>
    `;

    Array.from(elements.customerList.querySelectorAll("[data-customer-action='edit']")).forEach((editNode) => {
      editNode.addEventListener("mousedown", handleCustomerEditTrigger);
      editNode.addEventListener("click", handleCustomerEditTrigger);
    });

    Array.from(elements.customerList.querySelectorAll(".customer-drag-handle")).forEach((draggableNode) => {
      draggableNode.addEventListener("dragstart", handleEntryDragStart);
      draggableNode.addEventListener("dragend", handleEntryDragEnd);
    });
  }

  function renderDesktopCustomerList() {
    if (!elements.desktopCustomerPanel || !elements.desktopCustomerList) return;

    const shouldShow = !isMobileLayout();
    elements.desktopCustomerPanel.hidden = !shouldShow;
    if (!shouldShow) return;

    if (!customers.length) {
      elements.desktopCustomerList.innerHTML = `<div class="appointment-empty">No customers yet.</div>`;
      return;
    }

    const sortedCustomers = customers
      .slice()
      .sort(compareCustomersBySurname);

    elements.desktopCustomerList.innerHTML = sortedCustomers.map((customer) => {
      const displayName = formatNameSurnameFirst(customer.name || "") || customer.name || "Untitled";
      const ariaLabelName = displayName || customer.name || "customer";
      return `
        <a
          class="desktop-customer-item ${customer.id === selectedCustomerId ? "is-selected" : ""}"
          href="./customer-profile.html?id=${encodeURIComponent(customer.id)}"
          target="_blank"
          rel="noopener noreferrer"
          draggable="true"
          data-desktop-customer-action="select"
          data-entry-type="customer"
          data-entry-id="${escapeHtml(customer.id)}"
          data-entry-name="${escapeHtml(customer.name || "")}"
          data-entry-note="${escapeHtml(customer.note || "")}"
          aria-label="Open profile for ${escapeHtml(ariaLabelName)}"
        >
          <span class="desktop-customer-name">${escapeHtml(displayName)}</span>
          ${customer.isSample ? `<span class="sample-pill">Sample</span>` : ""}
        </a>
      `;
    }).join("");

    Array.from(elements.desktopCustomerList.querySelectorAll("[data-desktop-customer-action='select']")).forEach((node) => {
      node.addEventListener("click", handleDesktopCustomerSelect);
      node.addEventListener("dragstart", handleEntryDragStart);
      node.addEventListener("dragend", handleEntryDragEnd);
    });
  }

  function handleDesktopCustomerSelect(event) {
    const customerId = event.currentTarget?.getAttribute?.("data-entry-id") || "";
    if (!customerId) return;

    if (leftPanelMode !== "customers") {
      setLeftPanelMode("customers");
    }

    selectedCustomerId = customerId;
    writeSelectedCustomerId(selectedCustomerId);
    renderCustomers();
    renderDesktopCustomerList();
    renderMobileDayBar();
  }

  function getDefaultCreateDateKey() {
    if (mobileViewMode === MOBILE_VIEW_MODES.month && monthSelectedDateKey) return monthSelectedDateKey;

    const todayKey = formatDateKey(new Date());
    const visibleDays = getVisibleCalendarDays();
    const visibleToday = visibleDays.some((day) => formatDateKey(day) === todayKey);
    return visibleToday
      ? todayKey
      : formatDateKey(visibleDays[0] || new Date());
  }

  function getDefaultCreateStartMinutes(dateKey) {
    const todayKey = formatDateKey(new Date());
    if (dateKey !== todayKey) return 9 * 60;

    const nowMinutes = getMinutesSinceMidnight(new Date());
    return Math.ceil(nowMinutes / SLOT_MINUTES) * SLOT_MINUTES;
  }

  function handleDesktopCreateCustomerAppointmentClick() {
    const dateKey = getDefaultCreateDateKey();
    const startMinutes = getDefaultCreateStartMinutes(dateKey);
    const selectedCustomer = customers.find((customer) => customer.id === selectedCustomerId);

    openDrawer({
      mode: "create",
      entryType: "customer",
      entryId: selectedCustomer?.id || "",
      entryName: selectedCustomer?.name || "",
      entryNote: selectedCustomer?.note || "",
      dateKey,
      startMinutes: clampMinutes(startMinutes, SCHEDULE_START_MINUTES, SCHEDULE_END_MINUTES - SLOT_MINUTES)
    });

    window.setTimeout(() => {
      if (selectedCustomer?.id) {
        elements.startTime?.focus?.();
      } else {
        elements.drawerSubjectPicker?.focus?.();
      }
    }, 0);
  }

  function handleDesktopAddNewCustomerClick() {
    if (leftPanelMode !== "customers") {
      setLeftPanelMode("customers");
    }

    selectedCustomerId = "";
    writeSelectedCustomerId(selectedCustomerId);
    resetCustomerForm();
    renderCustomers();
    renderDesktopCustomerList();
    openManageDrawer();
    window.setTimeout(() => {
      elements.customerFirstName?.focus?.();
    }, 0);
  }

  function handleDesktopAddEventClick() {
    const dateKey = getDefaultCreateDateKey();
    const startMinutes = getDefaultCreateStartMinutes(dateKey);

    openDrawer({
      mode: "create",
      entryType: "task",
      entryId: "",
      entryName: "",
      entryNote: "",
      dateKey,
      startMinutes: clampMinutes(startMinutes, SCHEDULE_START_MINUTES, SCHEDULE_END_MINUTES - SLOT_MINUTES)
    });

    window.setTimeout(() => {
      focusEventTitleInput();
    }, 0);
  }

  function getSpeechRecognitionConstructor() {
    return window.SpeechRecognition || window.webkitSpeechRecognition || null;
  }

  function normalizeVoiceText(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s:.]/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function stripVoiceCompletionWords(value) {
    return String(value || "")
      .replace(/\s*\b(?:all done|done|enter|save it|that's it|that is it)\b\s*$/i, "")
      .trim();
  }

  function parseVoiceDate(text) {
    const today = new Date();
    const normalized = normalizeVoiceText(text);
    if (/\btoday\b/.test(normalized)) return formatDateKey(today);
    if (/\btomorrow\b/.test(normalized)) return formatDateKey(addDays(today, 1));

    const weekdays = [
      ["sunday", 0],
      ["monday", 1],
      ["tuesday", 2],
      ["wednesday", 3],
      ["thursday", 4],
      ["friday", 5],
      ["saturday", 6]
    ];
    for (const [name, dayIndex] of weekdays) {
      if (!new RegExp(`\\b(next\\s+)?${name}\\b`).test(normalized)) continue;
      const isNext = new RegExp(`\\bnext\\s+${name}\\b`).test(normalized);
      let delta = (dayIndex - today.getDay() + 7) % 7;
      if (delta === 0 || isNext) delta += 7;
      return formatDateKey(addDays(today, delta));
    }

    return getDefaultCreateDateKey();
  }

  function parseVoiceDurationMinutes(text) {
    const normalized = normalizeVoiceText(text);
    if (/\b(hour and a half|one and a half hours?|1\.5 hours?)\b/.test(normalized)) return 90;
    if (/\b(two hours?|2 hours?)\b/.test(normalized)) return 120;
    const hourMatch = normalized.match(/\b(?:for\s+)?(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|hr)\b/);
    if (hourMatch) {
      const hours = Number(hourMatch[1]);
      if (Number.isFinite(hours) && hours > 0) return clampMinutes(Math.round(hours * 60), 15, 240);
    }
    const minuteMatch = normalized.match(/\b(?:for\s+)?(\d{2,3})\s*(?:minutes?|mins?|min)\b/);
    if (minuteMatch) {
      const minutes = Number(minuteMatch[1]);
      if (Number.isFinite(minutes) && minutes > 0) return clampMinutes(minutes, 15, 240);
    }
    return 60;
  }

  function parseVoiceStartMinutes(text, fallbackDateKey) {
    const normalized = normalizeVoiceText(text);
    const timeMatch =
      normalized.match(/\b(?:at|from)\s+(\d{1,2})(?::(\d{2}))?\s*(a\s*m|am|p\s*m|pm)?\b/) ||
      normalized.match(/\b(\d{1,2})(?::(\d{2}))\s*(a\s*m|am|p\s*m|pm)?\b/) ||
      normalized.match(/\b(\d{1,2})\s*(a\s*m|am|p\s*m|pm)\b/);
    if (!timeMatch) return getDefaultCreateStartMinutes(fallbackDateKey);

    let hour = Number(timeMatch[1]);
    const minute = Number(timeMatch[2] || 0);
    const meridiem = String(timeMatch[3] || "").replace(/\s+/g, "");
    if (!Number.isFinite(hour) || !Number.isFinite(minute)) return getDefaultCreateStartMinutes(fallbackDateKey);

    if (meridiem === "pm" && hour < 12) hour += 12;
    if (meridiem === "am" && hour === 12) hour = 0;
    if (!meridiem && hour >= 1 && hour <= 6) hour += 12;

    return clampMinutes((hour * 60) + minute, SCHEDULE_START_MINUTES, SCHEDULE_END_MINUTES - SLOT_MINUTES);
  }

  function findVoiceCustomer(text) {
    const normalized = normalizeVoiceText(text);
    const compactText = normalized.replace(/\s+/g, "");
    let best = null;
    let bestScore = 0;

    customers.forEach((customer) => {
      const name = normalizeVoiceText(customer.name);
      if (!name) return;
      const compactName = name.replace(/\s+/g, "");
      const parts = name.split(" ").filter((part) => part.length > 2);
      let score = 0;
      if (normalized.includes(name)) score = 100 + name.length;
      else if (compactName && compactText.includes(compactName)) score = 90 + compactName.length;
      else {
        const matches = parts.filter((part) => normalized.includes(part)).length;
        if (matches) score = matches * 20 + parts.join("").length;
      }
      if (score > bestScore) {
        best = customer;
        bestScore = score;
      }
    });

    return bestScore >= 20 ? best : null;
  }

  function extractVoiceSubjectName(text) {
    const raw = String(text || "").trim();
    const withoutTime = raw
      .replace(/\b(today|tomorrow|next\s+\w+|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi, " ")
      .replace(/\b(?:at|from)\s+\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)?\b/gi, " ")
      .replace(/\bfor\s+\d+(?:\.\d+)?\s*(?:minutes?|mins?|min|hours?|hrs?|hr)\b/gi, " ")
      .replace(/\b(hour and a half|one and a half hours?|two hours?)\b/gi, " ")
      .replace(/\b(add|create|schedule|book|appointment|session|lesson|event|meeting|with|for)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
    return withoutTime;
  }

  function parseVoiceAppointment(text) {
    const normalized = normalizeVoiceText(text);
    const dateKey = parseVoiceDate(text);
    const startMinutes = parseVoiceStartMinutes(text, dateKey);
    const durationMinutes = parseVoiceDurationMinutes(text);
    const endMinutes = clampMinutes(startMinutes + durationMinutes, startMinutes + 15, SCHEDULE_END_MINUTES);
    const isEvent = /\b(event|meeting|reminder|block|busy)\b/.test(normalized);
    const matchedCustomer = isEvent ? null : findVoiceCustomer(text);
    const extractedName = extractVoiceSubjectName(text);

    if (isEvent) {
      return {
        entryType: "task",
        entryId: "",
        entryName: extractedName || "Voice event",
        entryNote: "",
        dateKey,
        startMinutes,
        endMinutes,
        transcript: String(text || "").trim()
      };
    }

    return {
      entryType: "customer",
      entryId: matchedCustomer?.id || "",
      entryName: matchedCustomer?.name || extractedName || "",
      entryNote: matchedCustomer?.note || "",
      dateKey,
      startMinutes,
      endMinutes,
      transcript: String(text || "").trim()
    };
  }

  function openVoiceAppointmentDraft(transcript) {
    try {
      const draft = parseVoiceAppointment(transcript);
      openDrawer({
        mode: "create",
        entryType: draft.entryType,
        entryId: draft.entryId,
        entryName: draft.entryName,
        entryNote: draft.entryNote,
        dateKey: draft.dateKey,
        startMinutes: draft.startMinutes,
        endMinutes: draft.endMinutes
      });

      window.setTimeout(() => {
        if (!elements.appointmentDrawer?.classList.contains("is-open")) {
          syncOverlayVisibility();
          return;
        }
        if (draft.entryType === "task") {
          if (elements.eventTitleInput && draft.entryName) {
            elements.eventTitleInput.value = draft.entryName;
            handleEventTitleInput();
          }
          focusEventTitleInput();
        } else if (draft.entryId) {
          elements.startTime?.focus?.();
        } else {
          elements.drawerNewCustomerName?.focus?.();
        }
      }, 120);
    } catch {
      syncOverlayVisibility();
      window.alert("Voice Add understood the recording, but could not open the appointment drawer. Please tap Add and try again.");
    }
  }

  function handleVoiceAddClick() {
    const Recognition = getSpeechRecognitionConstructor();
    if (!Recognition) {
      window.alert("Voice Add is not available in this browser yet. You can still tap Add and use the keyboard microphone to dictate into the fields.");
      return;
    }

    closeDrawer();
    closeManageDrawer({ silent: true });
    closeMenuDrawer({ silent: true });
    syncOverlayVisibility();

    const recognition = new Recognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    if (elements.voiceAddBtn) {
      elements.voiceAddBtn.disabled = true;
      elements.voiceAddBtn.classList.add("is-listening");
      elements.voiceAddBtn.setAttribute("aria-label", "Listening for appointment");
    }

    pendingVoiceAddTranscript = "";

    recognition.onresult = (event) => {
      const transcript = stripVoiceCompletionWords(event?.results?.[0]?.[0]?.transcript || "");
      if (!transcript) {
        window.alert("I didn't catch that. Please try again.");
        return;
      }
      pendingVoiceAddTranscript = transcript;
    };

    recognition.onerror = (event) => {
      const error = String(event?.error || "").trim();
      if (error === "aborted" || error === "no-speech") return;
      window.alert("Voice Add could not hear the appointment. Please try again.");
    };

    recognition.onend = () => {
      if (elements.voiceAddBtn) {
        elements.voiceAddBtn.disabled = false;
        elements.voiceAddBtn.classList.remove("is-listening");
        elements.voiceAddBtn.setAttribute("aria-label", "Voice add");
      }

      const transcript = pendingVoiceAddTranscript;
      pendingVoiceAddTranscript = "";
      if (transcript) {
        window.setTimeout(() => {
          openVoiceAppointmentDraft(transcript);
        }, 450);
      } else {
        syncOverlayVisibility();
      }
    };

    try {
      recognition.start();
    } catch {
      recognition.onend?.();
      window.alert("Voice Add could not start. Please try again.");
    }
  }

  function handleQuickAddClick() {
    const dateKey = getDefaultCreateDateKey();
    const startMinutes = getDefaultCreateStartMinutes(dateKey);
    const selectedCustomer = customers.find((customer) => customer.id === selectedCustomerId);

    openDrawer({
      mode: "create",
      entryType: "customer",
      entryId: selectedCustomer?.id || "",
      entryName: selectedCustomer?.name || "",
      entryNote: selectedCustomer?.note || "",
      dateKey,
      startMinutes: clampMinutes(startMinutes, SCHEDULE_START_MINUTES, SCHEDULE_END_MINUTES - SLOT_MINUTES)
    });

    window.setTimeout(() => {
      if (selectedCustomer?.id) {
        elements.startTime?.focus?.();
      } else {
        elements.drawerSubjectPicker?.focus?.();
      }
    }, 0);
  }

  function renderCalendar() {
    if (!elements.calendarGrid) return;

    if (mobileViewMode === MOBILE_VIEW_MODES.agenda) {
      try {
        elements.calendarGrid.classList.remove("is-month-view");
        elements.calendarGrid.classList.remove("is-mobile-day-view");
        elements.calendarGrid.innerHTML = renderAgendaView();

        Array.from(elements.calendarGrid.querySelectorAll("[data-agenda-action='edit']")).forEach((node) => {
          node.addEventListener("click", handleAgendaEditClick);
        });
      } catch (error) {
        try {
          console.error("Agenda render failed", error);
        } catch {}
        elements.calendarGrid.innerHTML = `
          <div class="appointment-empty">
            Calendar failed to render. Please refresh the page.
          </div>
        `;
      }
      return;
    }

    if (mobileViewMode === MOBILE_VIEW_MODES.month) {
      try {
        elements.calendarGrid.classList.remove("is-mobile-day-view");
        elements.calendarGrid.classList.add("is-month-view");
        elements.calendarGrid.innerHTML = renderMonthView();
      } catch (error) {
        try {
          console.error("Month render failed", error);
        } catch {}
        elements.calendarGrid.innerHTML = `
          <div class="appointment-empty">
            Calendar failed to render. Please refresh the page.
          </div>
        `;
      }
      return;
    }

    elements.calendarGrid.classList.remove("is-month-view");
    try {
      const days = getVisibleCalendarDays();
      elements.calendarGrid.style.setProperty("--slot-count", String(SCHEDULE_SLOTS.length));
      elements.calendarGrid.style.setProperty("--slot-height", `${SLOT_HEIGHT}px`);
      elements.calendarGrid.style.setProperty("--day-count", String(days.length));
      elements.calendarGrid.classList.toggle("is-mobile-day-view", mobileViewMode === MOBILE_VIEW_MODES.day);

      const showMobileWeekRangeRow = isMobileLayout() && mobileViewMode === MOBILE_VIEW_MODES.week;
      const showMobileDayCornerLogo = isMobileLayout() && mobileViewMode === MOBILE_VIEW_MODES.day;

      if (showMobileDayCornerLogo) {
        const scheduleBoard = elements.calendarGrid.querySelector(".schedule-board");
        const scheduleHeader = scheduleBoard?.querySelector?.(".schedule-header");
        const scheduleBody = scheduleBoard?.querySelector?.(".schedule-body");
        const cornerLogo = scheduleHeader?.querySelector?.(".schedule-corner-logo");
        const existingDayHead = scheduleHeader?.querySelector?.(".schedule-day-head");
        const existingScheduleDay = scheduleBody?.querySelector?.(".schedule-day");
        const existingTimeRail = scheduleBody?.querySelector?.(".time-rail");

        if (cornerLogo && existingDayHead && existingScheduleDay && existingTimeRail) {
          const day = days[0];
          existingDayHead.outerHTML = renderScheduleHeader(day).trim();
          existingScheduleDay.outerHTML = renderScheduleDay(day).trim();

          Array.from(elements.calendarGrid.querySelectorAll(".time-slot")).forEach((slot) => {
            slot.addEventListener("dragover", handleTimeSlotDragOver);
            slot.addEventListener("dragleave", handleTimeSlotDragLeave);
            slot.addEventListener("drop", handleTimeSlotDrop);
          });
          return;
        }
      }

      const scheduleCornerMarkup = showMobileDayCornerLogo
        ? `<div class="schedule-corner"><img class="schedule-corner-logo" data-brand-logo="true" src="${escapeHtml(BRAND_LOGO_SRC)}" alt="" aria-hidden="true" width="68" height="68" decoding="sync" draggable="false"><span>Time</span></div>`
        : `<div class="schedule-corner">Time</div>`;

      const showGlancePanel = !isMobileLayout() && mobileViewMode === MOBILE_VIEW_MODES.week;

      const scheduleBoardMarkup = `
        <div class="schedule-board">
          ${showMobileWeekRangeRow ? renderMobileWeekRangeRow() : ""}
          <div class="schedule-header">
            ${scheduleCornerMarkup}
            ${days.map(renderScheduleHeader).join("")}
          </div>
          <div class="schedule-body">
            <div class="time-rail">
              ${SCHEDULE_SLOTS.map(renderTimeLabel).join("")}
            </div>
            ${days.map(renderScheduleDay).join("")}
          </div>
        </div>
      `;

      const scheduleShellClass = `schedule-shell${isMobileLayout() ? " schedule-shell-mobile-week" : ""}`;

      elements.calendarGrid.innerHTML = showGlancePanel
        ? `<div class="${scheduleShellClass}">${scheduleBoardMarkup}${renderTodayAtAGlancePanel(days)}</div>`
        : scheduleBoardMarkup;

      Array.from(elements.calendarGrid.querySelectorAll(".time-slot")).forEach((slot) => {
        slot.addEventListener("dragover", handleTimeSlotDragOver);
        slot.addEventListener("dragleave", handleTimeSlotDragLeave);
        slot.addEventListener("drop", handleTimeSlotDrop);
      });
    } catch (error) {
      try {
        console.error("Calendar render failed", error);
      } catch {}

      elements.calendarGrid.classList.remove("is-mobile-day-view");
      elements.calendarGrid.innerHTML = `
        <div class="appointment-empty">
          Calendar failed to render. Please refresh the page.
        </div>
      `;
    }
  }

  function renderMobileWeekRangeRow() {
    const weekEnd = addDays(visibleWeekStart, 6);
    const startYear = visibleWeekStart.getFullYear();
    const endYear = weekEnd.getFullYear();
    const sameYear = startYear === endYear;
    const sameMonth = sameYear && visibleWeekStart.getMonth() === weekEnd.getMonth();
    let label = "";
    if (sameMonth) {
      const monthLabel = visibleWeekStart.toLocaleDateString(undefined, { month: "short" });
      label = `${monthLabel} ${visibleWeekStart.getDate()} \u2013 ${weekEnd.getDate()}, ${startYear}`;
    } else if (sameYear) {
      label = `${formatMonthDay(visibleWeekStart)} \u2013 ${formatMonthDay(weekEnd)}, ${startYear}`;
    } else {
      label = `${formatMonthDay(visibleWeekStart)}, ${startYear} \u2013 ${formatMonthDay(weekEnd)}, ${endYear}`;
    }

    return `
      <div class="mobile-week-range-row">
        <div class="mobile-week-range-spacer" aria-hidden="true"></div>
        <div class="mobile-week-range-controls" aria-label="Week navigation">
          <button class="mobile-week-range-button" type="button" data-week-nav="prev" aria-label="Previous week">
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M14.5 18l-6-6 6-6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"></path>
            </svg>
          </button>
          <div class="mobile-week-range-label" aria-live="polite">${escapeHtml(label)}</div>
          <button class="mobile-week-range-button" type="button" data-week-nav="next" aria-label="Next week">
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M9.5 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"></path>
            </svg>
          </button>
        </div>
      </div>
    `;
  }

  function renderMonthView() {
    const monthStart = getStartOfMonth(visibleMonthStart);
    const monthIndex = monthStart.getMonth();
    const gridDays = getMonthGridDays(monthStart);
    const appointmentsByDateKey = appointments.reduce((accumulator, entry) => {
      const key = entry?.dateKey;
      if (!key) return accumulator;
      if (!accumulator[key]) accumulator[key] = [];
      accumulator[key].push(entry);
      return accumulator;
    }, {});

    Object.values(appointmentsByDateKey).forEach((list) => {
      list.sort((a, b) => {
        const startA = Number(a?.startMinutes);
        const startB = Number(b?.startMinutes);
        if (Number.isFinite(startA) && Number.isFinite(startB) && startA !== startB) return startA - startB;
        return String(a?.id || "").localeCompare(String(b?.id || ""));
      });
    });

    const weekdayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

    return `
      <div class="month-view-nav" aria-label="Month navigation">
        <button class="home-nav-button month-view-nav-button" type="button" data-month-nav="prev" aria-label="Previous month">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M14.5 18l-6-6 6-6" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"></path>
          </svg>
        </button>
        <div class="month-view-label" aria-live="polite">${escapeHtml(formatMonthYear(monthStart))}</div>
        <button class="home-nav-button month-view-nav-button" type="button" data-month-nav="next" aria-label="Next month">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M9.5 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"></path>
          </svg>
        </button>
      </div>
      <section class="month-board" aria-label="${escapeHtml(formatMonthYear(monthStart))}">
        <div class="month-grid" role="grid" aria-readonly="true">
          ${weekdayLabels.map((label) => `<div class="month-dow" role="columnheader">${escapeHtml(label)}</div>`).join("")}
          ${gridDays.map((day) => {
            const dateKey = formatDateKey(day);
            const dayAppointments = appointmentsByDateKey[dateKey] || [];
            const visibleAppointments = dayAppointments.slice(0, 3);
            const moreCount = Math.max(0, dayAppointments.length - visibleAppointments.length);
            const weather = weatherState.dailyByDate?.[dateKey];
            const weatherVisual = Number.isFinite(weather?.weatherCode) ? getWeatherVisual(weather.weatherCode) : null;
            const high = Number.isFinite(weather?.maxTemp) ? `${Math.round(weather.maxTemp)}\u00B0` : "";
            const low = Number.isFinite(weather?.minTemp) ? `${Math.round(weather.minTemp)}\u00B0` : "";
            const tempLabel = high && low ? `${high} / ${low}` : "";
            const tempIconMarkup = weatherVisual
              ? `<span class="weather-icon ${escapeHtml(weatherVisual.className)}" aria-hidden="true">${weatherVisual.icon}</span>`
              : "";
            const tempTextMarkup = tempLabel ? `<span class="month-day-temp-text">${escapeHtml(tempLabel)}</span>` : "";
            const tempMarkup = (tempIconMarkup || tempTextMarkup)
              ? `<span class="month-day-temp" aria-hidden="true">${tempIconMarkup}${tempTextMarkup}</span>`
              : "";
            const isOutside = day.getMonth() !== monthIndex;
            const isSelected = dateKey === monthSelectedDateKey;
            const classes = [
              "month-cell",
              isOutside ? "is-outside" : "",
              isSelected ? "is-selected" : "",
              isToday(day) ? "is-today" : ""
            ].filter(Boolean).join(" ");
            const label = `${formatWeekday(day)}, ${formatMonthDay(day)}`;
            const monthPrefix = day.getDate() === 1 ? `${day.toLocaleDateString(undefined, { month: "short" })} ` : "";
            const dayNumberLabel = `${monthPrefix}${day.getDate()}`;

            const appointmentMarkup = visibleAppointments.map((appointment) => {
              const entryMeta = getAppointmentEntryMeta(appointment);
              const name = appointment.entryType === "customer"
                ? (formatNameSurnameFirst(entryMeta.name) || entryMeta.name)
                : entryMeta.name;
              const start = Number(appointment?.startMinutes);
              const timeLabel = Number.isFinite(start) ? formatMinutes(start) : "";
              const title = timeLabel ? `${timeLabel} ${name}` : name;
              const color = entryMeta.color || "#6fb8ff";
              return `
                <div class="month-event" style="--month-event-color:${escapeHtml(color)};--month-event-bg:${escapeHtml(hexToRgba(color, 0.16))}">
                  ${escapeHtml(title)}
                </div>
              `;
            }).join("");

            const moreMarkup = moreCount ? `<div class="month-more">+${moreCount} more</div>` : "";
            return `
              <button
                class="${escapeHtml(classes)}"
                type="button"
                data-month-action="select"
                data-date-key="${escapeHtml(dateKey)}"
                ${isSelected ? "aria-current=\"date\"" : ""}
                aria-label="Open ${escapeHtml(label)}"
              >
                <span class="month-cell-top">
                  <span class="month-day-number">${escapeHtml(dayNumberLabel)}</span>
                </span>
                <div class="month-events" aria-hidden="true">
                  ${appointmentMarkup}
                  ${moreMarkup}
                </div>
                ${tempMarkup}
              </button>
            `;
          }).join("")}
        </div>
      </section>
    `;
  }

  function getMonthGridDays(monthStart) {
    const start = getStartOfWeek(monthStart);
    const monthEnd = getStartOfDay(new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0));
    const end = addDays(getStartOfWeek(monthEnd), 6);
    const dayCount = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
    return Array.from({ length: dayCount }, (_, index) => addDays(start, index));
  }

  function renderAgendaView() {
    const weekEnd = addDays(visibleWeekStart, 6);
    const startKey = formatDateKey(visibleWeekStart);
    const endKey = formatDateKey(weekEnd);

    const weekAppointments = appointments
      .filter((appointment) => appointment?.dateKey >= startKey && appointment?.dateKey <= endKey)
      .slice()
      .sort((a, b) => {
        const dateCompare = String(a?.dateKey || "").localeCompare(String(b?.dateKey || ""));
        if (dateCompare !== 0) return dateCompare;
        return Number(a?.startMinutes ?? 0) - Number(b?.startMinutes ?? 0);
      });

    const agendaHeader = `
      <div class="agenda-board-header" aria-label="Weekly Agenda navigation">
        <button class="agenda-week-nav" type="button" data-week-nav="prev" aria-label="Previous week">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M14.5 18l-6-6 6-6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"></path>
          </svg>
        </button>
        <h2 class="agenda-board-title">Weekly Agenda (${weekAppointments.length})</h2>
        <button class="agenda-week-nav" type="button" data-week-nav="next" aria-label="Next week">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M9.5 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"></path>
          </svg>
        </button>
      </div>
    `;

    if (!weekAppointments.length) {
      return `
        <div class="agenda-board">
          ${agendaHeader}
          <div class="appointment-empty">No appointments scheduled for this week yet.</div>
        </div>
      `;
    }

    const groupedByDate = weekAppointments.reduce((acc, appointment) => {
      const key = appointment.dateKey;
      if (!acc[key]) acc[key] = [];
      acc[key].push(appointment);
      return acc;
    }, {});

    const dayKeys = Object.keys(groupedByDate).sort((a, b) => a.localeCompare(b));

    return `
      <div class="agenda-board">
        ${agendaHeader}
        ${dayKeys.map((dateKey) => {
          const day = parseDateKey(dateKey);
          const headerLabel = day ? `${formatWeekday(day)}, ${formatMonthDay(day)}` : dateKey;
          const dayItems = groupedByDate[dateKey] || [];
          return `
            <section class="agenda-day">
              <header class="agenda-day-head">
                <strong>${escapeHtml(headerLabel)}</strong>
                <span class="agenda-day-count">${dayItems.length} item${dayItems.length === 1 ? "" : "s"}</span>
              </header>
              <div class="agenda-list">
                ${dayItems.map((appointment) => {
                  const meta = getAppointmentEntryMeta(appointment);
                   const title = appointment.entryType === "customer"
                     ? (formatNameSurnameFirst(meta.name) || meta.name)
                     : meta.name;
                   const note = appointment.note || meta.note || "";
                   const detail = buildAppointmentDetailText(appointment, note);
                   const timeLabel = `${formatMinutes(appointment.startMinutes)} - ${formatMinutes(appointment.endMinutes)}`;
                   const onlineBadge = renderOnlineBookingBadge(appointment);
                   const moneyBadge = renderAppointmentMoneyBadge(appointment);
                   const badges = (onlineBadge || moneyBadge)
                     ? `<span class="agenda-badges">${onlineBadge}${moneyBadge}</span>`
                     : "";
                   return `
                     <article
                       class="agenda-item"
                       data-agenda-action="edit"
                       data-appointment-id="${escapeHtml(appointment.id)}"
                     >
                       <div class="agenda-time">${escapeHtml(timeLabel)}</div>
                       <div class="agenda-main">
                         <div class="agenda-title-row">
                           <span class="agenda-dot" style="background:${escapeHtml(meta.color)}"></span>
                           <strong class="agenda-title">${escapeHtml(title)}</strong>
                           ${badges}
                         </div>
                         ${detail ? `<div class="agenda-note">${escapeHtml(detail)}</div>` : ""}
                       </div>
                     </article>
                   `;
                }).join("")}
              </div>
            </section>
          `;
        }).join("")}
      </div>
    `;
  }

  function handleAgendaEditClick(event) {
    const appointmentId = event.currentTarget?.getAttribute?.("data-appointment-id");
    if (!appointmentId) return;
    const appointment = appointments.find((entry) => entry.id === appointmentId);
    if (!appointment) return;
    openDrawer({ mode: "edit", appointment });
  }

  const CANADIAN_REGION_ABBREVIATIONS = {
    alberta: "AB",
    "british columbia": "BC",
    manitoba: "MB",
    "new brunswick": "NB",
    "newfoundland and labrador": "NL",
    "northwest territories": "NT",
    "nova scotia": "NS",
    nunavut: "NU",
    ontario: "ON",
    "prince edward island": "PE",
    quebec: "QC",
    "québec": "QC",
    saskatchewan: "SK",
    yukon: "YT",
    "yukon territory": "YT"
  };

  const US_STATE_ABBREVIATIONS = {
    alabama: "AL",
    alaska: "AK",
    arizona: "AZ",
    arkansas: "AR",
    california: "CA",
    colorado: "CO",
    connecticut: "CT",
    delaware: "DE",
    florida: "FL",
    georgia: "GA",
    hawaii: "HI",
    idaho: "ID",
    illinois: "IL",
    indiana: "IN",
    iowa: "IA",
    kansas: "KS",
    kentucky: "KY",
    louisiana: "LA",
    maine: "ME",
    maryland: "MD",
    massachusetts: "MA",
    michigan: "MI",
    minnesota: "MN",
    mississippi: "MS",
    missouri: "MO",
    montana: "MT",
    nebraska: "NE",
    nevada: "NV",
    "new hampshire": "NH",
    "new jersey": "NJ",
    "new mexico": "NM",
    "new york": "NY",
    "north carolina": "NC",
    "north dakota": "ND",
    ohio: "OH",
    oklahoma: "OK",
    oregon: "OR",
    pennsylvania: "PA",
    "rhode island": "RI",
    "south carolina": "SC",
    "south dakota": "SD",
    tennessee: "TN",
    texas: "TX",
    utah: "UT",
    vermont: "VT",
    virginia: "VA",
    washington: "WA",
    "west virginia": "WV",
    wisconsin: "WI",
    wyoming: "WY",
    "district of columbia": "DC"
  };

  function formatCityRegionLabel(value) {
    const raw = (value || "").trim();
    if (!raw) return "";

    const parts = raw.split(",").map((part) => part.trim()).filter(Boolean);
    if (!parts.length) return "";
    if (parts.length === 1) return parts[0];

    const city = parts[0];
    const regionRaw = parts[1] || "";
    const regionClean = regionRaw.replace(/\./g, "").trim();
    if (!regionClean) return city;

    if (/^[A-Za-z]{2}$/.test(regionClean)) {
      return `${city}, ${regionClean.toUpperCase()}`;
    }

    const lookupKey = regionClean
      .toLowerCase()
      .replace(/&/g, "and")
      .replace(/\s+/g, " ")
      .trim();
    const canadianAbbr = CANADIAN_REGION_ABBREVIATIONS[lookupKey];
    if (canadianAbbr) return `${city}, ${canadianAbbr}`;

    const usAbbr = US_STATE_ABBREVIATIONS[lookupKey];
    if (usAbbr) return `${city}, ${usAbbr}`;

    return `${city}, ${regionClean}`;
  }

  let mobileDayBarFlashTimeoutId = null;

  function flashMobileDayBarControl(node) {
    const controls = [
      elements.mobilePrevDayBtn,
      elements.mobileNextDayBtn,
      elements.mobileWeekViewBtn,
      elements.mobileMonthViewBtn
    ].filter(Boolean);

    controls.forEach((control) => control.classList.remove("is-selected"));

    if (!(node instanceof HTMLElement)) return;

    node.classList.add("is-selected");

    if (mobileDayBarFlashTimeoutId) {
      window.clearTimeout(mobileDayBarFlashTimeoutId);
    }

    mobileDayBarFlashTimeoutId = window.setTimeout(() => {
      controls.forEach((control) => control.classList.remove("is-selected"));
    }, 240);
  }

  function renderMobileDayBar() {
    if (!elements.mobileDayLabel) return;

    const selectedDay = getSelectedMobileDay();
    const weekEnd = addDays(visibleWeekStart, 6);
    const isAgendaMode = mobileViewMode === MOBILE_VIEW_MODES.agenda;
    const isWeekMode = mobileViewMode === MOBILE_VIEW_MODES.week;
    const isMonthMode = mobileViewMode === MOBILE_VIEW_MODES.month;

    elements.agendaBtn?.classList.toggle("is-active", isAgendaMode);
    elements.mobileAgendaBtn?.classList.toggle("is-active", isAgendaMode);

    if (elements.mobileViewSelect) {
      elements.mobileViewSelect.value = isAgendaMode
        ? MOBILE_VIEW_MODES.agenda
        : (isMonthMode ? MOBILE_VIEW_MODES.month : (isWeekMode ? MOBILE_VIEW_MODES.week : "today"));
    }

    if (elements.mobileCityLabel) {
      const cityLabel = formatCityRegionLabel(weatherState.city);
      elements.mobileCityLabel.textContent = cityLabel;
      elements.mobileCityLabel.hidden = !cityLabel;
    }
    const prevLabel = isMonthMode ? "Previous Month" : ((isWeekMode || isAgendaMode) ? "Previous Week" : "Previous Day");
    const nextLabel = isMonthMode ? "Next Month" : ((isWeekMode || isAgendaMode) ? "Next Week" : "Next Day");
    if (elements.mobilePrevNavBtn) {
      elements.mobilePrevNavBtn.setAttribute("aria-label", prevLabel);
      elements.mobilePrevNavBtn.title = prevLabel;
    }
    if (elements.mobileNextNavBtn) {
      elements.mobileNextNavBtn.setAttribute("aria-label", nextLabel);
      elements.mobileNextNavBtn.title = nextLabel;
    }
    elements.mobileDayViewBtn?.classList.toggle("is-active", !isWeekMode && !isAgendaMode && !isMonthMode);
    elements.mobileWeekViewBtn?.classList.toggle("is-active", isWeekMode && !isAgendaMode);
    elements.mobileMonthViewBtn?.classList.toggle("is-active", isMonthMode && !isAgendaMode);
    if (elements.mobileDayViewBtn) elements.mobileDayViewBtn.setAttribute("aria-selected", String(!isWeekMode && !isAgendaMode && !isMonthMode));
    if (elements.mobileWeekViewBtn) elements.mobileWeekViewBtn.setAttribute("aria-selected", String(isWeekMode && !isAgendaMode));
    if (elements.mobileMonthViewBtn) elements.mobileMonthViewBtn.setAttribute("aria-selected", String(isMonthMode && !isAgendaMode));

    let rangeLabel = "";
    if (isMonthMode) {
      rangeLabel = formatMonthYear(visibleMonthStart);
    } else if (isWeekMode || isAgendaMode) {
      const startYear = visibleWeekStart.getFullYear();
      const endYear = weekEnd.getFullYear();
      const sameYear = startYear === endYear;
      const sameMonth = sameYear && visibleWeekStart.getMonth() === weekEnd.getMonth();
      if (sameMonth) {
        const monthLabel = visibleWeekStart.toLocaleDateString(undefined, { month: "short" });
        rangeLabel = `${monthLabel} ${visibleWeekStart.getDate()} \u2013 ${weekEnd.getDate()}, ${startYear}`;
      } else if (sameYear) {
        rangeLabel = `${formatMonthDay(visibleWeekStart)} \u2013 ${formatMonthDay(weekEnd)}, ${startYear}`;
      } else {
        rangeLabel = `${formatMonthDay(visibleWeekStart)}, ${startYear} \u2013 ${formatMonthDay(weekEnd)}, ${endYear}`;
      }
    } else {
      rangeLabel = `${formatWeekday(selectedDay)}, ${formatMonthDay(selectedDay)}`;
    }
    elements.mobileDayLabel.textContent = rangeLabel;
  }

  function renderScheduleHeader(day) {
    const weather = weatherState.dailyByDate?.[formatDateKey(day)];
    const isDayMode = mobileViewMode === MOBILE_VIEW_MODES.day;
    const isWeekMode = mobileViewMode === MOBILE_VIEW_MODES.week;
    const showCity = isMobileLayout() && isDayMode;
    const cityLabel = showCity ? formatCityRegionLabel(weatherState.city) : "";
    const showDateNumber = isDayMode || isWeekMode;
    const dayNameLabel = formatWeekday(day);
    const dayMetaLabel = showDateNumber ? String(day.getDate()) : formatMonthDay(day);
    return `
      <div class="schedule-day-head ${isToday(day) ? "is-today" : ""}">
        <div class="schedule-weather ${weather ? "has-weather" : ""}">
          ${cityLabel ? `<a class="weather-city" href="./weather-settings.html" aria-label="Update weather city">${escapeHtml(cityLabel)}</a>` : ""}
          <div class="weather-row">
            ${renderWeatherMarkup(weather)}
          </div>
        </div>
        <span class="day-name">${escapeHtml(dayNameLabel)}</span>
        <strong class="day-meta">${escapeHtml(dayMetaLabel)}</strong>
      </div>
    `;
  }

  function renderWeatherMarkup(weather) {
    if (!weather) {
      return `<a class="weather-placeholder" href="./weather-settings.html" aria-label="Add weather (open weather settings)">Add weather</a>`;
    }

    const weatherVisual = getWeatherVisual(weather.weatherCode);
    const high = Number.isFinite(weather.maxTemp) ? `${Math.round(weather.maxTemp)}\u00B0` : "--";
    const low = Number.isFinite(weather.minTemp) ? `${Math.round(weather.minTemp)}\u00B0` : "--";
    return `
      <span class="weather-icon ${escapeHtml(weatherVisual.className)}" aria-hidden="true">${weatherVisual.icon}</span>
      <span class="weather-temp">${escapeHtml(high)}</span>
      <span class="weather-range">${escapeHtml(low)}</span>
    `;
  }

  function handleCustomerPickerChange(event) {
    selectedCustomerId = event.target.value;
    writeSelectedCustomerId(selectedCustomerId);
    renderCustomers();
    renderMobileDayBar();
  }

  function renderTasks() {
    if (!elements.taskPicker || !elements.taskList) return;
    const draftTaskName = valueOf(elements.taskName);

    if (!tasks.some((task) => task.id === selectedTaskId)) {
      selectedTaskId = "";
    }

    elements.taskPicker.innerHTML = [
      `<option value="" ${selectedTaskId ? "" : "selected"}>New Task</option>`,
      ...tasks.map((task) => `
        <option value="${escapeHtml(task.id)}" ${task.id === selectedTaskId ? "selected" : ""}>
          ${escapeHtml(task.name)}
        </option>
      `)
    ].join("");

    if (!selectedTaskId && draftTaskName) {
      elements.taskList.innerHTML = renderTaskCard({
        id: "",
        name: draftTaskName,
        note: "This is a one-off task. You can schedule it right away without saving it first."
      }, { isDraft: true });

      bindTaskCardEvents();
      return;
    }

    if (!tasks.length) {
      elements.taskList.innerHTML = `<div class="appointment-empty">No saved tasks yet. Type a task above to place a one-off task on the calendar, or save one to reuse it later.</div>`;
      return;
    }

    if (!selectedTaskId) {
      elements.taskList.innerHTML = `<div class="appointment-empty">New Task is ready. Type a task above to place it without saving, or choose a saved task from the dropdown.</div>`;
      return;
    }

    const selectedTask = tasks.find((task) => task.id === selectedTaskId);
    if (!selectedTask) {
      elements.taskList.innerHTML = `<div class="appointment-empty">Choose a saved task or start a new one.</div>`;
      return;
    }

    elements.taskList.innerHTML = renderTaskCard(selectedTask);
    bindTaskCardEvents();
  }

  function renderTaskCard(task, options = {}) {
    const isDraft = Boolean(options.isDraft);
    const taskId = task.id || "";
    const taskName = task.name || "Untitled Task";
    const taskNote = task.note || "";
    const mobileLayout = isMobileLayout();
    const taskActionMarkup = isDraft
      ? `<span class="task-state-pill">Draft</span>`
      : `
            <button
              class="customer-edit-button"
              type="button"
              data-task-action="edit"
              data-task-id="${escapeHtml(taskId)}"
            >
              Edit
            </button>
            <span class="task-state-pill">Saved</span>
        `;

    const dragMarkup = mobileLayout ? "" : `
        <div
          class="customer-drag-handle"
          draggable="true"
          data-entry-type="task"
          data-entry-id="${escapeHtml(taskId)}"
          data-entry-name="${escapeHtml(taskName)}"
          data-entry-note="${escapeHtml(taskNote)}"
        >
          Drag Task To Schedule
        </div>
    `;

    const hintText = (() => {
      if (mobileLayout) {
        return isDraft
          ? "This task is not saved. Tap any half-hour slot below to schedule it once."
          : "Tap any half-hour slot below to schedule this task.";
      }

      return isDraft
        ? "This task is not saved. Drag it into any half-hour slot or tap a slot to schedule it once."
        : "Choose New Task to start another one, or drop this task into any half-hour slot.";
    })();

    return `
      <article class="customer-card task-card ${isDraft ? "is-draft-task-card" : ""}" data-task-id="${escapeHtml(taskId)}">
        <div
          class="customer-card-top"
          ${isDraft ? "" : `data-task-action="edit" data-task-id="${escapeHtml(taskId)}"`}
        >
          <strong class="customer-name">${escapeHtml(taskName)}</strong>
          <div class="customer-card-actions">
            ${taskActionMarkup}
          </div>
        </div>
        <p class="customer-note">${escapeHtml(taskNote || "Tasks can be dropped into the calendar and they will show in light blue.")}</p>
        ${dragMarkup}
        <p class="selected-customer-hint">${escapeHtml(hintText)}</p>
      </article>
    `;
  }

  function bindTaskCardEvents() {
    Array.from(elements.taskList.querySelectorAll("[data-task-action='edit']")).forEach((editNode) => {
      editNode.addEventListener("mousedown", handleTaskEditTrigger);
      editNode.addEventListener("click", handleTaskEditTrigger);
    });

    Array.from(elements.taskList.querySelectorAll(".customer-drag-handle")).forEach((draggableNode) => {
      draggableNode.addEventListener("dragstart", handleEntryDragStart);
      draggableNode.addEventListener("dragend", handleEntryDragEnd);
    });
  }

  function handleTaskPickerChange(event) {
    selectedTaskId = event.target.value;
    if (!selectedTaskId) {
      resetTaskForm();
      renderTasks();
      renderMobileDayBar();
      return;
    }

    openTaskEditor(selectedTaskId);
    renderTasks();
  }

  function handleTaskDraftInput() {
    if (selectedTaskId) return;
    renderTasks();
    renderMobileDayBar();
  }

  function renderTimeLabel(slot, index) {
    const minutes = Number(slot?.minutes);
    const safeMinutes = Number.isFinite(minutes) ? minutes : 0;
    const isHour = safeMinutes % 60 === 0;
    const useCompactWeekLabels = isMobileLayout() && mobileViewMode === MOBILE_VIEW_MODES.week;
    const label = useCompactWeekLabels
      ? (isHour
        ? (() => {
          const hours24 = Math.floor(safeMinutes / 60);
          const hours12 = hours24 % 12 || 12;
          const suffix = hours24 >= 12 ? "pm" : "am";
          return `${hours12}${suffix}`;
        })()
        : "-")
      : formatMinutes(safeMinutes);
    return `
      <div class="time-label ${isHour ? "is-hour" : ""}">
        <span>${escapeHtml(label)}</span>
      </div>
    `;
  }

  function renderScheduleDay(day) {
    const dateKey = formatDateKey(day);
    const dayAppointments = appointments
      .filter((appointment) => appointment?.dateKey === dateKey)
      .sort((a, b) => a.startMinutes - b.startMinutes);

    return `
      <section class="schedule-day ${isToday(day) ? "is-today" : ""}" data-date-key="${escapeHtml(dateKey)}">
        <div class="schedule-slot-column">
          ${SCHEDULE_SLOTS.map((slot) => `
            <button
              class="time-slot ${slot.minutes % 60 === 0 ? "is-hour" : ""}"
              type="button"
              data-slot-action="open"
              data-date-key="${escapeHtml(dateKey)}"
              data-start-minutes="${slot.minutes}"
              aria-label="Schedule on ${escapeHtml(formatWeekday(day))} at ${escapeHtml(formatMinutes(slot.minutes))}"
            ></button>
          `).join("")}
        </div>
        <div class="appointment-layer">
          ${dayAppointments.map(renderTimedAppointment).join("")}
        </div>
        ${renderNowIndicator(day)}
      </section>
    `;
  }

  function getGlanceTargetDay(days) {
    const list = Array.isArray(days) ? days : [];
    if (!list.length) return getStartOfDay(new Date());

    const todayKey = formatDateKey(new Date());
    const todayMatch = list.find((day) => formatDateKey(day) === todayKey);
    if (todayMatch) return getStartOfDay(todayMatch);

    return getStartOfDay(list[0]);
  }

  function getCustomerName(customerId) {
    const id = String(customerId || "").trim();
    if (!id) return "";
    const match = customers.find((customer) => customer.id === id);
    return match ? match.name : "";
  }

  function renderTodayAtAGlancePanel(days) {
    const day = getGlanceTargetDay(days);
    const dateKey = formatDateKey(day);
    const weekStart = getStartOfWeek(day);
    const weekEnd = addDays(weekStart, 6);
    const weekStartKey = formatDateKey(weekStart);
    const weekEndKey = formatDateKey(weekEnd);

    const formatScheduledMinutes = (totalMinutes) => {
      const minutes = Number(totalMinutes);
      if (!Number.isFinite(minutes) || minutes <= 0) return "0h";
      const hours = Math.floor(minutes / 60);
      const remainderMinutes = minutes % 60;
      return `${hours}h${remainderMinutes ? ` ${remainderMinutes}m` : ""}`;
    };

    const dayAppointments = appointments
      .filter((appointment) => appointment?.dateKey === dateKey)
      .filter((appointment) => {
        const status = normalizeAppointmentStatus(appointment?.status);
        return status !== "canceled" && status !== "refunded";
      })
      .slice()
      .sort((a, b) => (a.startMinutes ?? 0) - (b.startMinutes ?? 0));

    const weekAppointments = appointments
      .filter((appointment) => appointment?.dateKey >= weekStartKey && appointment?.dateKey <= weekEndKey)
      .filter((appointment) => {
        const status = normalizeAppointmentStatus(appointment?.status);
        return status !== "canceled" && status !== "refunded";
      });

    const customerAppointments = dayAppointments.filter((appointment) => String(appointment?.entryType || "customer") === "customer");
    const totalCents = customerAppointments.reduce((sum, appointment) => sum + normalizeAmountCents(appointment?.amountCents), 0);
    const unpaidCents = customerAppointments.reduce((sum, appointment) => sum + (appointment?.isPaid ? 0 : normalizeAmountCents(appointment?.amountCents)), 0);

    const scheduledMinutes = dayAppointments.reduce((sum, appointment) => {
      const start = Number(appointment?.startMinutes);
      const end = Number(appointment?.endMinutes);
      if (!Number.isFinite(start) || !Number.isFinite(end)) return sum;
      return sum + Math.max(0, end - start);
    }, 0);
    const scheduledHoursLabel = scheduledMinutes > 0 ? formatScheduledMinutes(scheduledMinutes) : "none";

    const weekSessionMinutes = weekAppointments
      .filter((appointment) => String(appointment?.entryType || "customer") === "customer")
      .reduce((sum, appointment) => {
        const start = Number(appointment?.startMinutes);
        const end = Number(appointment?.endMinutes);
        if (!Number.isFinite(start) || !Number.isFinite(end)) return sum;
        return sum + Math.max(0, end - start);
      }, 0);

    const weekEventMinutes = weekAppointments
      .filter((appointment) => String(appointment?.entryType || "customer") !== "customer")
      .reduce((sum, appointment) => {
        const start = Number(appointment?.startMinutes);
        const end = Number(appointment?.endMinutes);
        if (!Number.isFinite(start) || !Number.isFinite(end)) return sum;
        return sum + Math.max(0, end - start);
      }, 0);

    const weekScheduledMinutes = weekSessionMinutes + weekEventMinutes;

    const weekSessionHoursLabel = formatScheduledMinutes(weekSessionMinutes);
    const weekEventHoursLabel = formatScheduledMinutes(weekEventMinutes);

    const weekScheduledHoursLabel = formatScheduledMinutes(weekScheduledMinutes);

    const weekDateLabel = `${formatMonthDay(weekStart)} \u2013 ${formatMonthDay(weekEnd)}`;

    const weekDayRows = Array.from({ length: 7 }, (_, offset) => {
      const currentDay = addDays(weekStart, offset);
      const currentKey = formatDateKey(currentDay);
      const dayMinutes = weekAppointments
        .filter((appointment) => appointment?.dateKey === currentKey)
        .filter((appointment) => String(appointment?.entryType || "customer") === "customer")
        .reduce((sum, appointment) => {
          const start = Number(appointment?.startMinutes);
          const end = Number(appointment?.endMinutes);
          if (!Number.isFinite(start) || !Number.isFinite(end)) return sum;
          return sum + Math.max(0, end - start);
        }, 0);
      const dayLabel = `${formatWeekday(currentDay)} ${currentDay.getDate()}`;
      return `
        <div class="glance-week-row" role="listitem">
          <span class="glance-week-day">${escapeHtml(dayLabel)}</span>
          <span class="glance-week-hours">${escapeHtml(formatScheduledMinutes(dayMinutes))}</span>
        </div>
      `;
    }).join("");

    const weekEventTotalRow = `
      <div class="glance-week-total-row" aria-label="Weekly events total">
        <div class="glance-week-total-label">Events</div>
        <div class="glance-week-total-value">${escapeHtml(weekEventHoursLabel)}</div>
      </div>
    `;

    const weekSessionTotalRow = `
      <div class="glance-week-total-row" aria-label="Weekly sessions total">
        <div class="glance-week-total-label">Sessions</div>
        <div class="glance-week-total-value">${escapeHtml(weekSessionHoursLabel)}</div>
      </div>
    `;

    const weekTotalRow = `
      <div class="glance-week-total-row" aria-label="Week total">
        <div class="glance-week-total-label">Total</div>
        <div class="glance-week-total-value">${escapeHtml(weekScheduledHoursLabel)}</div>
      </div>
    `;

    const weekTotals = `
      <div class="glance-week-total" aria-label="Week totals">
        ${weekSessionTotalRow}
        ${weekEventTotalRow}
        ${weekTotalRow}
      </div>
    `;

    // (Legacy) weekScheduledMinutes/weekScheduledHoursLabel/weekDayRows are now sessions-only per day,
    // with weekly event minutes shown separately in the totals section.

    /*
    const weekScheduledMinutes = weekAppointments.reduce((sum, appointment) => {
      const start = Number(appointment?.startMinutes);
      const end = Number(appointment?.endMinutes);
      if (!Number.isFinite(start) || !Number.isFinite(end)) return sum;
      return sum + Math.max(0, end - start);
    }, 0);
    */

    const payments = window.CalApptBilling?.readPayments?.() || [];
    const dayPayments = payments
      .filter((payment) => payment?.dateKey === dateKey)
      .filter((payment) => normalizeAmountCents(payment?.amountCents) > 0)
      .slice()
      .sort((a, b) => {
        const aTime = Date.parse(String(a?.createdAt || "")) || 0;
        const bTime = Date.parse(String(b?.createdAt || "")) || 0;
        return bTime - aTime;
      });
    const paymentsTotalCents = dayPayments.reduce((sum, payment) => sum + normalizeAmountCents(payment?.amountCents), 0);

    const appointmentCount = dayAppointments.length;
    const onlineAppointmentCount = dayAppointments.filter(isOnlineBookingAppointment).length;
    const hasPayments = dayPayments.length > 0;
    const showActivity = appointmentCount > 0 || hasPayments;

    const dateLabel = `${formatWeekday(day)}, ${formatMonthDay(day)}`;

    const paymentRows = dayPayments.slice(0, 3).map((payment) => {
      const amount = formatMoneyStatement(payment.amountCents);
      const customerName = getCustomerName(payment.customerId);
      const label = customerName ? `${customerName}` : "Payment";
      const paymentDate = parseDateKey(payment?.dateKey);
      const paymentDateLabel = paymentDate ? formatMonthDay(paymentDate) : "";
      const detailLabel = paymentDateLabel ? `${paymentDateLabel} \u00B7 ${label}` : label;
      return `
        <div class="glance-activity-row">
          <span class="glance-activity-title">Payment received</span>
          <span class="glance-activity-detail">${escapeHtml(detailLabel)}</span>
          <span class="glance-activity-amount">${escapeHtml(amount)}</span>
        </div>
      `;
    }).join("");

    const bookingRows = dayAppointments.slice(0, 3).map((appointment) => {
      const start = Number(appointment?.startMinutes);
      const end = Number(appointment?.endMinutes);
      const timeLabel = Number.isFinite(start) && Number.isFinite(end) ? formatMinutesRange(start, end) : "";
      const subject = getScheduleSubject(appointment.entryType, appointment.entryId, appointment.entryName, appointment.entryNote);
      const label = subject?.name || appointment.entryName || "Appointment";
      const titleLabel = timeLabel ? `${timeLabel} \u00B7 ${label}` : label;
      const onlineBadge = isOnlineBookingAppointment(appointment) ? `<span class="glance-badge">Online</span>` : "";
      return `
        <div class="glance-activity-row is-glance-appointment-row">
          <span class="glance-activity-title">${escapeHtml(titleLabel)}</span>
          <span class="glance-activity-detail"></span>
          <span class="glance-activity-amount">${onlineBadge}</span>
        </div>
      `;
    }).join("");

    const weekSummary = `
      <section class="glance-week" aria-label="Week at a glance">
        <header class="glance-head glance-week-head">
          <h3 class="glance-title">Week at a glance</h3>
          <div class="glance-date">${escapeHtml(weekDateLabel)}</div>
        </header>
        <div class="glance-week-days" role="list" aria-label="Daily session hours">
          ${weekDayRows}
        </div>
        ${weekTotals}
      </section>
    `;

    return `
      <aside class="glance-panel" aria-label="Today at a glance">
        <header class="glance-head">
          <h3 class="glance-title">Today at a glance</h3>
          <div class="glance-date">${escapeHtml(dateLabel)}</div>
        </header>

        <div class="glance-metrics" role="list">
          <div class="glance-metric" role="listitem">
            <div class="glance-metric-label">Hours Scheduled</div>
            <div class="glance-metric-value">${escapeHtml(scheduledHoursLabel)}</div>
          </div>
        </div>

        <section class="glance-activity" aria-label="Appointments">
          <div class="glance-activity-head">
            <span>Appointments - ${appointmentCount}${onlineAppointmentCount ? ` \u00B7 Online ${onlineAppointmentCount}` : ""}</span>
          </div>
          ${appointmentCount ? bookingRows : `<p class="glance-empty">No appointments scheduled yet.</p>`}
        </section>

        <div class="glance-metrics" role="list" aria-label="Payments summary">
          <div class="glance-metric" role="listitem">
            <div class="glance-metric-label">Payments</div>
            <div class="glance-metric-value">${escapeHtml(paymentsTotalCents ? formatMoneyStatement(paymentsTotalCents) : "$0.00")}</div>
          </div>
          <div class="glance-metric" role="listitem">
            <div class="glance-metric-label">Unpaid</div>
            <div class="glance-metric-value">${escapeHtml(unpaidCents ? formatMoneyStatement(unpaidCents) : "$0.00")}</div>
          </div>
          <div class="glance-metric" role="listitem">
            <div class="glance-metric-label">Total</div>
            <div class="glance-metric-value">${escapeHtml(totalCents ? formatMoneyStatement(totalCents) : "$0.00")}</div>
          </div>
        </div>

        ${hasPayments ? `
          <section class="glance-activity" aria-label="Payments">
            <div class="glance-activity-head">
              <span>Payments</span>
            </div>
            ${paymentRows}
          </section>
        ` : ""}

        ${weekSummary}
      </aside>
    `;
  }

  function formatDurationShort(minutes) {
    const total = Math.max(0, Math.round(Number(minutes) || 0));
    if (total <= 0) return "0m";
    if (total < 60) return `${total}m`;
    const hours = Math.floor(total / 60);
    const mins = total % 60;
    return mins ? `${hours}h ${mins}m` : `${hours}h`;
  }

  /* Solo-only build: employee/company mode removed.
  function getCompanyCalendarEmployees() {
    const active = employees.filter((employee) => employee.isActive).slice(0, EMPLOYEE_LIMIT);
    return (active.length ? active : employees.slice(0, EMPLOYEE_LIMIT)).slice();
  }

  function getCompanyDayEmployeePageInfo() {
    const list = getCompanyCalendarEmployees();
    const totalCount = list.length;
    const shouldUseSingleColumnDayLayout = isMobileLayout() && mobileViewMode === MOBILE_VIEW_MODES.day;

    if (shouldUseSingleColumnDayLayout) {
      const selected = list.find((employee) => employee.id === selectedEmployeeId) || list[0] || null;
      const visibleEmployees = selected ? [selected] : [];
      return {
        visibleEmployees,
        placeholders: Math.max(0, 1 - visibleEmployees.length),
        pageIndex: 0,
        pageCount: visibleEmployees.length ? 1 : 0,
        pageSize: 1,
        totalCount,
        showingStart: visibleEmployees.length ? 1 : 0,
        showingEnd: visibleEmployees.length ? 1 : 0,
        isSingleColumn: true
      };
    }

    const pageSize = EMPLOYEE_COLUMNS_PER_PAGE;
    const pageCount = Math.max(1, Math.ceil(totalCount / pageSize));
    companyDayEmployeePage = Math.max(0, Math.min(companyDayEmployeePage, pageCount - 1));
    const startIndex = companyDayEmployeePage * pageSize;
    const visibleEmployees = list.slice(startIndex, startIndex + pageSize);
    const placeholders = Math.max(0, pageSize - visibleEmployees.length);
    const showingStart = totalCount ? startIndex + 1 : 0;
    const showingEnd = Math.min(totalCount, startIndex + pageSize);

    return {
      visibleEmployees,
      placeholders,
      pageIndex: companyDayEmployeePage,
      pageCount,
      pageSize,
      totalCount,
      showingStart,
      showingEnd,
      isSingleColumn: false
    };
  }

  function getEmployeeBillableMinutesForDate(employeeId, dateKey) {
    const id = String(employeeId || "").trim();
    const key = String(dateKey || "").trim();
    if (!id || !key) return 0;
    return appointments
      .filter((appointment) => appointment.dateKey === key)
      .filter((appointment) => resolveEmployeeId(appointment.employeeId) === id)
      .filter((appointment) => appointment.entryType === "customer")
      .filter((appointment) => isAppointmentBillableByStatus(appointment))
      .reduce((sum, appointment) => sum + Math.max(0, (appointment.endMinutes - appointment.startMinutes)), 0);
  }

  function getEmployeeBillableMinutesForWeek(employeeId, weekStart) {
    const id = String(employeeId || "").trim();
    if (!id) return 0;
    const startKey = formatDateKey(weekStart);
    const endKey = formatDateKey(addDays(weekStart, 6));
    return appointments
      .filter((appointment) => appointment.dateKey >= startKey && appointment.dateKey <= endKey)
      .filter((appointment) => resolveEmployeeId(appointment.employeeId) === id)
      .filter((appointment) => appointment.entryType === "customer")
      .filter((appointment) => isAppointmentBillableByStatus(appointment))
      .reduce((sum, appointment) => sum + Math.max(0, (appointment.endMinutes - appointment.startMinutes)), 0);
  }

  function renderCompanyEmployeeHeader(employee, dateKey) {
    const minutes = getEmployeeBillableMinutesForDate(employee.id, dateKey);
    const color = employee.color || "#49dcb1";
    const hoursLabel = minutes > 0 ? formatDurationShort(minutes) : "";
    return `
      <div class="schedule-employee-head" data-employee-id="${escapeHtml(employee.id)}">
        <span class="schedule-employee-dot" style="background:${escapeHtml(color)}"></span>
        <strong class="schedule-employee-name">${escapeHtml(employee.name)}</strong>
        ${hoursLabel ? `<span class="schedule-employee-hours">${escapeHtml(hoursLabel)}</span>` : ""}
      </div>
    `;
  }

  function renderCompanyEmployeePlaceholderHeader() {
    return `
      <div class="schedule-employee-head is-placeholder" aria-hidden="true">
        <span class="schedule-employee-placeholder">Empty</span>
      </div>
    `;
  }

  function renderCompanyEmployeeDayColumn(employee, day) {
    const dateKey = formatDateKey(day);
    const dayAppointments = appointments
      .filter((appointment) => appointment.dateKey === dateKey)
      .filter((appointment) => resolveEmployeeId(appointment.employeeId) === employee.id)
      .sort((a, b) => a.startMinutes - b.startMinutes);

    return `
      <section class="schedule-day ${isToday(day) ? "is-today" : ""}" data-date-key="${escapeHtml(dateKey)}" data-employee-id="${escapeHtml(employee.id)}">
        <div class="schedule-slot-column">
          ${SCHEDULE_SLOTS.map((slot) => `
            <button
              class="time-slot ${slot.minutes % 60 === 0 ? "is-hour" : ""}"
              type="button"
              data-slot-action="open"
              data-date-key="${escapeHtml(dateKey)}"
              data-employee-id="${escapeHtml(employee.id)}"
              data-start-minutes="${slot.minutes}"
              aria-label="Schedule ${escapeHtml(employee.name)} on ${escapeHtml(formatWeekday(day))} at ${escapeHtml(formatMinutes(slot.minutes))}"
            ></button>
          `).join("")}
        </div>
        <div class="appointment-layer">
          ${dayAppointments.map(renderTimedAppointment).join("")}
        </div>
        ${renderNowIndicator(day)}
      </section>
    `;
  }

  function renderCompanyEmployeePlaceholderDayColumn(day) {
    const dateKey = formatDateKey(day);
    return `
      <section class="schedule-day is-placeholder" data-date-key="${escapeHtml(dateKey)}" aria-hidden="true">
        <div class="schedule-slot-column">
          ${SCHEDULE_SLOTS.map((slot) => `
            <div class="time-slot-placeholder ${slot.minutes % 60 === 0 ? "is-hour" : ""}"></div>
          `).join("")}
        </div>
      </section>
    `;
  }

  function renderCompanyDayToolbar(pageInfo) {
    if (pageInfo.isSingleColumn) return "";
    const canPrev = pageInfo.pageIndex > 0;
    const canNext = pageInfo.pageIndex < pageInfo.pageCount - 1;
    const rangeLabel = pageInfo.totalCount
      ? `Employees ${pageInfo.showingStart}\u2013${pageInfo.showingEnd} of ${pageInfo.totalCount}`
      : "No employees yet";
    return `
      <div class="company-day-toolbar">
        <div class="company-day-toolbar-group">
          <button class="ghost-icon-button company-day-nav" type="button" data-company-day-nav="prev" ${canPrev ? "" : "disabled"} aria-label="Previous employees">\u2039</button>
          <div class="company-day-toolbar-label">${escapeHtml(rangeLabel)}</div>
          <button class="ghost-icon-button company-day-nav" type="button" data-company-day-nav="next" ${canNext ? "" : "disabled"} aria-label="Next employees">\u203A</button>
        </div>
        <a class="primary-button company-day-add" href="./employees.html#employees-manager">Add employee</a>
      </div>
    `;
  }

  function renderCompanyDayView() {
    const day = getSelectedMobileDay();
    const dateKey = formatDateKey(day);
    const pageInfo = getCompanyDayEmployeePageInfo();
    const visibleEmployees = pageInfo.visibleEmployees;

    if (pageInfo.isSingleColumn && !visibleEmployees.length) {
      return `<div class="appointment-empty">No employees yet. Open <a class="customer-contact-link" href="./employees.html#employees-manager">Employees</a> to add your team.</div>`;
    }

    const displayedColumns = pageInfo.isSingleColumn ? Math.max(1, visibleEmployees.length) : EMPLOYEE_COLUMNS_PER_PAGE;
    elements.calendarGrid.style.setProperty("--slot-count", String(SCHEDULE_SLOTS.length));
    elements.calendarGrid.style.setProperty("--slot-height", `${SLOT_HEIGHT}px`);
    elements.calendarGrid.style.setProperty("--day-count", String(displayedColumns));

    return `
      <div class="schedule-board company-schedule-board">
        ${renderCompanyDayToolbar(pageInfo)}
        <div class="schedule-header company-schedule-header">
          <div class="schedule-corner">Time</div>
          ${visibleEmployees.map((employee) => renderCompanyEmployeeHeader(employee, dateKey)).join("")}
          ${Array.from({ length: pageInfo.isSingleColumn ? 0 : pageInfo.placeholders }).map(renderCompanyEmployeePlaceholderHeader).join("")}
        </div>
        <div class="schedule-body company-schedule-body">
          <div class="time-rail">
            ${SCHEDULE_SLOTS.map(renderTimeLabel).join("")}
          </div>
          ${visibleEmployees.map((employee) => renderCompanyEmployeeDayColumn(employee, day)).join("")}
          ${Array.from({ length: pageInfo.isSingleColumn ? 0 : pageInfo.placeholders }).map(() => renderCompanyEmployeePlaceholderDayColumn(day)).join("")}
        </div>
      </div>
    `;
  }

  function renderCompanyWeekView() {
    const days = Array.from({ length: 7 }, (_, index) => addDays(visibleWeekStart, index));
    const visibleEmployees = employees.filter((employee) => employee.isActive).slice(0, EMPLOYEE_LIMIT);
    if (!visibleEmployees.length) {
      return `<div class="appointment-empty">No employees yet. Open <a class="customer-contact-link" href="./employees.html#employees-manager">Employees</a> to add your team.</div>`;
    }

    const dayHeaders = days.map((day) => {
      const dateKey = formatDateKey(day);
      return `
        <div class="company-week-day-head" data-date-key="${escapeHtml(dateKey)}">
          <span class="company-week-day-name">${escapeHtml(formatWeekday(day))}</span>
          <span class="company-week-day-meta">${escapeHtml(formatMonthDay(day))}</span>
        </div>
      `;
    }).join("");

    const rows = visibleEmployees.map((employee) => {
      const weekMinutes = getEmployeeBillableMinutesForWeek(employee.id, visibleWeekStart);
      const weekHoursLabel = weekMinutes > 0 ? formatDurationShort(weekMinutes) : "0m";
      const cells = days.map((day) => {
        const dateKey = formatDateKey(day);
        const dayAppointments = appointments
          .filter((appointment) => appointment.dateKey === dateKey)
          .filter((appointment) => resolveEmployeeId(appointment.employeeId) === employee.id)
          .sort((a, b) => a.startMinutes - b.startMinutes);

        const itemsMarkup = dayAppointments.slice(0, 6).map((appointment) => {
          const meta = getAppointmentEntryMeta(appointment);
          const labelName = appointment.entryType === "customer"
            ? (formatNameSurnameFirst(meta.name) || meta.name)
            : meta.name;
          const timeLabel = `${formatMinutes(appointment.startMinutes)}-${formatMinutes(appointment.endMinutes)}`;
          return `
            <div class="company-week-item" data-appointment-id="${escapeHtml(appointment.id)}" title="${escapeHtml(timeLabel)}">
              <span class="company-week-item-dot" style="background:${escapeHtml(meta.color)}"></span>
              <span class="company-week-item-time">${escapeHtml(formatMinutes(appointment.startMinutes))}</span>
              <span class="company-week-item-name">${escapeHtml(labelName)}</span>
            </div>
          `;
        }).join("");

        const moreCount = Math.max(0, dayAppointments.length - 6);
        const moreMarkup = moreCount ? `<div class="company-week-more">+${moreCount} more</div>` : "";

        const ariaLabel = `Schedule ${employee.name} on ${formatWeekday(day)}, ${formatMonthDay(day)}`;

        return `
          <button class="company-week-cell" type="button" data-company-cell-action="open" data-date-key="${escapeHtml(dateKey)}" data-employee-id="${escapeHtml(employee.id)}" aria-label="${escapeHtml(ariaLabel)}">
            ${itemsMarkup || `<div class="company-week-empty">+</div>`}
            ${moreMarkup}
          </button>
        `;
      }).join("");

      return `
        <div class="company-week-row" role="row">
          <div class="company-week-employee" role="rowheader">
            <span class="schedule-employee-dot" style="background:${escapeHtml(employee.color || "#49dcb1")}"></span>
            <span class="company-week-employee-name">${escapeHtml(employee.name)}</span>
            <span class="company-week-employee-hours">${escapeHtml(weekHoursLabel)}</span>
          </div>
          ${cells}
        </div>
      `;
    }).join("");

    return `
      <section class="company-week-board" aria-label="Team week schedule">
        <div class="company-week-header" role="row">
          <div class="company-week-corner" role="columnheader">Employee</div>
          ${dayHeaders}
        </div>
        <div class="company-week-body" role="rowgroup">
          ${rows}
        </div>
      </section>
    `;
  }
  */

  function renderNowIndicator(day) {
    if (!isToday(day)) return "";
    const nowMinutes = getMinutesSinceMidnight(new Date());
    const top = minutesToScheduleTop(nowMinutes);
    const shouldShow = Number.isFinite(top);
    return `
      <div class="now-indicator" data-now-indicator="true" ${shouldShow ? "" : "hidden"} style="top:${shouldShow ? top : 0}px" aria-hidden="true"></div>
    `;
  }

  function formatClockTime(date) {
    try {
      return date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    } catch {
      const hours24 = date.getHours();
      const minutes = String(date.getMinutes()).padStart(2, "0");
      const suffix = hours24 >= 12 ? "PM" : "AM";
      const hours12 = hours24 % 12 || 12;
      return `${hours12}:${minutes} ${suffix}`;
    }
  }

  function updateMobileCurrentTime() {
    if (!elements.mobileCurrentTime) return;

    if (!isMobileLayout() || mobileViewMode !== MOBILE_VIEW_MODES.day) {
      elements.mobileCurrentTime.hidden = true;
      return;
    }

    const selectedDay = getSelectedMobileDay();
    if (!isToday(selectedDay)) {
      elements.mobileCurrentTime.hidden = true;
      return;
    }

    elements.mobileCurrentTime.hidden = false;
    elements.mobileCurrentTime.textContent = formatClockTime(new Date());
  }

  function updateNowIndicator() {
    updateMobileCurrentTime();
    if (!elements.calendarGrid) return;
    const indicators = Array.from(elements.calendarGrid.querySelectorAll("[data-now-indicator='true']"));
    if (!indicators.length) return;

    const top = minutesToScheduleTop(getMinutesSinceMidnight(new Date()));
    const shouldShow = Number.isFinite(top);
    indicators.forEach((node) => {
      node.hidden = !shouldShow;
      if (shouldShow) node.style.top = `${top}px`;
    });
  }

  function startNowIndicatorClock() {
    if (nowIndicatorTimeoutId) {
      window.clearTimeout(nowIndicatorTimeoutId);
      nowIndicatorTimeoutId = null;
    }

    updateNowIndicator();

    const tick = () => {
      updateNowIndicator();
      nowIndicatorTimeoutId = window.setTimeout(tick, 60000 - (Date.now() % 60000));
    };

    nowIndicatorTimeoutId = window.setTimeout(tick, 60000 - (Date.now() % 60000));
  }

  function getMinutesSinceMidnight(date) {
    return (date.getHours() * 60) + date.getMinutes() + (date.getSeconds() / 60);
  }

  function minutesToScheduleTop(minutes) {
    if (!Number.isFinite(minutes)) return NaN;
    if (minutes < SCHEDULE_START_MINUTES) return NaN;
    if (minutes > SCHEDULE_END_MINUTES) return NaN;
    return ((minutes - SCHEDULE_START_MINUTES) / SLOT_MINUTES) * SLOT_HEIGHT;
  }

  function formatMoneyCompact(amountCents) {
    const cents = Number(amountCents);
    if (!Number.isFinite(cents) || cents <= 0) return "";
    if (BRANDING?.formatMoneyCents) {
      const isWhole = cents % 100 === 0;
      return BRANDING.formatMoneyCents(cents, {
        settings: BRAND_SETTINGS,
        minimumFractionDigits: isWhole ? 0 : 2,
        maximumFractionDigits: 2
      });
    }
    const dollars = cents / 100;
    if (Number.isInteger(dollars)) return `$${dollars.toFixed(0)}`;
    return `$${dollars.toFixed(2)}`;
  }

  function renderAppointmentMoneyBadge(appointment) {
    const amountCents = Number(appointment?.amountCents ?? 0);
    if (!Number.isFinite(amountCents) || amountCents <= 0) return "";
    const label = formatMoneyCompact(amountCents);
    if (!label) return "";
    const isPaid = Boolean(appointment?.isPaid);
    const classes = ["money-badge", isPaid ? "is-paid" : ""].filter(Boolean).join(" ");
    return `<span class="${escapeHtml(classes)}">${isPaid ? "✓ " : ""}${escapeHtml(label)}</span>`;
  }

  const ONLINE_BOOKING_APPOINTMENT_PREFIX = "booking-appointment-";

  function isOnlineBookingAppointment(appointment) {
    const id = String(appointment?.id || "");
    return Boolean(id) && id.startsWith(ONLINE_BOOKING_APPOINTMENT_PREFIX);
  }

  function renderOnlineBookingBadge(appointment, options = {}) {
    if (!isOnlineBookingAppointment(appointment)) return "";
    const compact = Boolean(options?.compact);
    if (!compact) {
      return `<span class="booking-badge" title="Online booking">Online</span>`;
    }
    return `
      <span class="booking-badge is-icon" title="Online booking" aria-label="Online booking" role="img">
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2.2"></circle>
          <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"></path>
          <path d="M2 12h20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"></path>
        </svg>
      </span>
    `.trim();
  }

  function getAppointmentStatusLabel(status) {
    const normalized = normalizeAppointmentStatus(status);
    if (normalized === "no_show") return "No-show";
    return normalized.charAt(0).toUpperCase() + normalized.slice(1);
  }

  function buildLocationSummary(locationName, locationAddress) {
    const name = String(locationName || "").trim();
    const address = String(locationAddress || "").trim();
    if (name && address) return `${name} (${address})`;
    return name || address;
  }

  function buildAppointmentDetailText(appointment, note) {
    const status = normalizeAppointmentStatus(appointment?.status);
    const locationMode = normalizeLocationMode(appointment?.locationMode);
    const travelMinutes = locationMode === "onsite"
      ? normalizeNonNegativeMinutes(appointment?.travelMinutes)
      : 0;
    const bufferMinutes = normalizeNonNegativeMinutes(appointment?.bufferMinutes);
    const locationSummary = buildLocationSummary(appointment?.court, appointment?.locationAddress);
    const serviceTypeName = getSportById(String(appointment?.sportId || "").trim())?.name || "";

    const parts = [];
    if (status !== "scheduled") parts.push(getAppointmentStatusLabel(status));
    if (locationMode === "remote") parts.push("Remote");
    if (serviceTypeName) parts.push(serviceTypeName);
    if (locationSummary) parts.push(`Location: ${locationSummary}`);

    const extras = [];
    if (travelMinutes > 0) extras.push(`Travel ${travelMinutes}m`);
    if (bufferMinutes > 0) extras.push(`Buffer ${bufferMinutes}m`);
    if (extras.length) parts.push(extras.join(", "));

    if (note) parts.push(note);
    return parts.filter(Boolean).join(" \u00B7 ");
  }

  function isAppointmentBillableByStatus(appointment) {
    const status = normalizeAppointmentStatus(appointment?.status);
    return status !== "canceled" && status !== "refunded";
  }

  function renderTimedAppointment(appointment) {
    const entryMeta = getAppointmentEntryMeta(appointment);
    const name = appointment.entryType === "customer"
      ? (formatNameSurnameFirst(entryMeta.name) || entryMeta.name)
      : entryMeta.name;
    const note = appointment.note || entryMeta.note;
    const detail = buildAppointmentDetailText(appointment, note);
    const customerColor = entryMeta.color;
    const onlineBadge = renderOnlineBookingBadge(appointment, { compact: true });
    const moneyBadge = mobileViewMode === MOBILE_VIEW_MODES.week ? "" : renderAppointmentMoneyBadge(appointment);
    const badges = (onlineBadge || moneyBadge)
      ? `<span class="appointment-badges">${onlineBadge}${moneyBadge}</span>`
      : "";
    const baseTop = ((appointment.startMinutes - SCHEDULE_START_MINUTES) / SLOT_MINUTES) * SLOT_HEIGHT;
    const baseHeight = ((appointment.endMinutes - appointment.startMinutes) / SLOT_MINUTES) * SLOT_HEIGHT;
    const verticalInset = 2;
    const top = baseTop + verticalInset;
    const height = Math.max(baseHeight - (verticalInset * 2), SLOT_HEIGHT - 6);
    const status = normalizeAppointmentStatus(appointment?.status);
    const extraClasses = [
      status === "canceled" ? "is-canceled" : "",
      status === "refunded" ? "is-refunded" : "",
      status === "no_show" ? "is-no-show" : "",
      status === "completed" ? "is-completed" : "",
      status === "confirmed" ? "is-confirmed" : ""
    ].filter(Boolean).join(" ");
    return `
      <article
        class="timeline-appointment ${escapeHtml(extraClasses)}"
        data-appointment-id="${escapeHtml(appointment.id)}"
        style="top:${top}px;height:${height}px;border-color:${escapeHtml(customerColor)};background:${escapeHtml(hexToRgba(customerColor, 0.16))};"
      >
        <div class="appointment-title-row">
          ${entryMeta.iconMarkup ? `
            <span class="appointment-sport-icon" style="color:${escapeHtml(entryMeta.iconColor)};border-color:${escapeHtml(hexToRgba(entryMeta.iconColor, 0.22))};background:${escapeHtml(hexToRgba(entryMeta.iconColor, 0.12))};">
              ${entryMeta.iconMarkup}
            </span>
          ` : ""}
          <strong class="appointment-title">${escapeHtml(name)}</strong>
          ${badges}
        </div>
        ${detail ? `<p class="appointment-note">${escapeHtml(detail)}</p>` : ""}
      </article>
    `;
  }

  function setCustomerPhotoDraft(nextUrl) {
    customerPhotoDraftUrl = normalizeCustomerPhotoUrl(nextUrl);
    updateCustomerPhotoPreview();
  }

  function updateCustomerPhotoPreview() {
    const url = normalizeCustomerPhotoUrl(customerPhotoDraftUrl);
    if (elements.customerPhotoPreview) {
      if (url) {
        elements.customerPhotoPreview.src = url;
        elements.customerPhotoPreview.hidden = false;
      } else {
        elements.customerPhotoPreview.hidden = true;
        elements.customerPhotoPreview.removeAttribute("src");
      }
    }
    if (elements.customerClearPhotoBtn) {
      elements.customerClearPhotoBtn.hidden = !url;
    }
  }

  function handleCustomerClearPhotoClick() {
    setCustomerPhotoDraft("");
    if (elements.customerPhotoInput) {
      elements.customerPhotoInput.value = "";
    }
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Could not read file"));
      reader.readAsDataURL(file);
    });
  }

  function resizeImageDataUrlToSquare(dataUrl, size, quality = 0.78) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        try {
          const minSide = Math.max(1, Math.min(img.width, img.height));
          const sx = Math.max(0, Math.floor((img.width - minSide) / 2));
          const sy = Math.max(0, Math.floor((img.height - minSide) / 2));

          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            reject(new Error("No canvas context"));
            return;
          }

          ctx.clearRect(0, 0, size, size);
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

          // JPEG keeps photos small; good for localStorage + cloud payloads.
          resolve(canvas.toDataURL("image/jpeg", quality));
        } catch (error) {
          reject(error);
        }
      };
      img.onerror = () => reject(new Error("Image decode failed"));
      img.src = dataUrl;
    });
  }

  async function handleCustomerPhotoInputChange() {
    const file = elements.customerPhotoInput?.files?.[0];
    if (!file) return;

    if (file.size > 6 * 1024 * 1024) {
      window.alert("That photo is very large. Please choose a smaller image (under 6 MB).");
      if (elements.customerPhotoInput) elements.customerPhotoInput.value = "";
      return;
    }

    try {
      const rawDataUrl = await readFileAsDataUrl(file);
      if (!rawDataUrl.startsWith("data:image/")) {
        window.alert("That file doesn't look like an image.");
        return;
      }

      const thumb = await resizeImageDataUrlToSquare(rawDataUrl, 256);
      if (thumb && thumb.startsWith("data:image/")) {
        setCustomerPhotoDraft(thumb);
        return;
      }
    } catch {}

    try {
      const rawDataUrl = await readFileAsDataUrl(file);
      setCustomerPhotoDraft(rawDataUrl);
    } catch {
      window.alert("Could not load that photo.");
    }
  }

  function handleCustomerSubmit(event) {
    event.preventDefault();
    const editId = valueOf(elements.customerEditId);
    const firstName = valueOf(elements.customerFirstName);
    const surname = valueOf(elements.customerSurname);
    const sportId = valueOf(elements.customerSportId);
    const cell = valueOf(elements.customerCell);
    const email = valueOf(elements.customerEmail);
    const note = valueOf(elements.customerNote);
    const photoUrl = normalizeCustomerPhotoUrl(customerPhotoDraftUrl);
    if (!surname) {
      elements.customerSurname?.focus?.();
      return;
    }
    const name = firstName ? `${surname}, ${firstName}` : surname;

    if (editId) {
      customers = customers.map((customer) => customer.id === editId
        ? { ...customer, name, sportId, cell, email, note, photoUrl }
        : customer
      );
    } else {
      customers.unshift({
        id: createId("customer"),
        name,
        sportId,
        cell,
        email,
        note,
        photoUrl
      });
    }

    selectedCustomerId = editId || customers[0]?.id || "";
    writeSelectedCustomerId(selectedCustomerId);
    writeCustomers();
    resetCustomerForm();
    renderCustomers();
    renderLeftPanel();
    renderMobileDayBar();
    renderCalendar();
  }

  function handleCustomerEditTrigger(event) {
    if (event.target?.closest?.("a[href]")) return;
    event.preventDefault();
    event.stopPropagation();
    const customerId = event.currentTarget?.getAttribute?.("data-customer-id");
    if (!customerId) return;
    openCustomerEditor(customerId);
  }

  function openCustomerEditor(customerId) {
    const customer = customers.find((entry) => entry.id === customerId);
    if (!customer) return;

    selectedCustomerId = customer.id;
    writeSelectedCustomerId(selectedCustomerId);
    elements.customerForm?.classList.add("is-editing");
    elements.customerEditId.value = customer.id;
    const parsedName = splitNameForSurnameSort(customer.name);
    const sentinel = "\uffff";
    const customerSurname = parsedName?.surname && parsedName.surname !== sentinel ? parsedName.surname : "";
    const customerFirstName = parsedName?.given && parsedName.given !== sentinel ? parsedName.given : "";
    if (elements.customerFirstName) elements.customerFirstName.value = customerFirstName;
    if (elements.customerSurname) elements.customerSurname.value = customerSurname;
    if (elements.customerSportId) elements.customerSportId.value = customer.sportId || "";
    if (elements.customerCell) elements.customerCell.value = customer.cell || "";
    if (elements.customerEmail) elements.customerEmail.value = customer.email || "";
    if (elements.customerNote) elements.customerNote.value = customer.note || "";
    setCustomerPhotoDraft(customer.photoUrl || "");
    if (elements.customerPicker) elements.customerPicker.value = customer.id;
    if (elements.customerSubmitBtn) elements.customerSubmitBtn.textContent = "Save";
    if (elements.customerCancelBtn) elements.customerCancelBtn.hidden = false;
    if (elements.customerDeleteBtn) elements.customerDeleteBtn.hidden = false;
    elements.customerForm?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
    elements.customerFirstName?.focus?.();
    elements.customerFirstName?.select?.();
  }

  function resetCustomerForm() {
    elements.customerForm.reset();
    elements.customerForm?.classList.remove("is-editing");
    elements.customerEditId.value = "";
    if (elements.customerSportId) elements.customerSportId.value = "";
    if (elements.customerCell) elements.customerCell.value = "";
    if (elements.customerEmail) elements.customerEmail.value = "";
    if (elements.customerNote) elements.customerNote.value = "";
    setCustomerPhotoDraft("");
    if (elements.customerPhotoInput) elements.customerPhotoInput.value = "";
    if (elements.customerSubmitBtn) elements.customerSubmitBtn.textContent = "Add";
    if (elements.customerCancelBtn) elements.customerCancelBtn.hidden = true;
    if (elements.customerDeleteBtn) elements.customerDeleteBtn.hidden = true;
  }

  function handleDeleteCustomer() {
    const customerId = valueOf(elements.customerEditId);
    if (!customerId) return;

    const customer = customers.find((entry) => entry.id === customerId);
    if (!customer) return;

    const shouldDelete = window.confirm(`Delete ${customer.name} and remove their appointments from the calendar?`);
    if (!shouldDelete) return;

    customers = customers.filter((entry) => entry.id !== customerId);
    appointments = appointments.filter((entry) => !(entry.entryType === "customer" && entry.entryId === customerId));
    selectedCustomerId = "";
    writeSelectedCustomerId(selectedCustomerId);

    writeCustomers();
    writeAppointments();
    resetCustomerForm();
    renderCustomers();
    renderLeftPanel();
    renderMobileDayBar();
    renderCalendar();
  }

  function handleSportSubmit(event) {
    event.preventDefault();
    const editId = valueOf(elements.sportEditId);
    const name = valueOf(elements.sportName);
    const iconKey = valueOf(elements.sportIconKey) || SPORT_ICON_CHOICES[0].value;
    const color = elements.sportColor?.value || "#49dcb1";
    if (!name) return;

    if (editId) {
      sports = sports.map((sport) => sport.id === editId
        ? { ...sport, name, iconKey, color }
        : sport
      );
    } else {
      sports.unshift(normalizeSport({
        id: createId("sport"),
        name,
        iconKey,
        color
      }));
    }

    writeSports();
    resetSportForm();
    renderSports();
    renderCustomers();
    renderCalendar();
  }

  function handleSportEditTrigger(event) {
    const sportId = event.currentTarget?.getAttribute?.("data-sport-id");
    if (!sportId) return;
    openSportEditor(sportId);
  }

  function openSportEditor(sportId) {
    const sport = sports.find((entry) => entry.id === sportId);
    if (!sport) return;

    elements.sportForm?.classList.add("is-editing");
    elements.sportEditId.value = sport.id;
    elements.sportName.value = sport.name;
    if (elements.sportIconKey) elements.sportIconKey.value = sport.iconKey;
    if (elements.sportColor) elements.sportColor.value = sport.color;
    if (elements.sportSubmitBtn) elements.sportSubmitBtn.textContent = "Save Service Type";
    if (elements.sportCancelBtn) elements.sportCancelBtn.hidden = false;
    if (elements.sportDeleteBtn) elements.sportDeleteBtn.hidden = false;
    elements.sportForm?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
    elements.sportName?.focus();
    elements.sportName?.select();
  }

  function resetSportForm() {
    elements.sportForm?.reset();
    elements.sportForm?.classList.remove("is-editing");
    if (elements.sportEditId) elements.sportEditId.value = "";
    if (elements.sportIconKey) elements.sportIconKey.value = SPORT_ICON_CHOICES[0].value;
    if (elements.sportColor) elements.sportColor.value = "#49dcb1";
    if (elements.sportSubmitBtn) elements.sportSubmitBtn.textContent = "Add Service Type";
    if (elements.sportCancelBtn) elements.sportCancelBtn.hidden = true;
    if (elements.sportDeleteBtn) elements.sportDeleteBtn.hidden = true;
  }

  function handleDeleteSport() {
    const sportId = valueOf(elements.sportEditId);
    if (!sportId) return;

    const sport = sports.find((entry) => entry.id === sportId);
    if (!sport) return;

    const shouldDelete = window.confirm(`Delete ${sport.name} from the service types table? Customers using it will keep their names but lose the icon.`);
    if (!shouldDelete) return;

    sports = sports.filter((entry) => entry.id !== sportId);
    customers = customers.map((customer) => customer.sportId === sportId
      ? { ...customer, sportId: "" }
      : customer
    );

    writeSports();
    writeCustomers();
    resetSportForm();
    renderSports();
    renderCustomers();
    renderCalendar();
  }

  function handleTaskSubmit(event) {
    event.preventDefault();
    const editId = valueOf(elements.taskEditId);
    const name = valueOf(elements.taskName);
    if (!name) return;

    if (editId) {
      tasks = tasks.map((task) => task.id === editId
        ? { ...task, name }
        : task
      );
      selectedTaskId = editId;
    } else {
      const nextTask = normalizeTask({
        id: createId("task"),
        name
      });
      tasks.unshift(nextTask);
      selectedTaskId = nextTask.id;
    }

    writeTasks();
    resetTaskForm();
    renderTasks();
    renderLeftPanel();
    renderCalendar();
  }

  function handleTaskEditTrigger(event) {
    event.preventDefault();
    event.stopPropagation();
    const taskId = event.currentTarget?.getAttribute?.("data-task-id");
    if (!taskId) return;
    openTaskEditor(taskId);
  }

  function openTaskEditor(taskId) {
    const task = tasks.find((entry) => entry.id === taskId);
    if (!task) return;

    selectedTaskId = task.id;
    elements.taskForm?.classList.add("is-editing");
    elements.taskEditId.value = task.id;
    elements.taskName.value = task.name;
    if (elements.taskPicker) elements.taskPicker.value = task.id;
    if (elements.taskSubmitBtn) elements.taskSubmitBtn.textContent = "Save Task";
    if (elements.taskCancelBtn) elements.taskCancelBtn.hidden = false;
    if (elements.taskDeleteBtn) elements.taskDeleteBtn.hidden = false;
    elements.taskForm?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
    elements.taskName.focus();
    elements.taskName.select();
  }

  function resetTaskForm() {
    elements.taskForm?.reset();
    elements.taskForm?.classList.remove("is-editing");
    if (elements.taskEditId) elements.taskEditId.value = "";
    if (elements.taskSubmitBtn) elements.taskSubmitBtn.textContent = "Add Task";
    if (elements.taskCancelBtn) elements.taskCancelBtn.hidden = true;
    if (elements.taskDeleteBtn) elements.taskDeleteBtn.hidden = true;
    if (elements.taskPicker) elements.taskPicker.value = selectedTaskId;
    renderMobileDayBar();
  }

  function handleDeleteTask() {
    const taskId = valueOf(elements.taskEditId);
    if (!taskId) return;

    const task = tasks.find((entry) => entry.id === taskId);
    if (!task) return;

    const shouldDelete = window.confirm(`Delete ${task.name} from saved tasks?`);
    if (!shouldDelete) return;

    tasks = tasks.filter((entry) => entry.id !== taskId);
    appointments = appointments.filter((entry) => !(entry.entryType === "task" && entry.entryId === taskId));
    selectedTaskId = "";

    writeTasks();
    writeAppointments();
    resetTaskForm();
    renderTasks();
    renderLeftPanel();
    renderCalendar();
  }

  function handleWeatherSubmit(event) {
    event.preventDefault();
    const city = valueOf(elements.weatherCity);
    weatherState.city = city;
    writeWeatherCity(city);
    refreshWeather();
    renderWeatherStatus();
  }

  function handleEntryDragStart(event) {
    const source = event.currentTarget;
    const entryId = source?.getAttribute("data-entry-id");
    const entryType = source?.getAttribute("data-entry-type");
    const entryName = source?.getAttribute("data-entry-name") || "";
    const entryNote = source?.getAttribute("data-entry-note") || "";
    if (!entryType || !event.dataTransfer) return;

    activeDragSelection = { type: entryType, id: entryId || "", name: entryName, note: entryNote };
    event.dataTransfer.effectAllowed = "copy";
    event.dataTransfer.setData("text/plain", JSON.stringify(activeDragSelection));
    source.classList.add("is-dragging");
  }

  function handleEntryDragEnd(event) {
    event.currentTarget?.classList.remove("is-dragging");
    activeDragSelection = null;
    clearDropTargets();
  }

  function handleTimeSlotDragOver(event) {
    event.preventDefault();
    const slot = event.currentTarget;
    slot.classList.add("is-drop-target");
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = "copy";
    }
  }

  function handleTimeSlotDragLeave(event) {
    event.currentTarget?.classList.remove("is-drop-target");
  }

  function handleTimeSlotDrop(event) {
    event.preventDefault();
    const slot = event.currentTarget;
    const dateKey = slot?.getAttribute("data-date-key");
    const startMinutes = Number.parseInt(slot?.getAttribute("data-start-minutes") || "", 10);
    clearDropTargets();

    const entrySelection = activeDragSelection
      || parseDraggedSelection(event.dataTransfer?.getData("text/plain"))
      || getActiveScheduleSelection();
    if ((!entrySelection?.id && !entrySelection?.name) || !dateKey || !Number.isFinite(startMinutes)) return;

    openDrawer({
      mode: "create",
      entryType: entrySelection.type,
      entryId: entrySelection.id,
      entryName: entrySelection.name,
      entryNote: entrySelection.note,
      dateKey,
      startMinutes
    });

    activeDragSelection = null;
  }

  function handleCalendarClick(event) {
    if (Date.now() - lastSwipeAt < 450) return;

    const weekNav = event.target instanceof Element
      ? event.target.closest("[data-week-nav]")
      : null;

    if (weekNav) {
      const direction = weekNav.getAttribute("data-week-nav");
      if (direction === "prev") shiftWeek(-7);
      if (direction === "next") shiftWeek(7);
      return;
    }

    const monthNav = event.target instanceof Element
      ? event.target.closest("[data-month-nav]")
      : null;

    if (monthNav) {
      const direction = monthNav.getAttribute("data-month-nav");
      if (direction === "prev") shiftMonth(-1);
      if (direction === "next") shiftMonth(1);
      return;
    }

    const monthCell = event.target instanceof Element
      ? event.target.closest("[data-month-action='select']")
      : null;

    if (monthCell) {
      const dateKey = monthCell.getAttribute("data-date-key") || "";
      const day = parseDateKey(dateKey);
      if (!day) return;

      monthSelectedDateKey = dateKey;
      visibleMonthStart = getStartOfMonth(day);
      visibleWeekStart = getStartOfWeek(day);
      mobileDayOffset = clampMobileDayOffset(
        Math.round((getStartOfDay(day).getTime() - visibleWeekStart.getTime()) / 86400000)
      );

      setMobileViewMode(MOBILE_VIEW_MODES.day);
      refreshWeather();
      return;
    }

    const card = event.target instanceof Element
      ? event.target.closest("[data-appointment-id]")
      : null;

    if (card) {
      const appointmentId = card.getAttribute("data-appointment-id");
      const appointment = appointments.find((entry) => entry.id === appointmentId);
      if (!appointment) return;

      openDrawer({
        mode: "edit",
        appointment
      });
      return;
    }

    const slot = event.target instanceof Element
      ? event.target.closest("[data-slot-action='open']")
      : null;

    const activeSelection = getActiveScheduleSelection();
    if (slot) {
      const dateKey = slot.getAttribute("data-date-key");
      const startMinutes = Number.parseInt(slot.getAttribute("data-start-minutes") || "", 10);
      if (!dateKey || !Number.isFinite(startMinutes)) return;

      if (activeSelection?.id || activeSelection?.name) {
        openDrawer({
          mode: "create",
          entryType: activeSelection.type,
          entryId: activeSelection.id,
          entryName: activeSelection.name,
          entryNote: activeSelection.note,
          dateKey,
          startMinutes
        });
        return;
      }

      openDrawer({
        mode: "create",
        entryType: "task",
        entryId: "",
        entryName: "",
        entryNote: "",
        dateKey,
        startMinutes
      });
      window.setTimeout(() => {
        if (!elements.appointmentDrawer?.classList.contains("is-open")) return;
        focusEventTitleInput();
      }, 280);
      return;
    }
  }

  function setupDrawerSubjectControls({ entryType, entryId, entryName }) {
    if (!elements.drawerSubjectControls || !elements.drawerSubjectPicker || !elements.drawerNewCustomerField || !elements.drawerNewCustomerName) return;

    const isCustomer = entryType === "customer";
    elements.drawerSubjectControls.hidden = !isCustomer;
    if (!isCustomer) {
      elements.drawerNewCustomerField.hidden = true;
      elements.drawerNewCustomerName.value = "";
      return;
    }

    if (elements.drawerSubjectPickerLabel) {
      elements.drawerSubjectPickerLabel.textContent = "Customer";
    }

    const hasSelectedCustomer = !!entryId && customers.some((customer) => customer.id === entryId);
    const selectedValue = hasSelectedCustomer ? entryId : DRAWER_NEW_CUSTOMER_VALUE;
    const sortedCustomers = customers.slice().sort(compareCustomersBySurname);
    elements.drawerSubjectPicker.innerHTML = [
      `<option value="${DRAWER_NEW_CUSTOMER_VALUE}">+ New customer…</option>`,
      ...sortedCustomers.map((customer) => `<option value="${escapeHtml(customer.id)}">${escapeHtml(formatNameSurnameFirst(customer.name) || customer.name)}${customer.isSample ? " (Sample)" : ""}</option>`)
    ].join("");

    elements.drawerSubjectPicker.value = selectedValue;
    if (selectedValue === DRAWER_NEW_CUSTOMER_VALUE) {
      elements.drawerNewCustomerField.hidden = false;
      elements.drawerNewCustomerName.value = entryName || "";
    } else {
      elements.drawerNewCustomerField.hidden = true;
      elements.drawerNewCustomerName.value = "";
    }

    syncDrawerSubjectToFields();
  }

  function handleDrawerSubjectPickerChange() {
    syncDrawerSubjectToFields();
    updateAppointmentContactActions();
  }

  function handleDrawerNewCustomerNameInput() {
    syncDrawerSubjectToFields();
    updateAppointmentContactActions();
  }

  function handleEventTitleInput() {
    const entryType = valueOf(elements.appointmentEntryType) || "customer";
    if (entryType !== "task") return;
    if (!elements.eventTitleInput) return;

    const title = valueOf(elements.eventTitleInput);
    elements.appointmentEntryName.value = title;
    elements.appointmentCustomerName.textContent = title || "New event";
  }

  function resetDrawerDrafts() {
    drawerDraftByType = {
      customer: {
        subjectPickerValue: "",
        newCustomerName: "",
        entryId: "",
        entryName: "",
        entryNote: ""
      },
      task: {
        entryId: "",
        entryName: "",
        entryNote: ""
      }
    };
  }

  function stashDrawerDraft(entryType) {
    const normalizedType = entryType === "task" ? "task" : "customer";

    if (normalizedType === "customer") {
      drawerDraftByType.customer.subjectPickerValue = elements.drawerSubjectPicker?.value || DRAWER_NEW_CUSTOMER_VALUE;
      drawerDraftByType.customer.newCustomerName = valueOf(elements.drawerNewCustomerName);
      drawerDraftByType.customer.entryId = valueOf(elements.appointmentCustomerId);
      drawerDraftByType.customer.entryName = valueOf(elements.appointmentEntryName);
      drawerDraftByType.customer.entryNote = valueOf(elements.appointmentEntryNote);
      return;
    }

    drawerDraftByType.task.entryId = valueOf(elements.appointmentCustomerId);
    drawerDraftByType.task.entryName = valueOf(elements.appointmentEntryName);
    drawerDraftByType.task.entryNote = valueOf(elements.appointmentEntryNote);
  }

  function syncDrawerTypeToggle(entryType) {
    if (!elements.drawerTypeToggle || !elements.drawerTypeSessionBtn || !elements.drawerTypeEventBtn) return;

    const normalizedType = entryType === "task" ? "task" : "customer";
    const isCustomer = normalizedType === "customer";

    elements.drawerTypeSessionBtn.classList.toggle("is-active", isCustomer);
    elements.drawerTypeEventBtn.classList.toggle("is-active", !isCustomer);
    elements.drawerTypeSessionBtn.setAttribute("aria-pressed", String(isCustomer));
    elements.drawerTypeEventBtn.setAttribute("aria-pressed", String(!isCustomer));
  }

  function setDrawerEntryType(nextType) {
    if (!elements.appointmentDrawer?.classList.contains("is-open")) return;

    const appointmentId = valueOf(elements.appointmentId);
    if (appointmentId) return;

    const normalizedNext = nextType === "task" ? "task" : "customer";
    const currentType = valueOf(elements.appointmentEntryType) || "customer";
    const normalizedCurrent = currentType === "task" ? "task" : "customer";
    if (normalizedNext === normalizedCurrent) return;

    stashDrawerDraft(normalizedCurrent);

    elements.appointmentEntryType.value = normalizedNext;
    if (elements.appointmentSubjectLabel) {
      elements.appointmentSubjectLabel.textContent = normalizedNext === "task" ? "Event" : "Customer";
    }
    if (elements.drawerTitle) {
      elements.drawerTitle.textContent = normalizedNext === "task" ? "Schedule Event" : "Schedule Session";
    }

    if (normalizedNext === "customer") {
      const customerDraft = drawerDraftByType.customer;
      elements.appointmentCustomerId.value = customerDraft.entryId || "";
      elements.appointmentEntryName.value = customerDraft.entryName || "";
      elements.appointmentEntryNote.value = customerDraft.entryNote || "";

      setupDrawerSubjectControls({
        entryType: "customer",
        entryId: customerDraft.entryId || "",
        entryName: customerDraft.entryName || ""
      });

      if (elements.drawerSubjectPicker && customerDraft.subjectPickerValue) {
        const hasOption = Array.from(elements.drawerSubjectPicker.options).some((option) => option.value === customerDraft.subjectPickerValue);
        if (hasOption) {
          elements.drawerSubjectPicker.value = customerDraft.subjectPickerValue;
        }
      }
      if (elements.drawerNewCustomerName) {
        elements.drawerNewCustomerName.value = customerDraft.newCustomerName || "";
      }
      syncDrawerSubjectToFields();

      if (elements.appointmentSportField) {
        elements.appointmentSportField.hidden = false;
      }

      if (elements.eventTitleField) elements.eventTitleField.hidden = true;
      if (elements.eventTitleInput) elements.eventTitleInput.value = "";

      updateAppointmentContactActions();
      syncDrawerTypeToggle("customer");

      window.setTimeout(() => {
        elements.drawerSubjectPicker?.focus?.();
      }, 0);

      return;
    }

    const taskDraft = drawerDraftByType.task;
    elements.appointmentCustomerId.value = taskDraft.entryId || "";
    elements.appointmentEntryName.value = taskDraft.entryName || "";
    elements.appointmentEntryNote.value = taskDraft.entryNote || "";

    setupDrawerSubjectControls({ entryType: "task", entryId: "", entryName: "" });

    if (elements.appointmentSportField) {
      elements.appointmentSportField.hidden = true;
    }

    const shouldShowTitle = !taskDraft.entryId;
    if (elements.eventTitleField) elements.eventTitleField.hidden = !shouldShowTitle;
    if (elements.eventTitleInput) {
      elements.eventTitleInput.value = shouldShowTitle ? (taskDraft.entryName || "") : "";
    }

    const subject = getScheduleSubject("task", taskDraft.entryId || "", taskDraft.entryName || "", taskDraft.entryNote || "");
    const subjectName = subject?.name || "";
    elements.appointmentCustomerName.textContent = subjectName || taskDraft.entryName || "New event";

    updateAppointmentContactActions();
    syncDrawerTypeToggle("task");

    if (shouldShowTitle) {
      window.setTimeout(() => {
        focusEventTitleInput();
      }, 0);
    }
  }

  function syncDrawerSubjectToFields() {
    const entryType = valueOf(elements.appointmentEntryType) || "customer";
    if (entryType !== "customer") return;
    if (!elements.drawerSubjectPicker || !elements.drawerNewCustomerField || !elements.drawerNewCustomerName) return;

    const selectedValue = elements.drawerSubjectPicker.value;
    const isNewCustomer = selectedValue === DRAWER_NEW_CUSTOMER_VALUE;
    elements.drawerNewCustomerField.hidden = !isNewCustomer;

    if (isNewCustomer) {
      const draftName = valueOf(elements.drawerNewCustomerName).trim();
      elements.appointmentCustomerId.value = "";
      elements.appointmentEntryName.value = draftName;
      elements.appointmentEntryNote.value = "";
      elements.appointmentCustomerName.textContent = draftName || "New customer";
      return;
    }

    const customer = customers.find((entry) => entry.id === selectedValue);
    elements.appointmentCustomerId.value = customer?.id || "";
    elements.appointmentEntryName.value = customer?.name || "";
    elements.appointmentEntryNote.value = customer?.note || "";
    if (elements.appointmentSportId) {
      const current = valueOf(elements.appointmentSportId);
      if (!current) {
        elements.appointmentSportId.value = String(customer?.sportId || "").trim();
      }
    }
    const displayName = customer?.name ? (formatNameSurnameFirst(customer.name) || customer.name) : "";
    elements.appointmentCustomerName.textContent = displayName || "Select customer";
  }

  function isIOSDevice() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent || "");
  }

  let iosDrawerFocusWorkaroundReady = false;
  function setupIOSDrawerInputFocusWorkaround() {
    if (iosDrawerFocusWorkaroundReady) return;
    iosDrawerFocusWorkaroundReady = true;
    if (!isIOSDevice()) return;

    let pinnedDrawer = null;
    const clearPinnedDrawer = () => {
      if (!pinnedDrawer) return;
      try {
        pinnedDrawer.style.top = "";
        pinnedDrawer.style.left = "";
        pinnedDrawer.style.right = "";
        pinnedDrawer.style.bottom = "";
        pinnedDrawer.style.width = "";
        pinnedDrawer.style.maxHeight = "";
        pinnedDrawer.removeAttribute("data-ios-pinned");
      } catch {}
      pinnedDrawer = null;
    };

    const pinDrawerForFocus = (drawer) => {
      if (!(drawer instanceof HTMLElement)) return;
      if (!drawer.classList.contains("is-open")) return;

      try {
        const rect = drawer.getBoundingClientRect();
        const scrollY = lockedScrollY || window.scrollY || window.pageYOffset || 0;
        drawer.style.top = `${Math.max(0, rect.top + scrollY)}px`;
        drawer.style.left = `${Math.max(0, rect.left)}px`;
        drawer.style.right = "auto";
        drawer.style.bottom = "auto";
        drawer.style.width = `${Math.max(0, rect.width)}px`;
        drawer.style.maxHeight = `${Math.max(0, rect.height)}px`;
        drawer.setAttribute("data-ios-pinned", "true");
        pinnedDrawer = drawer;
      } catch {}
    };

    const isDrawerFormElement = (element) => {
      if (!(element instanceof Element)) return false;
      if (!element.matches("input, textarea, select, [contenteditable='true']")) return false;
      const drawer = element.closest(".drawer");
      if (!drawer) return false;
      if (!drawer.classList.contains("is-open")) return false;
      return true;
    };

    const syncClass = () => {
      if (!isMobileLayout()) {
        document.body.classList.remove("is-ios-input-focus");
        clearPinnedDrawer();
        return;
      }
      const active = document.activeElement;
      const shouldPin = isDrawerFormElement(active);
      document.body.classList.toggle("is-ios-input-focus", shouldPin);
      if (!shouldPin) {
        clearPinnedDrawer();
        return;
      }
      const drawer = active instanceof Element ? active.closest(".drawer") : null;
      if (drawer) pinDrawerForFocus(drawer);
    };

    document.addEventListener("focusin", (event) => {
      if (!isMobileLayout()) return;
      if (!isDrawerFormElement(event.target)) return;
      const drawer = event.target instanceof Element ? event.target.closest(".drawer") : null;
      if (drawer) pinDrawerForFocus(drawer);
      document.body.classList.add("is-ios-input-focus");
    });

    document.addEventListener("focusout", (event) => {
      if (!isMobileLayout()) return;
      if (!(event.target instanceof Element)) return;
      if (!event.target.closest(".drawer")) return;
      window.setTimeout(syncClass, 0);
    });

    window.addEventListener("pagehide", () => {
      document.body.classList.remove("is-ios-input-focus");
      clearPinnedDrawer();
    });
  }

  let iosDrawerScrollFixReady = false;
  function setupIOSDrawerScrollBoundaryFix() {
    if (iosDrawerScrollFixReady) return;
    iosDrawerScrollFixReady = true;
    if (!isIOSDevice()) return;

    const drawers = [elements.appointmentDrawer, elements.manageDrawer, elements.menuDrawer]
      .filter((drawer) => drawer instanceof HTMLElement);

    drawers.forEach((drawer) => {
      let startY = 0;
      let lastY = 0;
      const MOVE_DEADZONE_PX = 10;

      drawer.addEventListener("touchstart", (event) => {
        if (!isMobileLayout()) return;
        if (!drawer.classList.contains("is-open")) return;
        const touch = event.touches && event.touches[0];
        if (!touch) return;
        startY = touch.clientY;
        lastY = touch.clientY;

        const maxScrollTop = Math.max(0, drawer.scrollHeight - drawer.clientHeight);
        if (maxScrollTop <= 0) return;

        // iOS momentum scrolling can "lock" when a gesture begins at the boundary.
        // Nudge by 1px to keep scrolling responsive (classic -webkit-overflow-scrolling fix).
        if (drawer.scrollTop <= 0) {
          drawer.scrollTop = 1;
        } else if (drawer.scrollTop >= maxScrollTop) {
          drawer.scrollTop = maxScrollTop - 1;
        }
      }, { passive: true });

      drawer.addEventListener("touchmove", (event) => {
        if (!isMobileLayout()) return;
        if (!drawer.classList.contains("is-open")) return;
        const touch = event.touches && event.touches[0];
        if (!touch) return;

        const deltaFromStart = touch.clientY - startY;
        const deltaFromLast = touch.clientY - lastY;
        lastY = touch.clientY;

        // Guard against tiny finger movement during taps; preventing default on those
        // will intermittently cancel button clicks (feels "frozen" / unresponsive).
        if (Math.abs(deltaFromStart) < MOVE_DEADZONE_PX) return;
        if (!deltaFromLast) return;

        const maxScrollTop = Math.max(0, drawer.scrollHeight - drawer.clientHeight);
        if (maxScrollTop <= 0) return;

        const scrollTop = drawer.scrollTop;
        const atTop = scrollTop <= 1;
        const atBottom = scrollTop >= maxScrollTop - 1;

        // Prevent overscroll from "bubbling" to the page when the drawer is at its edge.
        if (((atTop && deltaFromStart > 0) || (atBottom && deltaFromStart < 0)) && event.cancelable) {
          event.preventDefault();
        }
      }, { passive: false });
    });
  }

  function focusEventTitleInput() {
    const input = elements.eventTitleInput;
    if (!input) return;
    try {
      input.focus({ preventScroll: true });
    } catch {
      try { input.focus(); } catch {}
    }
  }

  function buildConfirmationMessage({ customerName, dateKey, startMinutes, endMinutes, court, locationMode, locationAddress }) {
    const day = parseDateKey(dateKey);
    const dateLabel = day ? `${formatWeekday(day)}, ${formatMonthDay(day)}` : dateKey;
    const timeLabel = Number.isFinite(startMinutes) && Number.isFinite(endMinutes)
      ? `${formatMinutes(startMinutes)} - ${formatMinutes(endMinutes)}`
      : "";
    const locationSummary = buildLocationSummary(court, locationAddress);
    const mode = normalizeLocationMode(locationMode);

    const locationLabel = locationSummary ? `${mode === "remote" ? "Remote" : "Location"}: ${locationSummary}` : "";
    const whenLabel = [
      dateLabel,
      timeLabel ? `at ${timeLabel}` : "",
      locationLabel ? `(${locationLabel})` : ""
    ].filter(Boolean).join(" ");

    const templateMessage = BRANDING?.getConfirmationMessage?.({
      customerName,
      dateLabel,
      timeLabel,
      whenLabel,
      locationSummary,
      locationLabel
    });
    if (templateMessage) return templateMessage;

    const parts = [
      `Hi ${customerName},`,
      `Confirming your appointment on ${dateLabel}${timeLabel ? ` at ${timeLabel}` : ""}.`
    ];

    if (locationLabel) parts.push(`${locationLabel}.`);
    parts.push("Reply if you need to reschedule.");

    return parts.join(" ");
  }

  function buildPaymentReminderMessage({ customerName, dateKey, startMinutes, endMinutes, court, locationMode, locationAddress, amountCents }) {
    const day = parseDateKey(dateKey);
    const dateLabel = day ? `${formatWeekday(day)}, ${formatMonthDay(day)}` : dateKey;
    const timeLabel = Number.isFinite(startMinutes) && Number.isFinite(endMinutes)
      ? `${formatMinutes(startMinutes)} - ${formatMinutes(endMinutes)}`
      : "";
    const locationSummary = buildLocationSummary(court, locationAddress);
    const amountLabel = formatMoneyStatement(amountCents);
    const mode = normalizeLocationMode(locationMode);
    const locationLabel = locationSummary ? `${mode === "remote" ? "Remote" : "Location"}: ${locationSummary}` : "";
    const whenLabel = [
      dateLabel,
      timeLabel ? `at ${timeLabel}` : "",
      locationLabel ? `(${locationLabel})` : ""
    ].filter(Boolean).join(" ");

    const templateMessage = BRANDING?.getPaymentReminderMessage?.({
      customerName,
      dateLabel,
      timeLabel,
      whenLabel,
      locationSummary,
      locationLabel,
      amountLabel
    });
    if (templateMessage) return templateMessage;

    return `Hi ${customerName}! Just a quick reminder for the appointment on ${whenLabel}. The amount is ${amountLabel}. Thank you!`;
  }

  function buildSmsHref(phoneNumber, body) {
    const number = sanitizePhoneForSms(phoneNumber);
    if (!number) return "sms:";
    const message = String(body || "").trim();
    if (!message) return `sms:${number}`;
    const separator = isIOSDevice() ? "&" : "?";
    return `sms:${number}${separator}body=${encodeURIComponent(message)}`;
  }

  function buildMailtoHref(email, subject, body) {
    const address = String(email || "").trim();
    if (!address) return "mailto:";
    const params = [];
    if (subject) params.push(`subject=${encodeURIComponent(subject)}`);
    if (body) params.push(`body=${encodeURIComponent(body)}`);
    return `mailto:${address}${params.length ? `?${params.join("&")}` : ""}`;
  }

  function syncLocationModeControls() {
    const mode = normalizeLocationMode(valueOf(elements.appointmentLocationMode));
    const isRemote = mode === "remote";

    if (elements.appointmentTravelMinutes) {
      elements.appointmentTravelMinutes.disabled = isRemote;
      if (isRemote) {
        elements.appointmentTravelMinutes.value = "0";
      }
    }
  }

  function updateAppointmentContactActions() {
    if (!elements.appointmentContactActions || !elements.appointmentTextBtn || !elements.appointmentTextClientBtn || !elements.appointmentEmailBtn || !elements.appointmentPaymentReminderBtn) return;

    const entryType = valueOf(elements.appointmentEntryType) || "customer";
    if (entryType !== "customer") {
      elements.appointmentContactActions.hidden = true;
      return;
    }

    const customerId = valueOf(elements.appointmentCustomerId);
    const customer = customerId ? customers.find((entry) => entry.id === customerId) : null;
    if (!customer) {
      elements.appointmentContactActions.hidden = true;
      return;
    }

    const dateKey = valueOf(elements.appointmentDateKey);
    const startMinutes = Number.parseInt(valueOf(elements.startTime), 10);
    const endMinutes = Number.parseInt(valueOf(elements.endTime), 10);
    const court = valueOf(elements.court);
    const locationMode = normalizeLocationMode(valueOf(elements.appointmentLocationMode));
    const locationAddress = valueOf(elements.appointmentLocationAddress);
    const travelMinutes = normalizeNonNegativeMinutes(valueOf(elements.appointmentTravelMinutes));
    const bufferMinutes = normalizeNonNegativeMinutes(valueOf(elements.appointmentBufferMinutes));
    const status = normalizeAppointmentStatus(valueOf(elements.appointmentStatus));
    syncLocationModeControls();
    const message = buildConfirmationMessage({
      customerName: customer.name || "there",
      dateKey,
      startMinutes,
      endMinutes,
      court,
      locationMode,
      locationAddress,
      travelMinutes,
      bufferMinutes,
      status
    });
    const amountCents = parseAmountToCents(valueOf(elements.appointmentAmount));
    const isPaid = Boolean(elements.appointmentPaid?.checked);
    const hasAmount = Number.isFinite(amountCents) && amountCents > 0;
    const paymentReminderMessage = hasAmount ? buildPaymentReminderMessage({
      customerName: customer.name || "there",
      dateKey,
      startMinutes,
      endMinutes,
      court,
      locationMode,
      locationAddress,
      travelMinutes,
      bufferMinutes,
      status,
      amountCents
    }) : "";

    const smsNumber = sanitizePhoneForSms(customer.cell);
    const emailAddress = String(customer.email || "").trim();
    const hasText = Boolean(smsNumber);
    const hasEmail = Boolean(emailAddress);
    const hasPaymentReminder = hasText && hasAmount && !isPaid;

    if (hasText) {
      elements.appointmentTextBtn.hidden = false;
      elements.appointmentTextBtn.href = buildSmsHref(smsNumber, message);
      elements.appointmentTextClientBtn.hidden = false;
      elements.appointmentTextClientBtn.href = buildSmsHref(smsNumber, "");
    } else {
      elements.appointmentTextBtn.hidden = true;
      elements.appointmentTextBtn.href = "#";
      elements.appointmentTextClientBtn.hidden = true;
      elements.appointmentTextClientBtn.href = "#";
    }

    if (hasPaymentReminder) {
      elements.appointmentPaymentReminderBtn.hidden = false;
      elements.appointmentPaymentReminderBtn.href = buildSmsHref(smsNumber, paymentReminderMessage);
    } else {
      elements.appointmentPaymentReminderBtn.hidden = true;
      elements.appointmentPaymentReminderBtn.href = "#";
    }

    if (hasEmail) {
      elements.appointmentEmailBtn.hidden = false;
      elements.appointmentEmailBtn.href = buildMailtoHref(
        emailAddress,
        "Appointment confirmation",
        message
      );
    } else {
      elements.appointmentEmailBtn.hidden = true;
      elements.appointmentEmailBtn.href = "#";
    }

    elements.appointmentContactActions.hidden = !(hasText || hasEmail || hasPaymentReminder);
  }

  function openDrawer(config) {
    closeManageDrawer({ silent: true });
    closeMenuDrawer({ silent: true });
    resetDrawerDrafts();

    const isEdit = config.mode === "edit";
    const appointment = config.appointment || null;
    const entryType = isEdit ? appointment.entryType : config.entryType;
    const entryId = isEdit ? appointment.entryId : config.entryId;
    const dateKey = isEdit ? appointment.dateKey : config.dateKey;
    const entryName = isEdit ? (appointment.entryName || "") : (config.entryName || "");
    const entryNote = isEdit ? (appointment.entryNote || "") : (config.entryNote || "");
    const day = parseDateKey(dateKey);
    const subject = getScheduleSubject(entryType, entryId, entryName, entryNote);
    const subjectName = subject?.name || "";
    const subjectNote = subject?.note || "";
    const subjectDisplayName = entryType === "customer"
      ? (formatNameSurnameFirst(subjectName) || subjectName)
      : subjectName;
    const defaultStartMinutes = clampMinutes(
      config.startMinutes ?? 9 * 60,
      SCHEDULE_START_MINUTES,
      SCHEDULE_END_MINUTES - SLOT_MINUTES
    );
    const defaultEndMinutes = clampMinutes(
      config.endMinutes ?? defaultStartMinutes + 60,
      defaultStartMinutes + 15,
      SCHEDULE_END_MINUTES
    );

    if (!day) return;

    elements.appointmentId.value = appointment?.id || "";
    elements.appointmentEntryType.value = entryType;
    elements.appointmentCustomerId.value = entryId || "";
    elements.appointmentEntryName.value = subjectName;
    elements.appointmentEntryNote.value = subjectNote;
    elements.appointmentDateKey.value = dateKey;
    if (elements.appointmentSubjectLabel) {
      elements.appointmentSubjectLabel.textContent = entryType === "task" ? "Event" : "Customer";
    }
    elements.appointmentCustomerName.textContent = subjectDisplayName || (entryType === "customer" ? "Select customer" : "New event");
    elements.appointmentDayLabel.textContent = `${formatWeekday(day)}, ${formatMonthDay(day)}`;
    elements.drawerTitle.textContent = isEdit
      ? (entryType === "task" ? "Edit Event" : "Edit Appointment")
      : (entryType === "task" ? "Schedule Event" : "Schedule Appointment");
    if (elements.drawerTypeToggle) {
      elements.drawerTypeToggle.hidden = isEdit;
    }
    syncDrawerTypeToggle(entryType);

    if (elements.eventTitleField && elements.eventTitleInput) {
      const shouldShow = entryType === "task" && !entryId;
      elements.eventTitleField.hidden = !shouldShow;
      if (shouldShow) {
        elements.eventTitleInput.value = subjectName;
      } else {
        elements.eventTitleInput.value = "";
      }
    }

    if (elements.appointmentSportField) {
      elements.appointmentSportField.hidden = entryType === "task";
    }
    if (elements.appointmentSportId) {
      const savedSportId = String(appointment?.sportId || "").trim();
      const customerSportId = entryType === "customer"
        ? String(customers.find((customer) => customer.id === entryId)?.sportId || "").trim()
        : "";
      elements.appointmentSportId.value = savedSportId || customerSportId || "";
    }

    if (elements.court) elements.court.value = appointment?.court || "";
    if (elements.appointmentLocationMode) {
      elements.appointmentLocationMode.value = normalizeLocationMode(appointment?.locationMode);
    }
    if (elements.appointmentLocationAddress) {
      elements.appointmentLocationAddress.value = String(appointment?.locationAddress || "").trim();
    }
    if (elements.appointmentTravelMinutes) {
      elements.appointmentTravelMinutes.value = String(appointment?.travelMinutes ?? 0);
    }
    if (elements.appointmentBufferMinutes) {
      elements.appointmentBufferMinutes.value = String(appointment?.bufferMinutes ?? 0);
    }
    if (elements.appointmentStatus) {
      elements.appointmentStatus.value = normalizeAppointmentStatus(appointment?.status);
    }
    elements.appointmentNote.value = appointment?.note || subjectNote || "";
    if (elements.appointmentAmount) {
      elements.appointmentAmount.value = formatCentsForInput(appointment?.amountCents ?? 0);
    }
    if (elements.appointmentPaid) {
      elements.appointmentPaid.checked = Boolean(appointment?.isPaid);
    }
    elements.startTime.value = String(appointment?.startMinutes ?? defaultStartMinutes);
    elements.endTime.value = String(appointment?.endMinutes ?? defaultEndMinutes);
    elements.deleteAppointmentBtn.hidden = !isEdit;

    setupDrawerSubjectControls({
      entryType,
      entryId: entryId || "",
      entryName,
      subjectName,
      subjectNote
    });

    updateAppointmentContactActions();
    syncLocationModeControls();

    elements.drawerOverlay.hidden = false;
    elements.appointmentDrawer.classList.remove("is-stable");
    elements.appointmentDrawer.classList.add("is-open");
    elements.appointmentDrawer.setAttribute("aria-hidden", "false");
    stabilizeDrawerAfterSlide(elements.appointmentDrawer);

    if (isMobileLayout()) {
      lockBodyScroll();
    }
  }

  function closeDrawer() {
    try {
      if (document.activeElement instanceof HTMLElement) {
        if (document.activeElement.closest?.(".drawer")) {
          document.activeElement.blur?.();
        }
      }
    } catch {}

    elements.appointmentDrawer.classList.remove("is-stable");
    elements.appointmentDrawer.classList.remove("is-open");
    elements.appointmentDrawer.setAttribute("aria-hidden", "true");
    elements.appointmentForm.reset();
    elements.deleteAppointmentBtn.hidden = true;
    syncOverlayVisibility();
  }

  function stabilizeDrawerAfterSlide(drawer) {
    if (!drawer) return;

    const STABLE_TIMEOUT_MS = 260;
    let settled = false;

    const finish = () => {
      if (settled) return;
      settled = true;
      drawer.removeEventListener("transitionend", handleTransitionEnd);
      if (drawer.classList.contains("is-open")) {
        drawer.classList.add("is-stable");
      }
    };

    const handleTransitionEnd = (event) => {
      if (event.target !== drawer) return;
      if (event.propertyName && event.propertyName !== "transform") return;
      finish();
    };

    drawer.addEventListener("transitionend", handleTransitionEnd);
    window.setTimeout(finish, STABLE_TIMEOUT_MS);
  }

  function openManageDrawer() {
    closeDrawer();
    closeMenuDrawer({ silent: true });

    if (!elements.manageDrawer) return;

    elements.drawerOverlay.hidden = false;
    elements.manageDrawer.classList.remove("is-stable");
    elements.manageDrawer.classList.add("is-open");
    elements.manageDrawer.setAttribute("aria-hidden", "false");
    stabilizeDrawerAfterSlide(elements.manageDrawer);

    if (isMobileLayout()) {
      lockBodyScroll();
    }
  }

  function closeManageDrawer(options = {}) {
    if (!elements.manageDrawer) return;
    try {
      if (document.activeElement instanceof HTMLElement) {
        if (document.activeElement.closest?.(".drawer")) {
          document.activeElement.blur?.();
        }
      }
    } catch {}
    elements.manageDrawer.classList.remove("is-stable");
    elements.manageDrawer.classList.remove("is-open");
    elements.manageDrawer.setAttribute("aria-hidden", "true");
    if (!options.silent) {
      syncOverlayVisibility();
    }
  }

  function openMenuDrawer() {
    closeDrawer();
    closeManageDrawer({ silent: true });

    if (!elements.menuDrawer) return;

    elements.drawerOverlay.hidden = false;
    elements.menuDrawer.classList.remove("is-stable");
    elements.menuDrawer.classList.add("is-open");
    elements.menuDrawer.setAttribute("aria-hidden", "false");
    stabilizeDrawerAfterSlide(elements.menuDrawer);

    if (isMobileLayout()) {
      lockBodyScroll();
    }
  }

  function closeMenuDrawer(options = {}) {
    if (!elements.menuDrawer) return;
    try {
      if (document.activeElement instanceof HTMLElement) {
        if (document.activeElement.closest?.(".drawer")) {
          document.activeElement.blur?.();
        }
      }
    } catch {}
    elements.menuDrawer.classList.remove("is-stable");
    elements.menuDrawer.classList.remove("is-open");
    elements.menuDrawer.setAttribute("aria-hidden", "true");
    if (!options.silent) {
      syncOverlayVisibility();
    }
  }

  function handleOverlayClick() {
    if (elements.appointmentDrawer?.classList.contains("is-open")) {
      closeDrawer();
      return;
    }
    if (elements.manageDrawer?.classList.contains("is-open")) {
      closeManageDrawer();
      return;
    }
    if (elements.menuDrawer?.classList.contains("is-open")) {
      closeMenuDrawer();
    }
  }

  function syncOverlayVisibility() {
    const appointmentOpen = elements.appointmentDrawer?.classList.contains("is-open");
    const manageOpen = elements.manageDrawer?.classList.contains("is-open");
    const menuOpen = elements.menuDrawer?.classList.contains("is-open");
    const shouldShow = appointmentOpen || manageOpen || menuOpen;

    if (elements.drawerOverlay) {
      elements.drawerOverlay.hidden = !shouldShow;
    }

	    if (!shouldShow) {
	      unlockBodyScroll();
	      if (pendingCloudAppliedRender) {
	        pendingCloudAppliedRender = false;
	        window.setTimeout(() => render(), 0);
	      }
	    } else if (isMobileLayout()) {
	      lockBodyScroll();
	    }
	  }

  function handleGlobalKeydown(event) {
    if (event.key !== "Escape") return;

    if (elements.appointmentDrawer?.classList.contains("is-open")) {
      closeDrawer();
      return;
    }
    if (elements.manageDrawer?.classList.contains("is-open")) {
      closeManageDrawer();
      return;
    }
    if (elements.menuDrawer?.classList.contains("is-open")) {
      closeMenuDrawer();
    }
  }

  function getAppointmentBlockedWindow(appointment) {
    const startMinutes = Number(appointment?.startMinutes);
    const endMinutes = Number(appointment?.endMinutes);
    const locationMode = normalizeLocationMode(appointment?.locationMode);
    const travelMinutes = locationMode === "onsite"
      ? normalizeNonNegativeMinutes(appointment?.travelMinutes)
      : 0;
    const bufferMinutes = normalizeNonNegativeMinutes(appointment?.bufferMinutes);

    return {
      startMinutes: Number.isFinite(startMinutes) ? (startMinutes - travelMinutes) : startMinutes,
      endMinutes: Number.isFinite(endMinutes) ? (endMinutes + bufferMinutes) : endMinutes
    };
  }

  function handleAppointmentSubmit(event) {
    event.preventDefault();

    syncDrawerSubjectToFields();

    const appointmentId = valueOf(elements.appointmentId);
    const existingAppointment = appointmentId ? appointments.find((entry) => entry.id === appointmentId) : null;
    const entryType = valueOf(elements.appointmentEntryType) || "customer";
    let entryId = valueOf(elements.appointmentCustomerId);
    const entryName = valueOf(elements.appointmentEntryName);
    const entryNote = valueOf(elements.appointmentEntryNote);
    const sportId = entryType === "customer" ? valueOf(elements.appointmentSportId) : "";
    const dateKey = valueOf(elements.appointmentDateKey);
    const startMinutes = Number.parseInt(valueOf(elements.startTime), 10);
    const endMinutes = Number.parseInt(valueOf(elements.endTime), 10);
    const court = valueOf(elements.court);
    const locationMode = normalizeLocationMode(valueOf(elements.appointmentLocationMode));
    const locationAddress = String(valueOf(elements.appointmentLocationAddress) || "").trim();
    const travelMinutes = locationMode === "onsite" ? normalizeNonNegativeMinutes(valueOf(elements.appointmentTravelMinutes)) : 0;
    const bufferMinutes = normalizeNonNegativeMinutes(valueOf(elements.appointmentBufferMinutes));
    const status = normalizeAppointmentStatus(valueOf(elements.appointmentStatus));
    const note = valueOf(elements.appointmentNote);
    const amountCents = parseAmountToCents(valueOf(elements.appointmentAmount));
    const isPaid = Boolean(elements.appointmentPaid?.checked);
    const billingDocumentId = String(existingAppointment?.billingDocumentId || existingAppointment?.billingDocId || existingAppointment?.invoiceId || "").trim();
    const draftTaskName = entryType === "task" && !entryId
      ? entryName
      : "";

    if (!dateKey || !Number.isFinite(startMinutes) || !Number.isFinite(endMinutes)) return;
    if (endMinutes <= startMinutes) {
      window.alert("End time needs to be later than the start time.");
      return;
    }

    if (entryType === "customer" && !entryId) {
      const newCustomerName = valueOf(elements.drawerNewCustomerName).trim() || entryName.trim();
      if (!newCustomerName) {
        window.alert("Add a customer name first.");
        return;
      }

      const existingCustomer = customers.find((customer) => customer.name.trim().toLowerCase() === newCustomerName.toLowerCase());
      if (existingCustomer) {
        entryId = existingCustomer.id;
        selectedCustomerId = entryId;
        writeSelectedCustomerId(selectedCustomerId);
      } else {
        const nextCustomer = normalizeCustomer({
          id: createId("customer"),
          name: newCustomerName,
          sportId
        });
        customers.unshift(nextCustomer);
        entryId = nextCustomer.id;
        selectedCustomerId = entryId;
        writeSelectedCustomerId(selectedCustomerId);
        writeCustomers();
        renderCustomers();
        renderLeftPanel();
        renderMobileDayBar();
      }

      elements.appointmentCustomerId.value = entryId;
    }

    if (!entryId && !draftTaskName) {
      window.alert(entryType === "task"
        ? "Add an event title first."
        : "Select or add a customer first.");
      return;
    }

    const blockedWindow = getAppointmentBlockedWindow({ startMinutes, endMinutes, locationMode, travelMinutes, bufferMinutes });
    const overlaps = appointments
      .filter((entry) => entry?.dateKey === dateKey && entry?.id !== appointmentId)
      .filter((entry) => {
        const otherWindow = getAppointmentBlockedWindow(entry);
        return blockedWindow.startMinutes < otherWindow.endMinutes && blockedWindow.endMinutes > otherWindow.startMinutes;
      })
      .sort((a, b) => a.startMinutes - b.startMinutes);

    if (overlaps.length) {
      const lines = overlaps.slice(0, 4).map((entry) => {
        const meta = getAppointmentEntryMeta(entry);
        const label = entry.entryType === "customer"
          ? (formatNameSurnameFirst(meta.name) || meta.name)
          : meta.name;
        return `${formatMinutes(entry.startMinutes)}-${formatMinutes(entry.endMinutes)} ${label}`;
      });
      const moreCount = overlaps.length - lines.length;
      if (moreCount > 0) lines.push(`+ ${moreCount} more...`);

      const message = [
        "Double-book warning: this overlaps another appointment.",
        "",
        ...lines,
        "",
        "Save anyway?"
      ].join("\n");

      const shouldContinue = window.confirm(message);
      if (!shouldContinue) return;
    }

    const nextAppointment = {
      id: appointmentId || createId("appointment"),
      entryType,
      entryId,
      entryName: entryType === "task" && !entryId ? draftTaskName : "",
      entryNote: entryType === "task" && !entryId ? entryNote : "",
      sportId,
      dateKey,
      startMinutes,
      endMinutes,
      court,
      locationMode,
      locationAddress,
      travelMinutes,
      bufferMinutes,
      status,
      note,
      amountCents,
      isPaid,
      billingDocumentId
    };

    if (appointmentId) {
      appointments = appointments.map((entry) => entry.id === appointmentId ? nextAppointment : entry);
    } else {
      appointments.push(nextAppointment);
    }

    writeAppointments();

    try {
      window.CalApptBilling?.ensureMigrationFromAppointments();
      appointments = readAppointments();
    } catch {}

    closeDrawer();
    renderCalendar();
  }

  function handleDeleteAppointment() {
    const appointmentId = valueOf(elements.appointmentId);
    if (!appointmentId) return;

    appointments = appointments.filter((entry) => entry.id !== appointmentId);
    writeAppointments();
    closeDrawer();
    renderCalendar();
  }

  function readCustomBusinessTemplates() {
    try {
      const raw = window.localStorage.getItem(TEMPLATE_KEYS.customTemplates) || "[]";
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writeCustomBusinessTemplates(templates) {
    return safeLocalStorageSet(TEMPLATE_KEYS.customTemplates, JSON.stringify(Array.isArray(templates) ? templates : []));
  }

  function buildBackupPayload() {
    return {
      version: 4,
      exportedAt: new Date().toISOString(),
      visibleWeekStart: formatDateKey(visibleWeekStart),
      leftPanelMode,
      weatherCity: weatherState.city || "",
      userEmail: readUserEmail(),
      brandingSettings: (() => {
        try { return window.CalApptBranding?.readSettings?.() || null; } catch { return null; }
      })(),
      businessTemplateSelected: window.localStorage.getItem(TEMPLATE_KEYS.selected) || "",
      customBusinessTemplates: readCustomBusinessTemplates(),
      customers,
      sports,
      tasks,
      appointments,
      billingDocuments: window.CalApptBilling?.readDocuments?.() || [],
      billingPayments: window.CalApptBilling?.readPayments?.() || []
    };
  }

  function buildBackupSignature(payload) {
    try {
      const signaturePayload = { ...payload, exportedAt: "" };
      return JSON.stringify(signaturePayload);
    } catch {
      return "";
    }
  }

  function buildAutosavePayload() {
    const payload = buildBackupPayload();
    if (!payload || typeof payload !== "object") return payload;

    // Autosaves are stored repeatedly on-device; avoid storing large branding blobs
    // (logos can be big data URLs) inside every autosave copy.
    return {
      ...payload,
      brandingSettings: null
    };
  }

  function scheduleAutoBackup() {
    if (!autoBackupEnabled) return;

    if (autoBackupTimeoutId) {
      window.clearTimeout(autoBackupTimeoutId);
      autoBackupTimeoutId = null;
    }

    autoBackupTimeoutId = window.setTimeout(() => {
      autoBackupTimeoutId = null;
      const shouldDefer = isMobileLayout()
        && (document.body?.classList?.contains("is-drawer-open")
          || (Date.now() - lastUiInteractionAt < AUTO_BACKUP_IDLE_BEFORE_RUN_MS));

      if (shouldDefer) {
        autoBackupTimeoutId = window.setTimeout(() => {
          autoBackupTimeoutId = null;
          runAutoBackup();
        }, AUTO_BACKUP_BUSY_RETRY_MS);
        return;
      }

      runAutoBackup();
    }, AUTO_BACKUP_DEBOUNCE_MS);
  }

  function readScheduledAutosaveState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.scheduledAutosaveState);
      const parsed = raw ? JSON.parse(raw) : null;
      if (!parsed || typeof parsed !== "object") return {};
      const next = {};
      Object.keys(parsed).forEach((key) => {
        const value = parsed[key];
        if (typeof value === "string") next[key] = value;
      });
      return next;
    } catch {
      return {};
    }
  }

  function writeScheduledAutosaveState(state) {
    return safeLocalStorageSet(STORAGE_KEYS.scheduledAutosaveState, JSON.stringify(state || {}));
  }

  function buildScheduledSlotTime(now, slot) {
    const next = new Date(now);
    next.setHours(slot.hour, slot.minute, 12, 0);
    return next;
  }

  function runDueScheduledAutosaves() {
    if (!autoBackupEnabled) return;

    const now = new Date();
    const todayKey = formatDateKey(now);
    const state = readScheduledAutosaveState();

    const dueSlots = AUTOSAVE_SCHEDULE_SLOTS
      .filter((slot) => {
        const slotTime = buildScheduledSlotTime(now, slot);
        if (now.getTime() < slotTime.getTime()) return false;
        return state[slot.slotId] !== todayKey;
      })
      .sort((left, right) => buildScheduledSlotTime(now, left).getTime() - buildScheduledSlotTime(now, right).getTime());

    if (!dueSlots.length) return;

    let updated = false;
    dueSlots.forEach((slot) => {
      const saved = runAutoBackup({ force: true, kind: "scheduled", slotId: slot.slotId, dayKey: todayKey });
      if (!saved) return;
      state[slot.slotId] = todayKey;
      updated = true;
    });

    if (updated) {
      writeScheduledAutosaveState(state);
    }
  }

  function scheduleNextScheduledAutosave() {
    if (scheduledAutosaveTimeoutId) {
      window.clearTimeout(scheduledAutosaveTimeoutId);
      scheduledAutosaveTimeoutId = null;
    }
    if (!autoBackupEnabled) return;

    const now = new Date();
    let nextTime = null;

    AUTOSAVE_SCHEDULE_SLOTS.forEach((slot) => {
      const candidate = buildScheduledSlotTime(now, slot);
      if (candidate.getTime() <= now.getTime() + 1000) {
        candidate.setDate(candidate.getDate() + 1);
      }
      if (!nextTime || candidate.getTime() < nextTime.getTime()) {
        nextTime = candidate;
      }
    });

    if (!nextTime) return;
    const delay = Math.max(60 * 1000, nextTime.getTime() - now.getTime());

    scheduledAutosaveTimeoutId = window.setTimeout(() => {
      scheduledAutosaveTimeoutId = null;
      runDueScheduledAutosaves();
      scheduleNextScheduledAutosave();
    }, delay);
  }

  function parseAutosaveCreatedAt(entry) {
    const raw = String(entry?.createdAt || entry?.payload?.exportedAt || "");
    const parsed = raw ? Date.parse(raw) : NaN;
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function inferAutosaveDayKey(entry) {
    const explicit = String(entry?.dayKey || "").trim();
    if (explicit) return explicit;
    const stamp = parseAutosaveCreatedAt(entry);
    return stamp ? formatDateKey(new Date(stamp)) : "";
  }

  function pruneAutoBackups(backups) {
    const list = (Array.isArray(backups) ? backups : []).filter(Boolean);
    if (!list.length) return [];

    const now = new Date();
    const todayKey = formatDateKey(now);
    const intradayCutoff = formatDateKey(addDays(now, -(AUTOSAVE_INTRADAY_KEEP_DAYS - 1)));

    const midnightByDay = new Map();
    const intradayByKey = new Map();
    const other = [];

    list.forEach((entry) => {
      const kind = String(entry?.kind || "").trim();
      const slotId = String(entry?.slotId || "").trim();
      const dayKey = inferAutosaveDayKey(entry);

      if (kind === "scheduled" && slotId === "00:00") {
        if (!dayKey) return;
        const existing = midnightByDay.get(dayKey);
        if (!existing) {
          midnightByDay.set(dayKey, entry);
          return;
        }
        if (parseAutosaveCreatedAt(entry) >= parseAutosaveCreatedAt(existing)) {
          midnightByDay.set(dayKey, entry);
        }
        return;
      }

      if (kind === "scheduled" && slotId) {
        if (!dayKey) return;
        if (dayKey < intradayCutoff || dayKey > todayKey) return;
        const key = `${slotId}|${dayKey}`;
        const existing = intradayByKey.get(key);
        if (!existing) {
          intradayByKey.set(key, entry);
          return;
        }
        if (parseAutosaveCreatedAt(entry) >= parseAutosaveCreatedAt(existing)) {
          intradayByKey.set(key, entry);
        }
        return;
      }

      other.push(entry);
    });

    const keptMidnightDays = Array.from(midnightByDay.keys())
      .sort((left, right) => right.localeCompare(left))
      .slice(0, AUTOSAVE_MIDNIGHT_KEEP_DAYS);
    const keptMidnight = keptMidnightDays.map((dayKey) => midnightByDay.get(dayKey)).filter(Boolean);

    const keptIntraday = Array.from(intradayByKey.values())
      .sort((left, right) => parseAutosaveCreatedAt(right) - parseAutosaveCreatedAt(left));

    const keptOther = other
      .sort((left, right) => parseAutosaveCreatedAt(right) - parseAutosaveCreatedAt(left))
      .slice(0, AUTO_BACKUP_MAX);

    const combined = [...keptMidnight, ...keptIntraday, ...keptOther];
    const seen = new Set();
    const unique = [];
    combined.forEach((entry) => {
      const id = String(entry?.id || "");
      if (!id) return;
      if (seen.has(id)) return;
      seen.add(id);
      unique.push(entry);
    });

    return unique.sort((left, right) => parseAutosaveCreatedAt(right) - parseAutosaveCreatedAt(left));
  }

  function runAutoBackup(options = {}) {
    if (!autoBackupEnabled) return false;

    const force = Boolean(options.force);
    const now = Date.now();
    if (!force && now - lastAutoBackupAt < AUTO_BACKUP_MIN_INTERVAL_MS) return;

    const payload = buildAutosavePayload();
    const signature = buildBackupSignature(payload);
    if (!force && signature && signature === lastAutoBackupSignature) return;

    lastAutoBackupAt = now;
    lastAutoBackupSignature = signature || lastAutoBackupSignature;

    const backups = readAutoBackups();
    const kind = typeof options.kind === "string" ? options.kind : "change";
    const slotId = typeof options.slotId === "string" ? options.slotId : "";
    const dayKey = typeof options.dayKey === "string" ? options.dayKey : "";

    backups.unshift({
      id: createId(kind === "scheduled" ? "autosave-scheduled" : "autosave"),
      createdAt: payload.exportedAt,
      kind,
      slotId,
      dayKey,
      payload
    });

    return writeAutoBackups(pruneAutoBackups(backups));
  }

  function handleExportBackup() {
    const payload = buildBackupPayload();

    const filename = `calappt-backup-${formatDateKey(new Date())}.json`;
    downloadTextFile(filename, `${JSON.stringify(payload, null, 2)}\n`, "application/json;charset=utf-8");
  }

  async function handleShareBackup() {
    const payload = buildBackupPayload();
    const filename = `calappt-backup-${formatDateKey(new Date())}.json`;
    const contents = `${JSON.stringify(payload, null, 2)}\n`;

    if (typeof navigator?.share === "function") {
      try {
        const file = new File([contents], filename, { type: "application/json" });
        const shareData = { files: [file] };

        if (typeof navigator.canShare !== "function" || navigator.canShare(shareData)) {
          await navigator.share(shareData);
          return;
        }
      } catch {}
    }

    downloadTextFile(filename, contents, "application/json;charset=utf-8");
    window.alert("Backup downloaded. To AirDrop it: open the file in Downloads (Files app on iPhone, Downloads folder on Mac) and share via AirDrop.");
  }

  async function handleImportBackup(event) {
    const file = event.target?.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);

      const nextCustomers = Array.isArray(parsed.customers)
        ? parsed.customers.map(normalizeCustomer)
        : [];
      const nextSports = Array.isArray(parsed.sports)
        ? parsed.sports.map(normalizeSport)
        : [];
      const nextTasks = Array.isArray(parsed.tasks)
        ? parsed.tasks.map(normalizeTask)
        : [];
      const nextAppointments = Array.isArray(parsed.appointments)
        ? parsed.appointments.map(normalizeAppointment).filter(Boolean)
        : [];
      const nextBillingDocuments = Array.isArray(parsed.billingDocuments)
        ? parsed.billingDocuments.map((doc) => window.CalApptBilling?.normalizeDocument?.(doc)).filter(Boolean)
        : [];
      const nextBillingPayments = Array.isArray(parsed.billingPayments)
        ? parsed.billingPayments.map((payment) => window.CalApptBilling?.normalizePayment?.(payment)).filter(Boolean)
        : [];
      const nextBusinessTemplateSelected = typeof parsed.businessTemplateSelected === "string"
        ? parsed.businessTemplateSelected
        : "";
      const nextCustomBusinessTemplates = Array.isArray(parsed.customBusinessTemplates)
        ? parsed.customBusinessTemplates
        : [];
      const nextBrandingSettings = parsed.brandingSettings && typeof parsed.brandingSettings === "object"
        ? parsed.brandingSettings
        : null;

      customers = nextCustomers.length ? nextCustomers : [];
      sports = nextSports.length ? nextSports : DEFAULT_SPORTS.slice();
      tasks = nextTasks;
      appointments = nextAppointments;
      leftPanelMode = parsed.leftPanelMode === "tasks" ? "tasks" : "customers";
      weatherState.city = typeof parsed.weatherCity === "string" ? parsed.weatherCity : "";
      writeUserEmail(typeof parsed.userEmail === "string" ? parsed.userEmail : "");
      visibleWeekStart = parseDateKey(parsed.visibleWeekStart) || getStartOfWeek(new Date());
      mobileDayOffset = getInitialMobileDayOffset(visibleWeekStart);
      selectedCustomerId = "";
      writeSelectedCustomerId(selectedCustomerId);
      selectedTaskId = "";
      if (nextBrandingSettings) {
        try {
          window.CalApptBranding?.writeSettings?.(nextBrandingSettings);
        } catch {}
      }

      writeCustomers();
      writeSports();
      writeTasks();
      writeAppointments();
      window.CalApptBilling?.writeDocuments?.(nextBillingDocuments);
      window.CalApptBilling?.writePayments?.(nextBillingPayments);
      writeLeftPanelMode(leftPanelMode);
      writeWeatherCity(weatherState.city);
      if (nextBusinessTemplateSelected) {
        safeLocalStorageSet(TEMPLATE_KEYS.selected, nextBusinessTemplateSelected);
      } else {
        try {
          window.localStorage.removeItem(TEMPLATE_KEYS.selected);
        } catch {}
      }
      writeCustomBusinessTemplates(nextCustomBusinessTemplates);

      try {
        window.CalApptBilling?.ensureMigrationFromAppointments?.();
        appointments = readAppointments();
      } catch {}

      if (elements.weatherCity) {
        elements.weatherCity.value = weatherState.city;
      }
      if (elements.importBackupInput) {
        elements.importBackupInput.value = "";
      }

      resetCustomerForm();
      resetSportForm();
      resetTaskForm();
      render();
      refreshWeather();
    } catch {
      window.alert("That backup file could not be imported.");
      if (elements.importBackupInput) {
        elements.importBackupInput.value = "";
      }
    }
  }

  async function handleMergeBackup(event) {
    const file = event.target?.files?.[0];
    if (!file) return;

    const beforeCounts = {
      customers: customers.length,
      sports: sports.length,
      tasks: tasks.length,
      appointments: appointments.length,
      billingDocuments: window.CalApptBilling?.readDocuments?.().length || 0,
      billingPayments: window.CalApptBilling?.readPayments?.().length || 0
    };

    const resetInput = () => {
      if (elements.mergeBackupInput) {
        elements.mergeBackupInput.value = "";
      }
    };

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);

      const incomingCustomers = Array.isArray(parsed.customers)
        ? parsed.customers.map(normalizeCustomer)
        : [];
      const incomingSports = Array.isArray(parsed.sports)
        ? parsed.sports.map(normalizeSport)
        : [];
      const incomingTasks = Array.isArray(parsed.tasks)
        ? parsed.tasks.map(normalizeTask)
        : [];
      const incomingAppointments = Array.isArray(parsed.appointments)
        ? parsed.appointments.map(normalizeAppointment).filter(Boolean)
        : [];
      const incomingBillingDocuments = Array.isArray(parsed.billingDocuments)
        ? parsed.billingDocuments.map((doc) => window.CalApptBilling?.normalizeDocument?.(doc)).filter(Boolean)
        : [];
      const incomingBillingPayments = Array.isArray(parsed.billingPayments)
        ? parsed.billingPayments.map((payment) => window.CalApptBilling?.normalizePayment?.(payment)).filter(Boolean)
        : [];
      const incomingCustomBusinessTemplates = Array.isArray(parsed.customBusinessTemplates)
        ? parsed.customBusinessTemplates
        : [];

      const mergeById = (existing, incoming) => {
        const map = new Map();
        (Array.isArray(existing) ? existing : []).forEach((item) => {
          if (item?.id) map.set(item.id, item);
        });
        (Array.isArray(incoming) ? incoming : []).forEach((item) => {
          if (item?.id) map.set(item.id, item);
        });
        return Array.from(map.values());
      };

      customers = mergeById(customers, incomingCustomers);
      sports = mergeById((sports.length ? sports : DEFAULT_SPORTS.slice()), incomingSports);
      if (!sports.length) sports = DEFAULT_SPORTS.slice();
      tasks = mergeById(tasks, incomingTasks);
      appointments = mergeById(appointments, incomingAppointments);
      const mergedBillingDocuments = mergeById(window.CalApptBilling?.readDocuments?.() || [], incomingBillingDocuments);
      const mergedBillingPayments = mergeById(window.CalApptBilling?.readPayments?.() || [], incomingBillingPayments);
      const mergedCustomBusinessTemplates = mergeById(readCustomBusinessTemplates(), incomingCustomBusinessTemplates);
      writeCustomBusinessTemplates(mergedCustomBusinessTemplates);

      selectedCustomerId = "";
      writeSelectedCustomerId(selectedCustomerId);
      selectedTaskId = "";

      writeCustomers();
      writeSports();
      writeTasks();
      writeAppointments();
      window.CalApptBilling?.writeDocuments?.(mergedBillingDocuments);
      window.CalApptBilling?.writePayments?.(mergedBillingPayments);

      resetCustomerForm();
      resetSportForm();
      resetTaskForm();
      render();
      refreshWeather();

      try {
        window.CalApptBilling?.ensureMigrationFromAppointments?.();
        appointments = readAppointments();
      } catch {}

      const afterCounts = {
        customers: customers.length,
        sports: sports.length,
        tasks: tasks.length,
        appointments: appointments.length
      };

      const diff = (key) => afterCounts[key] - beforeCounts[key];
      window.alert([
        "Merge complete.",
        `Customers: ${beforeCounts.customers} → ${afterCounts.customers} (${diff("customers") >= 0 ? "+" : ""}${diff("customers")})`,
        `Appointments: ${beforeCounts.appointments} → ${afterCounts.appointments} (${diff("appointments") >= 0 ? "+" : ""}${diff("appointments")})`,
        "",
        "If the same item exists on both devices, the imported backup wins."
      ].join("\n"));
    } catch {
      window.alert("That backup file could not be merged.");
    } finally {
      resetInput();
    }
  }

  function handleExportGoogleCalendar() {
    const weekEnd = addDays(visibleWeekStart, 6);
    const weekStartKey = formatDateKey(visibleWeekStart);
    const weekEndKey = formatDateKey(weekEnd);
    const weekAppointments = appointments
      .filter((entry) => entry?.dateKey >= weekStartKey && entry?.dateKey <= weekEndKey)
      .sort((left, right) => {
        const dateCompare = String(left?.dateKey || "").localeCompare(String(right?.dateKey || ""));
        if (dateCompare !== 0) return dateCompare;
        return Number(left?.startMinutes ?? 0) - Number(right?.startMinutes ?? 0);
      });

    if (!weekAppointments.length) {
      window.alert("There are no calendar entries in the visible week to export.");
      return;
    }

    const nowStamp = formatICSDateTime(new Date());
    const icsLines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      `PRODID:-//${escapeICSText(BRAND_BUSINESS_NAME)}//EN`,
      "CALSCALE:GREGORIAN",
      "METHOD:PUBLISH",
      `X-WR-CALNAME:${escapeICSText(`${BRAND_BUSINESS_NAME} ${formatVisibleMonthRange(visibleWeekStart, weekEnd)}`)}`
    ];

    weekAppointments.forEach((appointment) => {
      const subject = getScheduleSubject(appointment.entryType, appointment.entryId, appointment.entryName, appointment.entryNote);
      if (!subject) return;

      const startDate = buildDateFromMinutes(appointment.dateKey, appointment.startMinutes);
      const endDate = buildDateFromMinutes(appointment.dateKey, appointment.endMinutes);
      const court = String(appointment.court || "").trim();
      const locationSummary = buildLocationSummary(court, appointment.locationAddress);
      const summary = appointment.entryType === "task"
        ? `Task: ${subject.name}`
        : `Appointment: ${subject.name}`;
      const descriptionParts = [];
      if (locationSummary) descriptionParts.push(`Location: ${locationSummary}`);
      if (appointment.note) descriptionParts.push(appointment.note);
      if (!appointment.note && subject.note) descriptionParts.push(subject.note);
      descriptionParts.push(`Week view export from ${BRAND_BUSINESS_NAME}`);

      icsLines.push(
        "BEGIN:VEVENT",
        `UID:${escapeICSText(appointment.id)}@calappt`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART:${formatICSDateTime(startDate)}`,
        `DTEND:${formatICSDateTime(endDate)}`,
        `SUMMARY:${escapeICSText(summary)}`,
        ...(locationSummary ? [`LOCATION:${escapeICSText(locationSummary)}`] : []),
        `DESCRIPTION:${escapeICSText(descriptionParts.join("\n"))}`,
        "END:VEVENT"
      );
    });

    icsLines.push("END:VCALENDAR");

    const filename = `calappt-${formatDateKey(visibleWeekStart)}.ics`;
    downloadTextFile(filename, `${icsLines.join("\r\n")}\r\n`, "text/calendar;charset=utf-8");
  }

  function formatMoneyStatement(amountCents) {
    const cents = normalizeAmountCents(amountCents);
    if (BRANDING?.formatMoneyCents) {
      return BRANDING.formatMoneyCents(cents, { settings: BRAND_SETTINGS, minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    return `$${(cents / 100).toFixed(2)}`;
  }

  function toCsvField(value) {
    const str = String(value ?? "");
    if (/["\n\r,]/.test(str)) {
      return `"${str.replaceAll('"', '""')}"`;
    }
    return str;
  }

  function toCsvLine(fields) {
    return (Array.isArray(fields) ? fields : []).map(toCsvField).join(",");
  }

  function downloadCsvFile(filename, lines) {
    const rows = Array.isArray(lines) ? lines : [];
    const contents = `\ufeff${rows.join("\r\n")}\r\n`;
    downloadTextFile(filename, contents, "text/csv;charset=utf-8");
  }

  function parseYearMonth(value) {
    const raw = String(value || "").trim();
    const match = raw.match(/^(\d{4})-(\d{2})$/);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    if (!Number.isFinite(year) || !Number.isFinite(month)) return null;
    if (month < 1 || month > 12) return null;
    const date = new Date(year, month - 1, 1);
    return Number.isFinite(date.getTime()) ? getStartOfMonth(date) : null;
  }

  function getStatementMonthStart() {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEYS.statementMonth);
      return parseYearMonth(saved) ?? getStartOfMonth(new Date());
    } catch {
      return getStartOfMonth(new Date());
    }
  }

  function getStatementYear() {
    try {
      const saved = Number(window.localStorage.getItem(STORAGE_KEYS.statementYear));
      if (Number.isFinite(saved) && saved >= 1970 && saved <= 2100) return Math.round(saved);
    } catch {}
    return new Date().getFullYear();
  }

  function handleExportMonthlyStatementExcel() {
    closeMenuDrawer();

    const monthStart = getStatementMonthStart();
    const monthParam = `${monthStart.getFullYear()}-${String(monthStart.getMonth() + 1).padStart(2, "0")}`;
    const monthLabel = formatMonthYear(monthStart);
    const monthEnd = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 0);
    const startKey = formatDateKey(monthStart);
    const endKey = formatDateKey(monthEnd);

    const exportCustomers = readCustomers();
    const exportAppointments = readAppointments();
    const customerById = new Map(exportCustomers.map((customer) => [customer?.id, customer]));
    const monthAppointments = exportAppointments
      .filter((appointment) => appointment?.entryType === "customer")
      .filter(isAppointmentBillableByStatus)
      .filter((appointment) => appointment?.dateKey >= startKey && appointment?.dateKey <= endKey)
      .slice()
      .sort((a, b) => {
        const dateCompare = String(a.dateKey || "").localeCompare(String(b.dateKey || ""));
        if (dateCompare) return dateCompare;
        return Number(a.startMinutes) - Number(b.startMinutes);
      });

    const now = new Date();
    const totals = monthAppointments.reduce((acc, appointment) => {
      const cents = normalizeAmountCents(appointment?.amountCents);
      if (!cents) return acc;
      acc.billed += cents;
      if (appointment?.isPaid) acc.received += cents;
      else if (isAppointmentPast(appointment, now)) acc.receivables += cents;
      return acc;
    }, { billed: 0, received: 0, receivables: 0 });

    const lines = [];
    lines.push(toCsvLine([`${BRAND_BUSINESS_NAME} Monthly Statement`, monthLabel]));
    lines.push(toCsvLine(["Month", monthParam]));
    lines.push(toCsvLine(["Appointments", `${monthAppointments.length}`]));
    lines.push(toCsvLine(["Money Received", formatMoneyStatement(totals.received)]));
    lines.push(toCsvLine(["Past Due Receivables", formatMoneyStatement(totals.receivables)]));
    lines.push(toCsvLine(["Monthly Total Earnings", formatMoneyStatement(totals.billed)]));
    lines.push("");
    lines.push(toCsvLine(["Date", "Weekday", "Start", "End", "Customer", "Location", "Mode", "Address/Link", "Travel (min)", "Buffer (min)", "Status", "Amount", "Paid", "Note"]));

    monthAppointments.forEach((appointment) => {
      const customer = customerById.get(appointment.entryId);
      const rawName = customer?.name || appointment.entryName || "Unknown Customer";
      const name = formatNameSurnameFirst(rawName) || rawName;
      const day = parseDateKey(appointment.dateKey);
      const weekday = day ? formatWeekday(day) : "";
      const startTime = Number.isFinite(appointment.startMinutes) ? formatMinutes(appointment.startMinutes) : "";
      const endTime = Number.isFinite(appointment.endMinutes) ? formatMinutes(appointment.endMinutes) : "";
      const court = String(appointment.court || "").trim();
      const modeLabel = normalizeLocationMode(appointment.locationMode) === "remote" ? "Remote" : "On-site";
      const travelMinutes = normalizeLocationMode(appointment.locationMode) === "onsite"
        ? normalizeNonNegativeMinutes(appointment.travelMinutes)
        : 0;
      const bufferMinutes = normalizeNonNegativeMinutes(appointment.bufferMinutes);
      const statusLabel = getAppointmentStatusLabel(appointment.status);
      const amountCents = normalizeAmountCents(appointment.amountCents);
      lines.push(toCsvLine([
        appointment.dateKey || "",
        weekday,
        startTime,
        endTime,
        name,
        court,
        modeLabel,
        String(appointment.locationAddress || "").trim(),
        `${travelMinutes}`,
        `${bufferMinutes}`,
        statusLabel,
        formatMoneyStatement(amountCents),
        appointment.isPaid ? "Yes" : "No",
        String(appointment.note || "").trim()
      ]));
    });

    const filename = `calappt-monthly-statement-${monthParam}.csv`;
    downloadCsvFile(filename, lines);
  }

  function handleExportYearlyStatementExcel() {
    closeMenuDrawer();

    const year = getStatementYear();
    const startKey = `${year}-01-01`;
    const endKey = `${year}-12-31`;

    const months = Array.from({ length: 12 }, () => ({
      billed: 0,
      received: 0,
      receivables: 0,
      count: 0
    }));

    const exportAppointments = readAppointments();
    const now = new Date();
    const totals = exportAppointments
      .filter((appointment) => appointment?.entryType === "customer")
      .filter(isAppointmentBillableByStatus)
      .filter((appointment) => appointment?.dateKey >= startKey && appointment?.dateKey <= endKey)
      .reduce((acc, appointment) => {
        const cents = normalizeAmountCents(appointment?.amountCents);
        if (!cents) return acc;
        const monthIndex = Number(String(appointment.dateKey || "").slice(5, 7)) - 1;
        if (monthIndex < 0 || monthIndex > 11) return acc;
        const past = isAppointmentPast(appointment, now);

        months[monthIndex].count += 1;
        months[monthIndex].billed += cents;
        if (appointment?.isPaid) months[monthIndex].received += cents;
        else if (past) months[monthIndex].receivables += cents;

        acc.billed += cents;
        if (appointment?.isPaid) acc.received += cents;
        else if (past) acc.receivables += cents;
        return acc;
      }, { billed: 0, received: 0, receivables: 0 });

    const yearSessionCount = months.reduce((acc, month) => acc + month.count, 0);

    const lines = [];
    lines.push(toCsvLine([`${BRAND_BUSINESS_NAME} Year-End Statement`, `${year}`]));
    lines.push(toCsvLine(["Year", `${year}`]));
    lines.push(toCsvLine(["Appointments", `${yearSessionCount}`]));
    lines.push(toCsvLine(["Money Received", formatMoneyStatement(totals.received)]));
    lines.push(toCsvLine(["Past Due Receivables", formatMoneyStatement(totals.receivables)]));
    lines.push(toCsvLine(["YTD Earnings", formatMoneyStatement(totals.billed)]));
    lines.push("");
    lines.push(toCsvLine(["Month", "Appointments", "Money Received", "Past Due Receivables", "Billed"]));

    months.forEach((month, index) => {
      const label = new Date(year, index, 1).toLocaleDateString(undefined, { month: "long" });
      lines.push(toCsvLine([
        label,
        `${month.count}`,
        formatMoneyStatement(month.received),
        formatMoneyStatement(month.receivables),
        formatMoneyStatement(month.billed)
      ]));
    });

    lines.push(toCsvLine([
      "Totals",
      `${yearSessionCount}`,
      formatMoneyStatement(totals.received),
      formatMoneyStatement(totals.receivables),
      formatMoneyStatement(totals.billed)
    ]));

    const filename = `calappt-year-end-statement-${year}.csv`;
    downloadCsvFile(filename, lines);
  }

  function handleEmailWeeklyAgenda() {
    closeManageDrawer({ silent: true });
    closeMenuDrawer({ silent: true });
    closeDrawer();

    const toRaw = readUserEmail();
    const to = String(toRaw || "").trim().replace(/\s+/g, "");
    if (!to) {
      window.alert("Set your email first (Menu → Email settings).");
      window.location.href = "./email-settings.html";
      return;
    }

    const weekEnd = addDays(visibleWeekStart, 6);
    const startKey = formatDateKey(visibleWeekStart);
    const endKey = formatDateKey(weekEnd);
    const weekAppointments = appointments
      .filter((appointment) => appointment?.dateKey >= startKey && appointment?.dateKey <= endKey)
      .slice()
      .sort((a, b) => {
        const dateCompare = String(a?.dateKey || "").localeCompare(String(b?.dateKey || ""));
        if (dateCompare !== 0) return dateCompare;
        return Number(a?.startMinutes ?? 0) - Number(b?.startMinutes ?? 0);
      });

    if (!weekAppointments.length) {
      window.alert("There are no appointments in the visible week to email.");
      return;
    }

    const groupedByDate = weekAppointments.reduce((acc, appointment) => {
      const key = appointment.dateKey;
      if (!acc[key]) acc[key] = [];
      acc[key].push(appointment);
      return acc;
    }, {});

    const dayKeys = Object.keys(groupedByDate).sort((a, b) => a.localeCompare(b));

    const subject = `${BRAND_BUSINESS_NAME} Weekly Agenda: ${formatMonthDay(visibleWeekStart)} - ${formatMonthDay(weekEnd)}`;
    const lines = [
      `${BRAND_BUSINESS_NAME} — Weekly Agenda`,
      `${formatWeekday(visibleWeekStart)}, ${formatMonthDay(visibleWeekStart)} - ${formatWeekday(weekEnd)}, ${formatMonthDay(weekEnd)}`,
      ""
    ];

    dayKeys.forEach((dateKey) => {
      const day = parseDateKey(dateKey);
      const headerLabel = day ? `${formatWeekday(day)}, ${formatMonthDay(day)}` : dateKey;
      lines.push(headerLabel);
      (groupedByDate[dateKey] || []).forEach((appointment) => {
        const meta = getAppointmentEntryMeta(appointment);
        const note = appointment.note || meta.note || "";
        const timeLabel = `${formatMinutes(appointment.startMinutes)} - ${formatMinutes(appointment.endMinutes)}`;
        const detail = buildAppointmentDetailText(appointment, note);
        const label = detail ? `${meta.name} — ${detail}` : meta.name;
        lines.push(`- ${timeLabel}  ${label}`);
      });
      lines.push("");
    });

    lines.push(`Sent from ${BRAND_BUSINESS_NAME} (opens your mail app).`);

    const url = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
    window.location.href = url;
  }

  function buildFeatureListLines() {
    return [
      `${BRAND_BUSINESS_NAME.toUpperCase()} — Feature List`,
      "",
      "Views & Navigation",
      "- Day view (mobile) with swipe left/right and Previous/Next buttons",
      "- Week view with Previous/Next week",
      "- Month view with month arrows and tap-to-open day",
      "- Agenda view (weekly list in day/time order)",
      "- Today button (jump back to current day/week)",
      "",
      "Scheduling",
      "- Tap a time slot to schedule (or drag-drop on desktop)",
      "- Tap an appointment to edit or delete",
      "- Appointment status + location (on-site/remote, address/link, travel/buffer)",
      "- Current-time indicator line on today",
      "",
      "Customers",
      "- Customers drawer: add/edit customer name, cell, email, notes, service type",
      "- Customer List page: search, profile, text/email links",
      "- Bulk delete customers with checkboxes (Customer List page)",
      "- Customer Profile: edit details + see appointment history",
      "- Import contacts into customers (.vcf vCard or Google Contacts .csv)",
      "",
      "Tasks & Things To Do",
      "- Save tasks and schedule them like appointments",
      "",
      "Weather",
      "- Weekly weather in the calendar header (city label opens settings)",
      "- Weather settings page (City, ST/Prov)",
      "",
      "Backups & Export",
      "- Export Backup (.json)",
      "- Export backup + Share backup (AirDrop), Import backup (replace), and Merge backup (combine devices)",
      "- Export Google Calendar (.ics) for the visible week",
      "",
      "Admin",
      "- Autosave version history (restore older versions)",
      "- Create snapshot now",
      "- Clear autosave history / clear all app data",
      "",
      "Email & Text",
      "- Email weekly agenda (opens your mail app)",
      "- Appointment Text/Email confirmation (opens Messages/Mail)",
      "",
      "Notes",
      "- Local-first: data is saved in your browser on this device"
    ];
  }

  function handleEmailFeatureList() {
    closeManageDrawer({ silent: true });
    closeMenuDrawer({ silent: true });
    closeDrawer();

    const toRaw = readUserEmail();
    const to = String(toRaw || "").trim().replace(/\s+/g, "");
    if (!to) {
      window.alert("Set your email first (Menu → Email settings).");
      window.location.href = "./email-settings.html";
      return;
    }

    const subject = `${BRAND_BUSINESS_NAME} Feature List`;
    const lines = buildFeatureListLines();
    lines.push("", `Sent from ${BRAND_BUSINESS_NAME} (opens your mail app).`);

    const url = `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
    window.location.href = url;
  }

  function shiftWeek(days) {
    visibleWeekStart = addDays(visibleWeekStart, days);
    mobileDayOffset = clampMobileDayOffset(mobileDayOffset);
    render();
    refreshWeather();
  }

  function shiftMonth(monthDelta) {
    const seed = parseDateKey(monthSelectedDateKey) || getSelectedMobileDay();
    const targetMonthStart = addMonths(getStartOfMonth(visibleMonthStart), monthDelta);
    const desiredDay = seed.getDate();

    const daysInTargetMonth = new Date(targetMonthStart.getFullYear(), targetMonthStart.getMonth() + 1, 0).getDate();
    const nextDay = Math.min(Math.max(desiredDay, 1), daysInTargetMonth);
    const nextSelected = new Date(targetMonthStart.getFullYear(), targetMonthStart.getMonth(), nextDay);
    nextSelected.setHours(0, 0, 0, 0);

    visibleMonthStart = targetMonthStart;
    monthSelectedDateKey = formatDateKey(nextSelected);
    visibleWeekStart = getStartOfWeek(nextSelected);
    mobileDayOffset = clampMobileDayOffset(
      Math.round((getStartOfDay(nextSelected).getTime() - visibleWeekStart.getTime()) / 86400000)
    );

    render();
    refreshWeather();
  }

  function jumpToToday() {
    closeManageDrawer({ silent: true });
    closeMenuDrawer({ silent: true });
    closeDrawer();

    const today = getStartOfDay(new Date());
    visibleWeekStart = getStartOfWeek(today);
    mobileDayOffset = getInitialMobileDayOffset(visibleWeekStart);

    mobileViewMode = MOBILE_VIEW_MODES.day;
    lastScheduleViewMode = MOBILE_VIEW_MODES.day;
    writeMobileViewMode(mobileViewMode);

    render();
    refreshWeather();
  }

  function handleDesktopPrevNav() {
    if (mobileViewMode === MOBILE_VIEW_MODES.month) {
      shiftMonth(-1);
      return;
    }
    if (mobileViewMode === MOBILE_VIEW_MODES.day) {
      shiftMobileDay(-1);
      return;
    }
    shiftWeek(-7);
  }

  function handleDesktopNextNav() {
    if (mobileViewMode === MOBILE_VIEW_MODES.month) {
      shiftMonth(1);
      return;
    }
    if (mobileViewMode === MOBILE_VIEW_MODES.day) {
      shiftMobileDay(1);
      return;
    }
    shiftWeek(7);
  }

  function handleDesktopMonthViewToggle() {
    closeManageDrawer({ silent: true });
    closeMenuDrawer({ silent: true });
    closeDrawer();

    if (mobileViewMode === MOBILE_VIEW_MODES.month) return;
    setMobileViewMode(MOBILE_VIEW_MODES.month);
  }

  function handleMobilePrevNav() {
    if (mobileViewMode === MOBILE_VIEW_MODES.week || mobileViewMode === MOBILE_VIEW_MODES.agenda) {
      shiftWeek(-7);
      return;
    }
    if (mobileViewMode === MOBILE_VIEW_MODES.month) {
      shiftMonth(-1);
      return;
    }
    shiftMobileDay(-1);
  }

  function handleMobileNextNav() {
    if (mobileViewMode === MOBILE_VIEW_MODES.week || mobileViewMode === MOBILE_VIEW_MODES.agenda) {
      shiftWeek(7);
      return;
    }
    if (mobileViewMode === MOBILE_VIEW_MODES.month) {
      shiftMonth(1);
      return;
    }
    shiftMobileDay(1);
  }

  function shiftMobileDay(dayDelta) {
    let nextOffset = mobileDayOffset + dayDelta;
    let weekShift = 0;

    while (nextOffset < 0) {
      nextOffset += 7;
      weekShift -= 7;
    }

    while (nextOffset > 6) {
      nextOffset -= 7;
      weekShift += 7;
    }

    mobileDayOffset = nextOffset;

    if (weekShift !== 0) {
      visibleWeekStart = addDays(visibleWeekStart, weekShift);
      render();
      refreshWeather();
      return;
    }

    render();
  }

  function handleMobileViewportChange() {
    mobileDayOffset = clampMobileDayOffset(mobileDayOffset);
    render();
  }

  function handleAgendaButtonClick() {
    closeManageDrawer({ silent: true });
    closeMenuDrawer({ silent: true });
    closeDrawer();

    if (mobileViewMode === MOBILE_VIEW_MODES.agenda) return;
    setMobileViewMode(MOBILE_VIEW_MODES.agenda);
  }

  function handleMobileViewSelectChange() {
    const value = String(elements.mobileViewSelect?.value || "").toLowerCase();

    closeManageDrawer({ silent: true });
    closeMenuDrawer({ silent: true });
    closeDrawer();

    if (value === "today") {
      jumpToToday();
      return;
    }
    if (value === MOBILE_VIEW_MODES.agenda) {
      setMobileViewMode(MOBILE_VIEW_MODES.agenda);
      return;
    }
    if (value === MOBILE_VIEW_MODES.month) {
      setMobileViewMode(MOBILE_VIEW_MODES.month);
      return;
    }
    if (value === MOBILE_VIEW_MODES.week) {
      setMobileViewMode(MOBILE_VIEW_MODES.week);
      return;
    }
    setMobileViewMode(MOBILE_VIEW_MODES.day);
  }

  function setMobileViewMode(mode) {
    const nextMode = mode === MOBILE_VIEW_MODES.agenda
      ? MOBILE_VIEW_MODES.agenda
      : (mode === MOBILE_VIEW_MODES.month
        ? MOBILE_VIEW_MODES.month
        : (mode === MOBILE_VIEW_MODES.week ? MOBILE_VIEW_MODES.week : MOBILE_VIEW_MODES.day));
    if (mobileViewMode === nextMode) return;

    if (nextMode !== MOBILE_VIEW_MODES.agenda) {
      lastScheduleViewMode = nextMode;
    }

    if (nextMode === MOBILE_VIEW_MODES.month) {
      const seed = getSelectedMobileDay();
      visibleMonthStart = getStartOfMonth(seed);
      monthSelectedDateKey = formatDateKey(seed);
    }

    mobileViewMode = nextMode;
    writeMobileViewMode(mobileViewMode);
    render();
  }

  function syncMobileLayoutState() {
    document.body.classList.toggle(
      "is-month-view",
      mobileViewMode === MOBILE_VIEW_MODES.month
    );
    document.body.classList.toggle(
      "is-week-view",
      mobileViewMode === MOBILE_VIEW_MODES.week
    );
    document.body.classList.toggle(
      "is-day-view",
      mobileViewMode === MOBILE_VIEW_MODES.day
    );
    document.body.classList.toggle(
      "is-agenda-view",
      mobileViewMode === MOBILE_VIEW_MODES.agenda
    );
    document.body.classList.toggle(
      "is-mobile-week-view",
      isMobileLayout() && mobileViewMode === MOBILE_VIEW_MODES.week
    );
    document.body.classList.toggle(
      "is-mobile-agenda-view",
      isMobileLayout() && mobileViewMode === MOBILE_VIEW_MODES.agenda
    );
    document.body.classList.toggle(
      "is-mobile-day-view",
      isMobileLayout() && mobileViewMode === MOBILE_VIEW_MODES.day
    );
  }

  function attachMobileSwipeNavigation() {
    const swipeTargets = [elements.mobileDayBar, elements.calendarGrid].filter(Boolean);
    if (!swipeTargets.length) return;

    const supportsPointer = typeof window.PointerEvent === "function";
    const supportsTouchEvents = ("ontouchstart" in window) || (navigator.maxTouchPoints > 0);

    const shouldIgnoreTarget = (target) => Boolean(target?.closest?.("a, input, select, textarea, label"));

    const SWIPE_DISTANCE = 24;
    const SWIPE_DISTANCE_QUICK = 16;
    const SWIPE_QUICK_MS = 220;
    const HORIZONTAL_RATIO = 1.05;
    const HORIZONTAL_RATIO_QUICK = 1.2;
    const LOCK_DEADZONE = 8;
    const SCROLL_SUPPRESS_THRESHOLD = 10;

    const attachToTarget = (target) => {
      let startX = 0;
      let startY = 0;
      let lastX = 0;
      let lastY = 0;
      let startedAt = 0;
      let lockedAxis = null;
      let committed = false;
      let activePointerId = null;

      const reset = () => {
        startX = 0;
        startY = 0;
        lastX = 0;
        lastY = 0;
        startedAt = 0;
        lockedAxis = null;
        committed = false;
        activePointerId = null;
      };

      const tryCommitSwipe = (clientX, clientY, { forceQuick = false } = {}) => {
        if (committed) return false;
        if (!isMobileLayout() || (mobileViewMode !== MOBILE_VIEW_MODES.day && mobileViewMode !== MOBILE_VIEW_MODES.week)) return false;
        if (!startedAt) return false;

        const dx = clientX - startX;
        const dy = clientY - startY;
        const absX = Math.abs(dx);
        const absY = Math.abs(dy);
        const elapsed = Date.now() - startedAt;

        const ratio = forceQuick ? HORIZONTAL_RATIO_QUICK : HORIZONTAL_RATIO;
        const distanceThreshold = forceQuick ? SWIPE_DISTANCE_QUICK : SWIPE_DISTANCE;
        if (absX < distanceThreshold) return false;
        if (absX < absY * ratio) return false;

        // Avoid accidental "micro" swipes if the user is slowly panning.
        if (!forceQuick && elapsed > 900) return false;

        committed = true;
        lastSwipeAt = Date.now();
        shiftMobileDay(dx < 0 ? 1 : -1);
        return true;
      };

      const onStart = (clientX, clientY) => {
        startX = clientX;
        startY = clientY;
        lastX = clientX;
        lastY = clientY;
        startedAt = Date.now();
        lockedAxis = null;
        committed = false;
      };

      const onMove = (clientX, clientY, event) => {
        if (!startedAt || committed) return;
        lastX = clientX;
        lastY = clientY;

        const dx = lastX - startX;
        const dy = lastY - startY;
        const absX = Math.abs(dx);
        const absY = Math.abs(dy);

        if (!lockedAxis) {
          if (absX < LOCK_DEADZONE && absY < LOCK_DEADZONE) return;
          if (absX >= SCROLL_SUPPRESS_THRESHOLD && absX > absY) lockedAxis = "x";
          else if (absY >= SCROLL_SUPPRESS_THRESHOLD && absY > absX) lockedAxis = "y";
          else return;
        }

        if (lockedAxis !== "x") return;

        // iOS Safari note: calling `preventDefault()` on early `touchmove` can suppress the
        // synthetic click, which makes taps on time slots feel intermittently "frozen".
        // Only suppress scrolling once the gesture clearly looks like an intentional swipe.
        if (absX >= SWIPE_DISTANCE_QUICK && event?.cancelable) {
          event.preventDefault();
        }

        // Commit as soon as the user crosses the swipe threshold.
        if (absX >= SWIPE_DISTANCE) {
          tryCommitSwipe(lastX, lastY);
          return;
        }

        const elapsed = Date.now() - startedAt;
        if (elapsed <= SWIPE_QUICK_MS) {
          tryCommitSwipe(lastX, lastY, { forceQuick: true });
        }
      };

      const onEnd = (clientX, clientY) => {
        if (!startedAt) return;
        const elapsed = Date.now() - startedAt;
        if (!committed && elapsed <= SWIPE_QUICK_MS) {
          tryCommitSwipe(clientX, clientY, { forceQuick: true });
        }
        if (!committed) {
          tryCommitSwipe(clientX, clientY);
        }
        reset();
      };

      const onCancel = () => {
        reset();
      };

      if (supportsTouchEvents) {
        target.addEventListener("touchstart", (event) => {
          if (!isMobileLayout() || (mobileViewMode !== MOBILE_VIEW_MODES.day && mobileViewMode !== MOBILE_VIEW_MODES.week)) return;
          const touch = event.changedTouches?.[0];
          if (!touch) return;
          if (shouldIgnoreTarget(event.target)) return;
          onStart(touch.clientX, touch.clientY);
        }, { passive: true });

        target.addEventListener("touchmove", (event) => {
          const touch = event.changedTouches?.[0];
          if (!touch) return;
          if (shouldIgnoreTarget(event.target)) return;
          onMove(touch.clientX, touch.clientY, event);
        }, { passive: false });

        target.addEventListener("touchend", (event) => {
          const touch = event.changedTouches?.[0];
          if (!touch) return;
          if (shouldIgnoreTarget(event.target)) return;
          onEnd(touch.clientX, touch.clientY);
        }, { passive: true });

        target.addEventListener("touchcancel", onCancel, { passive: true });
        return;
      }

      if (!supportsPointer) return;

      target.addEventListener("pointerdown", (event) => {
        if (!isMobileLayout() || (mobileViewMode !== MOBILE_VIEW_MODES.day && mobileViewMode !== MOBILE_VIEW_MODES.week)) return;
        if (event.pointerType !== "touch") return;
        if (shouldIgnoreTarget(event.target)) return;
        activePointerId = event.pointerId;
        try {
          target.setPointerCapture(event.pointerId);
        } catch {}
        onStart(event.clientX, event.clientY);
      }, { passive: true });

      target.addEventListener("pointermove", (event) => {
        if (event.pointerType !== "touch") return;
        if (activePointerId !== null && event.pointerId !== activePointerId) return;
        if (shouldIgnoreTarget(event.target)) return;
        onMove(event.clientX, event.clientY, event);
      }, { passive: true });

      target.addEventListener("pointerup", (event) => {
        if (event.pointerType !== "touch") return;
        if (activePointerId !== null && event.pointerId !== activePointerId) return;
        if (shouldIgnoreTarget(event.target)) return;
        onEnd(event.clientX, event.clientY);
      }, { passive: true });

      target.addEventListener("pointercancel", onCancel, { passive: true });
    };

    swipeTargets.forEach(attachToTarget);
  }

  function handleVisibilityChange() {
    autoBackupEnabled = readAutoBackupEnabled();
    if (document.visibilityState === "hidden") {
      if (scheduledAutosaveTimeoutId) {
        window.clearTimeout(scheduledAutosaveTimeoutId);
        scheduledAutosaveTimeoutId = null;
      }
      // Don't force a backup on every tab/app switch (mobile triggers this a lot).
      // Respect the minimum interval + signature checks to avoid ballooning storage.
      runAutoBackup({ kind: "change" });
      return;
    }
    if (document.visibilityState !== "visible") return;
    runDueScheduledAutosaves();
    scheduleNextScheduledAutosave();
    renderSetupSummary();
    syncWeatherCityFromStorage();
    updateNowIndicator();
  }

  function syncWeatherCityFromStorage() {
    const storedCity = readWeatherCity();
    if (storedCity === weatherState.city) return;
    weatherState = { ...weatherState, city: storedCity };
    scheduleAutoBackup();
    renderMobileDayBar();
    refreshWeather();
  }

  function handleSportsSync() {
    sports = readSports();
    renderSports();
    renderCustomers();
    renderCalendar();
  }

  function handleCloudApplied() {
    customers = readCustomers();
    sports = readSports();
    tasks = readTasks();
    appointments = readAppointments();
    selectedCustomerId = readSelectedCustomerId();
    leftPanelMode = readLeftPanelMode();
    mobileViewMode = readMobileViewMode();
    lastScheduleViewMode = mobileViewMode === MOBILE_VIEW_MODES.agenda ? MOBILE_VIEW_MODES.week : mobileViewMode;
    autoBackupEnabled = DISABLE_AUTOSAVE || IS_SAMPLE_MODE ? false : readAutoBackupEnabled();

    try {
      window.CalApptBilling?.ensureMigrationFromAppointments();
      appointments = readAppointments();
	    } catch {}

	    syncWeatherCityFromStorage();
	    if (document.body?.classList?.contains?.("is-drawer-open")) {
	      pendingCloudAppliedRender = true;
	      return;
	    }
	    render();
	  }

  function formatBookingPreviewLine(preview) {
    const entry = preview && typeof preview === "object" ? preview : {};
    const name = String(entry.clientName || entry.client_name || "").trim();
    const dateKey = String(entry.dateKey || entry.date_key || "").trim();
    const startMinutes = Number(entry.startMinutes ?? entry.start_minutes);
    const endMinutes = Number(entry.endMinutes ?? entry.end_minutes);

    const day = dateKey ? parseDateKey(dateKey) : null;
    const dayLabel = day ? `${formatWeekday(day)} ${formatMonthDay(day)}` : dateKey;
    const timeLabel = Number.isFinite(startMinutes)
      ? `${formatMinutes(startMinutes)}${Number.isFinite(endMinutes) ? `-${formatMinutes(endMinutes)}` : ""}`
      : "";

    return [name, dayLabel, timeLabel].filter((part) => String(part || "").trim()).join(" · ");
  }

  function handleBookingImported(event) {
    const detail = event && typeof event === "object" ? event.detail : null;
    const count = Number(detail?.count);
    if (!Number.isFinite(count) || count <= 0) return;

    const preview = Array.isArray(detail?.preview) ? detail.preview : [];
    const line = preview.length ? formatBookingPreviewLine(preview[0]) : "";
    const message = count === 1
      ? `New booking added${line ? `: ${line}` : "."}`
      : `New bookings added (${count})${line ? `: ${line}` : "."}`;

    showBookingToast(message);
  }

  function handleSportsStorageSync(event) {
    if (event.key && event.key !== STORAGE_KEYS.sports) return;
    handleSportsSync();
  }

  function clearDropTargets() {
    Array.from(document.querySelectorAll(".time-slot.is-drop-target")).forEach((slot) => {
      slot.classList.remove("is-drop-target");
    });
  }

  function lockBodyScroll() {
    if (document.body.classList.contains("is-drawer-open")) return;

    lockedScrollY = window.scrollY || window.pageYOffset || 0;
    document.documentElement.classList.add("is-drawer-open");
    document.body.classList.add("is-drawer-open");
    document.body.style.position = "fixed";
    document.body.style.top = `-${lockedScrollY}px`;
    document.body.style.left = "0";
    document.body.style.right = "0";
    document.body.style.width = "100%";
  }

  function unlockBodyScroll() {
    if (!document.body.classList.contains("is-drawer-open")) return;

    const restoreScrollY = lockedScrollY || 0;

    document.documentElement.classList.remove("is-drawer-open");
    document.body.classList.remove("is-drawer-open");
    document.body.classList.remove("is-ios-input-focus");
    document.body.style.position = "";
    document.body.style.top = "";
    document.body.style.left = "";
    document.body.style.right = "";
    document.body.style.width = "";

    window.scrollTo(0, restoreScrollY);
    lockedScrollY = 0;

    // iOS Safari can lose hit testing on fixed-position UI after programmatic scroll.
    // Force a tiny reflow to restore click/tap targeting reliability.
    if (isIOSDevice()) {
      const previousPaddingRight = document.documentElement.style.paddingRight;
      document.documentElement.style.paddingRight = "1px";
      window.setTimeout(() => {
        document.documentElement.style.paddingRight = previousPaddingRight;
      }, 0);
      window.setTimeout(() => {
        window.scrollTo(0, restoreScrollY);
      }, 0);
    }
  }

  function populateTimeSelect(select) {
    if (!select) return;
    select.innerHTML = TIME_OPTIONS.map((option) => `
      <option value="${option.minutes}">${escapeHtml(option.label)}</option>
    `).join("");
  }

  function populateSportIconSelect(select) {
    if (!select) return;
    select.innerHTML = SPORT_ICON_CHOICES.map((option) => `
      <option value="${option.value}">${escapeHtml(option.label)}</option>
    `).join("");
  }

  function isDemoDisabled() {
    try {
      const raw = window.localStorage.getItem(DEMO_KEYS.disabled);
      if (raw === null) return true;
      return raw === "true";
    } catch {
      return true;
    }
  }

  function safeSeedLocalStorageJson(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  function buildDemoAppointments(referenceDate = new Date()) {
    const weekStart = getStartOfWeek(referenceDate);
    const specs = [
      {
        customerId: "c5",
        dayOffset: 0,
        startMinutes: 8 * 60,
        endMinutes: 9 * 60,
        court: "Downtown Studio",
        locationMode: "onsite",
        locationAddress: "123 Main St",
        travelMinutes: 10,
        bufferMinutes: 5,
        status: "confirmed",
        note: "New client intake",
        amountCents: 6000,
        isPaid: true
      },
      {
        customerId: "c1",
        dayOffset: 1,
        startMinutes: 9 * 60,
        endMinutes: 10 * 60,
        court: "Client home",
        locationMode: "onsite",
        locationAddress: "Client address (add in Notes)",
        travelMinutes: 15,
        bufferMinutes: 0,
        status: "scheduled",
        note: "Weekly check-in",
        amountCents: 5500,
        isPaid: false
      },
      {
        customerId: "c3",
        dayOffset: 2,
        startMinutes: 11 * 60,
        endMinutes: 12 * 60 + 30,
        court: "Zoom",
        locationMode: "remote",
        locationAddress: "Zoom link (paste here)",
        travelMinutes: 0,
        bufferMinutes: 0,
        status: "completed",
        note: "Planning session",
        amountCents: 7000,
        isPaid: true
      },
      {
        customerId: "c2",
        dayOffset: 3,
        startMinutes: 16 * 60,
        endMinutes: 17 * 60,
        court: "Office",
        locationMode: "onsite",
        locationAddress: "Suite 200",
        travelMinutes: 0,
        bufferMinutes: 10,
        status: "scheduled",
        note: "Service appointment",
        amountCents: 5500,
        isPaid: false
      },
      {
        customerId: "c4",
        dayOffset: 4,
        startMinutes: 18 * 60,
        endMinutes: 19 * 60,
        court: "On-site",
        locationMode: "onsite",
        locationAddress: "",
        travelMinutes: 0,
        bufferMinutes: 0,
        status: "no_show",
        note: "Project walkthrough",
        amountCents: 6500,
        isPaid: false
      },
      {
        customerId: "c6",
        dayOffset: 5,
        startMinutes: 10 * 60,
        endMinutes: 11 * 60,
        court: "Gym",
        locationMode: "onsite",
        locationAddress: "",
        travelMinutes: 0,
        bufferMinutes: 0,
        status: "scheduled",
        note: "Follow-up session",
        amountCents: 6000,
        isPaid: true
      }
    ];

    return specs.map((spec) => ({
      id: createId("appointment"),
      entryType: "customer",
      entryId: spec.customerId,
      entryName: "",
      entryNote: "",
      dateKey: formatDateKey(addDays(weekStart, spec.dayOffset)),
      startMinutes: spec.startMinutes,
      endMinutes: spec.endMinutes,
      court: spec.court,
      locationMode: spec.locationMode,
      locationAddress: spec.locationAddress,
      travelMinutes: spec.travelMinutes,
      bufferMinutes: spec.bufferMinutes,
      status: spec.status,
      note: spec.note,
      amountCents: spec.amountCents,
      isPaid: spec.isPaid
    }));
  }

  function maybeSeedDemoData() {
    if (isDemoDisabled()) return;

    let customersRaw = null;
    try {
      customersRaw = window.localStorage.getItem(STORAGE_KEYS.customers);
    } catch {
      return;
    }

    if (customersRaw !== null) return;

    const seededCustomers = DEFAULT_CUSTOMERS.slice().map(normalizeCustomer);
    const seededSports = DEFAULT_SPORTS.slice().map(normalizeSport);
    const seededAppointments = buildDemoAppointments(new Date()).map(normalizeAppointment).filter(Boolean);

    safeSeedLocalStorageJson(STORAGE_KEYS.customers, seededCustomers);
    safeSeedLocalStorageJson(STORAGE_KEYS.sports, seededSports);
    safeSeedLocalStorageJson(STORAGE_KEYS.appointments, seededAppointments);
    safeSeedLocalStorageJson(STORAGE_KEYS.tasks, []);

    try {
      window.localStorage.setItem(STORAGE_KEYS.leftMode, "customers");
      window.localStorage.setItem(STORAGE_KEYS.selectedCustomerId, seededCustomers[0]?.id || "");
    } catch {}
  }

  function readCustomers() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.customers);
      if (raw === null) return [];
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map(normalizeCustomer) : [];
    } catch {
      return [];
    }
  }

  function readSports() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.sports);
      if (raw === null) {
        if (isDemoDisabled()) return [];
        const seededSports = DEFAULT_SPORTS.slice().map(normalizeSport);
        safeSeedLocalStorageJson(STORAGE_KEYS.sports, seededSports);
        return seededSports;
      }
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map(normalizeSport) : [];
    } catch {
      return [];
    }
  }

  function readAppointments() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.appointments);
      if (raw === null) return [];
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map(normalizeAppointment).filter(Boolean) : [];
    } catch {
      return [];
    }
  }

  function readTasks() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.tasks);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map(normalizeTask) : [];
    } catch {
      return [];
    }
  }

  function readWeatherCity() {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEYS.weatherCity) || "";
      if (stored) return stored;

      // Weather is device-scoped. If a session prefix is active (ex: sample viewer leakage),
      // fall back to the base key so weather doesn't disappear.
      if (STORAGE_PREFIX) {
        const base = window.localStorage.getItem("coach_appointment_calendar_weather_city") || "";
        if (base) return base;
      }

      return "";
    } catch {
      return "";
    }
  }

  function readUserEmail() {
    try {
      return window.localStorage.getItem(STORAGE_KEYS.userEmail) || "";
    } catch {
      return "";
    }
  }

  function readAutoBackupEnabled() {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEYS.autoBackupEnabled);
      if (saved === "false") return false;
      if (saved === "true") return true;
      return true;
    } catch {
      return true;
    }
  }

  function readAutoBackups() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.autoBackups);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function readLeftPanelMode() {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEYS.leftMode);
      return saved === "tasks" ? "tasks" : "customers";
    } catch {
      return "customers";
    }
  }

  function readSelectedCustomerId() {
    try {
      return window.localStorage.getItem(STORAGE_KEYS.selectedCustomerId) || "";
    } catch {
      return "";
    }
  }

  function readMobileViewMode() {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEYS.mobileViewMode);
      if (saved === MOBILE_VIEW_MODES.agenda) return MOBILE_VIEW_MODES.agenda;
      if (saved === MOBILE_VIEW_MODES.month) return MOBILE_VIEW_MODES.month;
      return saved === MOBILE_VIEW_MODES.week ? MOBILE_VIEW_MODES.week : MOBILE_VIEW_MODES.day;
    } catch {
      return MOBILE_VIEW_MODES.day;
    }
  }

  function writeCustomers() {
    if (safeLocalStorageSet(STORAGE_KEYS.customers, JSON.stringify(customers))) {
      scheduleAutoBackup();
    }
  }

  function writeSports() {
    if (safeLocalStorageSet(STORAGE_KEYS.sports, JSON.stringify(sports))) {
      scheduleAutoBackup();
    }
  }

  function writeTasks() {
    if (safeLocalStorageSet(STORAGE_KEYS.tasks, JSON.stringify(tasks))) {
      scheduleAutoBackup();
    }
  }

  function writeAppointments() {
    if (safeLocalStorageSet(STORAGE_KEYS.appointments, JSON.stringify(appointments))) {
      scheduleAutoBackup();
    }
  }

  function writeWeatherCity(city) {
    const nextCity = String(city || "");
    const baseKey = "coach_appointment_calendar_weather_city";

    const wrotePrimary = safeLocalStorageSet(STORAGE_KEYS.weatherCity, nextCity);
    const wroteBase = STORAGE_KEYS.weatherCity === baseKey
      ? false
      : safeLocalStorageSet(baseKey, nextCity);

    if (wrotePrimary || wroteBase) scheduleAutoBackup();
  }

  function writeUserEmail(email) {
    if (safeLocalStorageSet(STORAGE_KEYS.userEmail, email || "")) {
      scheduleAutoBackup();
    }
  }

  function writeAutoBackupEnabled(enabled) {
    safeLocalStorageSet(STORAGE_KEYS.autoBackupEnabled, enabled ? "true" : "false");
  }

  function writeAutoBackups(backups) {
    return safeLocalStorageSet(STORAGE_KEYS.autoBackups, JSON.stringify(backups || []));
  }

  function writeLeftPanelMode(mode) {
    safeLocalStorageSet(STORAGE_KEYS.leftMode, mode);
  }

  function writeSelectedCustomerId(customerId) {
    safeLocalStorageSet(STORAGE_KEYS.selectedCustomerId, customerId || "");
  }

  function writeMobileViewMode(mode) {
    safeLocalStorageSet(STORAGE_KEYS.mobileViewMode, mode);
  }

  function buildTimeOptions(startMinutes, endMinutes, step) {
    const options = [];
    for (let minutes = startMinutes; minutes <= endMinutes; minutes += step) {
      options.push({
        minutes,
        label: formatMinutes(minutes)
      });
    }
    return options;
  }

  function getStartOfWeek(date) {
    const next = new Date(date);
    next.setHours(0, 0, 0, 0);
    const day = next.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    next.setDate(next.getDate() + diff);
    return next;
  }

  function getStartOfMonth(date) {
    const next = new Date(date);
    next.setHours(0, 0, 0, 0);
    next.setDate(1);
    return next;
  }

  function addDays(date, amount) {
    const next = new Date(date);
    next.setDate(next.getDate() + amount);
    return next;
  }

  function addMonths(date, amount) {
    const next = new Date(date);
    const desiredDate = next.getDate();
    next.setDate(1);
    next.setMonth(next.getMonth() + amount);
    const daysInTargetMonth = new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate();
    next.setDate(Math.min(desiredDate, daysInTargetMonth));
    return next;
  }

  function getVisibleCalendarDays() {
    if (mobileViewMode === MOBILE_VIEW_MODES.day) {
      return [getSelectedMobileDay()];
    }

    if (isMobileLayout() && mobileViewMode === MOBILE_VIEW_MODES.week) {
      const startOffset = clampMobileDayOffset(mobileDayOffset);
      return Array.from({ length: 2 }, (_, index) => addDays(visibleWeekStart, startOffset + index));
    }

    return Array.from({ length: 7 }, (_, index) => addDays(visibleWeekStart, index));
  }

  function getSelectedMobileDay() {
    return addDays(visibleWeekStart, clampMobileDayOffset(mobileDayOffset));
  }

  function getInitialMobileDayOffset(weekStart) {
    const today = getStartOfDay(new Date());
    const start = getStartOfDay(weekStart);
    const diff = Math.round((today.getTime() - start.getTime()) / 86400000);
    return diff >= 0 && diff <= 6 ? diff : 0;
  }

  function clampMobileDayOffset(value) {
    return Math.min(Math.max(value, 0), 6);
  }

  function isMobileLayout() {
    return mobileMediaQuery.matches;
  }

  function getStartOfDay(date) {
    const next = new Date(date);
    next.setHours(0, 0, 0, 0);
    return next;
  }

  function formatDateKey(date) {
    const year = date.getFullYear();
    const month = `${date.getMonth() + 1}`.padStart(2, "0");
    const day = `${date.getDate()}`.padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function parseDateKey(value) {
    if (!value) return null;
    const [year, month, day] = value.split("-").map(Number);
    if (!year || !month || !day) return null;
    return new Date(year, month - 1, day);
  }

  function getNowMinutesOfDay(now) {
    return now.getHours() * 60 + now.getMinutes();
  }

  function isAppointmentPast(appointment, now = new Date()) {
    const dateKey = String(appointment?.dateKey || "");
    if (!dateKey) return false;
    const todayKey = formatDateKey(now);
    if (dateKey < todayKey) return true;
    if (dateKey > todayKey) return false;
    const endMinutes = Number(appointment?.endMinutes);
    if (!Number.isFinite(endMinutes)) return false;
    return endMinutes <= getNowMinutesOfDay(now);
  }

  function formatWeekday(date) {
    return date.toLocaleDateString(undefined, { weekday: "short" });
  }

  function formatMonthDay(date) {
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }

  function formatMonthYear(date) {
    return date.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  }

  function formatVisibleMonthRange(start, end) {
    const sameMonth = start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth();
    if (sameMonth) {
      return start.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    }

    const sameYear = start.getFullYear() === end.getFullYear();
    if (sameYear) {
      return `${start.toLocaleDateString(undefined, { month: "short" })} - ${end.toLocaleDateString(undefined, { month: "short", year: "numeric" })}`;
    }

    return `${start.toLocaleDateString(undefined, { month: "short", year: "numeric" })} - ${end.toLocaleDateString(undefined, { month: "short", year: "numeric" })}`;
  }

  function formatMinutes(minutes) {
    const hours24 = Math.floor(minutes / 60);
    const mins = minutes % 60;
    const suffix = hours24 >= 12 ? "PM" : "AM";
    const hours12 = hours24 % 12 || 12;
    return `${hours12}:${String(mins).padStart(2, "0")} ${suffix}`;
  }

  function formatMinutesRange(startMinutes, endMinutes) {
    const startHours24 = Math.floor(startMinutes / 60);
    const startMins = startMinutes % 60;
    const endHours24 = Math.floor(endMinutes / 60);
    const endMins = endMinutes % 60;
    const startSuffix = startHours24 >= 12 ? "PM" : "AM";
    const endSuffix = endHours24 >= 12 ? "PM" : "AM";
    const startHours12 = startHours24 % 12 || 12;
    const endHours12 = endHours24 % 12 || 12;

    if (startSuffix === endSuffix) {
      return `${startHours12}:${String(startMins).padStart(2, "0")}-${endHours12}:${String(endMins).padStart(2, "0")} ${endSuffix}`;
    }

    return `${formatMinutes(startMinutes)}-${formatMinutes(endMinutes)}`;
  }

  function isToday(date) {
    return formatDateKey(date) === formatDateKey(new Date());
  }

  function createId(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function clampMinutes(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function buildDateFromMinutes(dateKey, minutes) {
    const date = parseDateKey(dateKey);
    if (!date) return new Date();
    date.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
    return date;
  }

  function formatICSDateTime(date) {
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, "0");
    const day = String(date.getUTCDate()).padStart(2, "0");
    const hours = String(date.getUTCHours()).padStart(2, "0");
    const minutes = String(date.getUTCMinutes()).padStart(2, "0");
    const seconds = String(date.getUTCSeconds()).padStart(2, "0");
    return `${year}${month}${day}T${hours}${minutes}${seconds}Z`;
  }

  function escapeICSText(value) {
    return String(value)
      .replaceAll("\\", "\\\\")
      .replaceAll("\n", "\\n")
      .replaceAll(",", "\\,")
      .replaceAll(";", "\\;");
  }

  function downloadTextFile(filename, contents, mimeType) {
    const blob = new Blob([contents], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function valueOf(element) {
    return element?.value?.trim?.() || "";
  }

  function parseAmountToCents(value) {
    const raw = String(value || "").trim();
    if (!raw) return 0;
    const normalized = raw.replace(/[^0-9.-]/g, "");
    const number = Number(normalized);
    if (!Number.isFinite(number) || number <= 0) return 0;
    return Math.round(number * 100);
  }

  function formatCentsForInput(cents) {
    const amountCents = Number(cents);
    if (!Number.isFinite(amountCents) || amountCents <= 0) return "";
    return (amountCents / 100).toFixed(2);
  }

  function safeLocalStorageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
      return true;
    } catch (error) {
      if (!storageRecoveryAttempted && isQuotaError(error)) {
        storageRecoveryAttempted = true;
        tryRecoverStorageQuota();
        try {
          window.localStorage.setItem(key, value);
          return true;
        } catch {}
      }

      if (!storageErrorShown) {
        storageErrorShown = true;
        showStorageErrorToast();
      }
      return false;
    }
  }

  function isQuotaError(error) {
    const name = String(error?.name || "");
    const message = String(error?.message || "");
    const code = Number(error?.code || 0);
    if (name === "QuotaExceededError" || name === "NS_ERROR_DOM_QUOTA_REACHED") return true;
    if (code === 22) return true;
    if (message.toLowerCase().includes("quota")) return true;
    return false;
  }

  function tryRecoverStorageQuota() {
    // Free space by pruning autosave history (which can grow large).
    // This is safe: autosaves are optional; primary data remains untouched.
    pruneAutosavesForPrefix(STORAGE_PREFIX);
    if (STORAGE_PREFIX) pruneAutosavesForPrefix("");
    pruneAutosavesForAllPrefixes();
    pruneStaleSampleData();
    pruneOversizedBrandingLogo();
    pruneOversizedSportIcons();
  }

  function pruneAutosavesForPrefix(prefix) {
    const safePrefix = String(prefix || "");
    const autoBackupsKey = `${safePrefix}coach_appointment_calendar_auto_backups`;
    const scheduledKey = `${safePrefix}coach_appointment_calendar_scheduled_autosave_state`;
    const lastDailyKey = `${safePrefix}coach_appointment_calendar_last_daily_autosave_date`;

    try { window.localStorage.removeItem(scheduledKey); } catch {}
    try { window.localStorage.removeItem(lastDailyKey); } catch {}

    // Clearing autosaves is the most reliable way to recover from quota issues.
    // (Autosaves can embed large branding blobs from previous versions.)
    try { window.localStorage.removeItem(autoBackupsKey); } catch {}
  }

  function pruneAutosavesForAllPrefixes() {
    try {
      const storage = window.localStorage;
      const keysToRemove = [];
      const suffixes = [
        "coach_appointment_calendar_auto_backups",
        "coach_appointment_calendar_scheduled_autosave_state",
        "coach_appointment_calendar_last_daily_autosave_date"
      ];

      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (!key || typeof key !== "string") continue;
        if (suffixes.some((suffix) => key.endsWith(suffix))) {
          keysToRemove.push(key);
        }
      }

      keysToRemove.forEach((key) => {
        try { storage.removeItem(key); } catch {}
      });
    } catch {}
  }

  function pruneStaleSampleData() {
    // Samples should never block the real app. If sample presets have been seeded previously,
    // they can take up space on the same origin (127.0.0.1 / calappt.com). When we hit quota,
    // remove old sample datasets (but ONLY those explicitly marked as "sample seeded").
    if (IS_SAMPLE_MODE) return;

    try {
      const storage = window.localStorage;
      const marker = "coach_appointment_calendar_sample_seeded_";
      const samplePrefixes = new Set();

      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (!key || typeof key !== "string") continue;
        const index = key.indexOf(marker);
        if (index === -1) continue;
        samplePrefixes.add(key.slice(0, index));
      }

      if (!samplePrefixes.size) return;

      const baseKeys = [
        "coach_appointment_calendar_customers",
        "coach_appointment_calendar_sports",
        "coach_appointment_calendar_tasks",
        "coach_appointment_calendar_appointments",
        "coach_appointment_calendar_selected_customer_id",
        "coach_appointment_calendar_mobile_view_mode",
        "coach_appointment_calendar_left_mode",
        "coach_appointment_calendar_weather_city",
        "coach_appointment_calendar_user_email",
        "coach_appointment_calendar_business_template",
        "coach_appointment_calendar_business_template_nudge_dismissed",
        "coach_appointment_calendar_business_template_custom_templates"
      ];

      samplePrefixes.forEach((prefix) => {
        baseKeys.forEach((baseKey) => {
          try { storage.removeItem(`${prefix}${baseKey}`); } catch {}
        });

        const keysToRemove = [];
        for (let i = 0; i < storage.length; i += 1) {
          const key = storage.key(i);
          if (!key || typeof key !== "string") continue;
          if (key.startsWith(prefix) && key.includes(marker)) {
            keysToRemove.push(key);
          }
        }
        keysToRemove.forEach((key) => {
          try { storage.removeItem(key); } catch {}
        });

        // Also clear autosaves for this sample prefix if any remain.
        pruneAutosavesForPrefix(prefix);
      });
    } catch {}
  }

  function showStorageErrorToast() {
    // Avoid blocking alerts (alerts can get stuck in loops when multiple writes happen).
    // Show a small dismissible toast instead.
    try {
      if (window.sessionStorage.getItem("calappt_storage_error_toast_shown") === "1") return;
      window.sessionStorage.setItem("calappt_storage_error_toast_shown", "1");
    } catch {}

    try {
      if (!document?.body) return;
      if (document.getElementById("calapptStorageErrorToast")) return;

      const toast = document.createElement("div");
      toast.id = "calapptStorageErrorToast";
      toast.setAttribute("role", "status");
      toast.innerHTML = `
        <div class="calappt-toast-body">
          <strong>Storage issue:</strong> This device’s browser storage is full or blocked, so some changes may not save.
          <span class="calappt-toast-actions">
            <a class="calappt-toast-link" href="admin.html">Open Admin</a>
            <a class="calappt-toast-link" href="backups.html">Backups</a>
            <button class="calappt-toast-close" type="button" aria-label="Dismiss">✕</button>
          </span>
        </div>
      `;

      const style = document.createElement("style");
      style.textContent = `
        #calapptStorageErrorToast {
          position: fixed;
          left: 16px;
          right: 16px;
          bottom: 16px;
          z-index: 99999;
          pointer-events: none;
          font-family: inherit;
        }
        #calapptStorageErrorToast .calappt-toast-body {
          pointer-events: auto;
          display: flex;
          gap: 12px;
          align-items: center;
          justify-content: space-between;
          background: rgba(255, 245, 210, 0.98);
          border: 1px solid rgba(240, 200, 0, 0.55);
          color: #1f2a44;
          padding: 12px 12px;
          border-radius: 12px;
          box-shadow: 0 10px 30px rgba(15, 23, 42, 0.18);
        }
        #calapptStorageErrorToast .calappt-toast-actions {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          flex-shrink: 0;
          white-space: nowrap;
        }
        #calapptStorageErrorToast .calappt-toast-link {
          color: #0b57d0;
          text-decoration: none;
          font-weight: 600;
        }
        #calapptStorageErrorToast .calappt-toast-link:hover {
          text-decoration: underline;
        }
        #calapptStorageErrorToast .calappt-toast-close {
          border: 0;
          background: transparent;
          cursor: pointer;
          font-size: 16px;
          line-height: 1;
          color: #1f2a44;
          padding: 6px 6px;
          border-radius: 10px;
        }
        #calapptStorageErrorToast .calappt-toast-close:hover {
          background: rgba(15, 23, 42, 0.06);
        }
        @media (min-width: 900px) {
          #calapptStorageErrorToast {
            left: 24px;
            right: auto;
            width: min(860px, calc(100vw - 48px));
          }
        }
      `;

      document.head.appendChild(style);
      document.body.appendChild(toast);

      const closeBtn = toast.querySelector(".calappt-toast-close");
      closeBtn?.addEventListener("click", () => {
        toast.remove();
        style.remove();
      });
    } catch {}
  }

  function showBookingToast(message) {
    const text = String(message || "").trim();
    if (!text) return;

    try {
      if (!document?.body) return;

      const existing = document.getElementById("calapptBookingToast");
      let toast = existing;

      const styleId = "calapptBookingToastStyle";
      if (!document.getElementById(styleId)) {
        const style = document.createElement("style");
        style.id = styleId;
        style.textContent = `
          #calapptBookingToast {
            position: fixed;
            left: 16px;
            right: 16px;
            bottom: 16px;
            z-index: 99999;
            pointer-events: none;
            font-family: inherit;
          }
          #calapptBookingToast .calappt-toast-body {
            pointer-events: auto;
            display: flex;
            gap: 12px;
            align-items: center;
            justify-content: space-between;
            background: rgba(220, 252, 231, 0.98);
            border: 1px solid rgba(34, 197, 94, 0.28);
            color: #063b1f;
            padding: 12px 12px;
            border-radius: 12px;
            box-shadow: 0 10px 30px rgba(15, 23, 42, 0.18);
          }
          #calapptBookingToast .calappt-toast-message {
            flex: 1 1 auto;
            min-width: 0;
          }
          #calapptBookingToast .calappt-toast-actions {
            display: inline-flex;
            align-items: center;
            gap: 10px;
            flex-shrink: 0;
            white-space: nowrap;
          }
          #calapptBookingToast .calappt-toast-link {
            color: #0b57d0;
            text-decoration: none;
            font-weight: 700;
          }
          #calapptBookingToast .calappt-toast-link:hover {
            text-decoration: underline;
          }
          #calapptBookingToast .calappt-toast-close {
            border: 0;
            background: transparent;
            cursor: pointer;
            font-size: 16px;
            line-height: 1;
            color: #063b1f;
            padding: 6px 6px;
            border-radius: 10px;
          }
          #calapptBookingToast .calappt-toast-close:hover {
            background: rgba(6, 59, 31, 0.08);
          }
          @media (min-width: 900px) {
            #calapptBookingToast {
              left: 24px;
              right: auto;
              width: min(860px, calc(100vw - 48px));
            }
          }
        `;
        document.head.appendChild(style);
      }

      if (!toast) {
        toast = document.createElement("div");
        toast.id = "calapptBookingToast";
        toast.setAttribute("role", "status");
        toast.innerHTML = `
          <div class="calappt-toast-body">
            <strong>Booking:</strong>
            <span class="calappt-toast-message"></span>
            <span class="calappt-toast-actions">
              <a class="calappt-toast-link" href="index.html">Calendar</a>
              <a class="calappt-toast-link" href="customers.html">Customers</a>
              <button class="calappt-toast-close" type="button" aria-label="Dismiss">✕</button>
            </span>
          </div>
        `;
        document.body.appendChild(toast);

        const closeBtn = toast.querySelector(".calappt-toast-close");
        closeBtn?.addEventListener("click", () => {
          toast.remove();
        });
      }

      const messageEl = toast.querySelector(".calappt-toast-message");
      if (messageEl) messageEl.textContent = text;

      const dismissKey = "__calapptDismissTimeout";
      if (toast[dismissKey]) {
        try { window.clearTimeout(toast[dismissKey]); } catch {}
      }
      toast[dismissKey] = window.setTimeout(() => {
        try { toast.remove(); } catch {}
      }, 12_000);
    } catch {}
  }

  function pruneOversizedBrandingLogo() {
    try {
      const key = String(window.CalApptBranding?.STORAGE_KEY || "coach_appointment_calendar_branding_settings");
      const raw = window.localStorage.getItem(key);
      if (!raw || typeof raw !== "string") return;

      // If the stored JSON is enormous, it's almost always a very large base64 logo.
      if (raw.length < 220000) return; // ~220 KB

      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return;
      const logo = String(parsed.logoDataUrl || parsed.logo || "");
      if (!logo) return;

      // Remove the large logo to free space; keep other branding fields.
      const next = { ...parsed, logoDataUrl: "" };
      try { window.localStorage.removeItem(key); } catch {}
      try { window.localStorage.setItem(key, JSON.stringify(next)); } catch {}
    } catch {}
  }

  function pruneOversizedSportIcons() {
    // Users can upload custom sport icons as data URLs; if those are large, they can fill storage.
    try {
      const raw = window.localStorage.getItem(STORAGE_KEYS.sports);
      if (!raw || typeof raw !== "string") return;
      if (raw.length < 220000) return;

      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      const next = parsed.map((sport) => {
        if (!sport || typeof sport !== "object") return sport;
        const icon = String(sport.customIconData || "");
        if (!icon.startsWith("data:image/")) return sport;
        if (icon.length < 90000) return sport;
        return { ...sport, customIconData: "" };
      });

      try { window.localStorage.setItem(STORAGE_KEYS.sports, JSON.stringify(next)); } catch {}
    } catch {}
  }

  function sanitizePhoneForSms(value) {
    return String(value || "").trim().replace(/[^\d+.-]/g, "");
  }

  function escapeHtml(value) {
    return String(value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function splitNameForSurnameSort(value) {
    const name = String(value || "").trim();
    const sentinel = "\uffff";
    if (!name) {
      return { surname: sentinel, given: sentinel, full: sentinel };
    }

    const commaIndex = name.indexOf(",");
    if (commaIndex !== -1) {
      const surname = name.slice(0, commaIndex).trim() || sentinel;
      const given = name.slice(commaIndex + 1).trim() || sentinel;
      return { surname, given, full: name };
    }

    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length <= 1) {
      return { surname: parts[0] || sentinel, given: sentinel, full: name };
    }

    const surname = parts[parts.length - 1] || sentinel;
    const given = parts.slice(0, -1).join(" ").trim() || sentinel;
    return { surname, given, full: name };
  }

  function formatNameSurnameFirst(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";

    const sentinel = "\uffff";
    const parsed = splitNameForSurnameSort(raw);
    if (!parsed || parsed.full === sentinel) return raw;
    if (!parsed.given || parsed.given === sentinel) return raw;

    if (String(parsed.surname || "").trim().toLowerCase() === "customer") return raw;

    return `${parsed.surname}, ${parsed.given}`;
  }

  function compareNamesBySurname(leftName, rightName) {
    const left = splitNameForSurnameSort(leftName);
    const right = splitNameForSurnameSort(rightName);

    const surnameCompare = String(left.surname).localeCompare(String(right.surname), undefined, { sensitivity: "base" });
    if (surnameCompare) return surnameCompare;

    const givenCompare = String(left.given).localeCompare(String(right.given), undefined, { sensitivity: "base" });
    if (givenCompare) return givenCompare;

    return String(left.full).localeCompare(String(right.full), undefined, { sensitivity: "base" });
  }

  function compareCustomersBySurname(left, right) {
    const comparison = compareNamesBySurname(left?.name, right?.name);
    if (comparison) return comparison;
    return String(left?.id || "").localeCompare(String(right?.id || ""));
  }

  function getCustomerColor(id) {
    const palette = ["#b5ff3d", "#ffb84d", "#49dcb1", "#6fb8ff", "#f484c4", "#ffd74d"];
    const hash = String(id).split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);
    return palette[hash % palette.length];
  }

  function getSportById(sportId) {
    if (!sportId) return null;
    return sports.find((sport) => sport.id === sportId) || null;
  }

  function getSportIconLabel(iconKey) {
    return SPORT_ICON_CHOICES.find((choice) => choice.value === iconKey)?.label || "Service Type";
  }

  function getValidSportIconKey(iconKey) {
    return SPORT_ICON_CHOICES.some((choice) => choice.value === iconKey)
      ? iconKey
      : SPORT_ICON_CHOICES[0].value;
  }

  function normalizeHexColor(value, fallback) {
    const candidate = String(value || "").trim();
    return /^#[0-9a-fA-F]{6}$/.test(candidate) ? candidate : fallback;
  }

  function normalizeCustomIconData(value) {
    const candidate = String(value || "").trim();
    return candidate.startsWith("data:image/") ? candidate : "";
  }

  function normalizeCustomIconName(value) {
    return String(value || "").trim();
  }

  function normalizeCustomerPhotoUrl(value) {
    const candidate = String(value || "").trim();
    if (!candidate) return "";
    if (candidate.startsWith("data:image/")) return candidate;
    if (/^https?:\/\//i.test(candidate)) return candidate;
    return "";
  }

  function renderSportVisualMarkup(sport) {
    if (sport?.customIconData) {
      return `<img class="sport-custom-icon" src="${escapeHtml(sport.customIconData)}" alt="">`;
    }
    return renderSportIconSvg(sport?.iconKey);
  }

  function renderSportIconSvg(iconKey) {
    const normalized = getValidSportIconKey(iconKey);
    const icons = {
      tennis: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7.25"></circle><path d="M7.4 8.2c2.2 1.1 3.9 3.1 4.8 5.5"></path><path d="M16.6 8.2c-2.2 1.1-3.9 3.1-4.8 5.5"></path></svg>`,
      pickleball: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 6.5h4.8a2 2 0 0 1 2 2v5.1a2 2 0 0 1-2 2H8.5a2 2 0 0 1-2-2V8.5a2 2 0 0 1 2-2Z"></path><path d="M15.3 14.7l2.8 2.8"></path><circle cx="10" cy="9.5" r="0.8" fill="currentColor" stroke="none"></circle><circle cx="12.8" cy="9.5" r="0.8" fill="currentColor" stroke="none"></circle><circle cx="10" cy="12.3" r="0.8" fill="currentColor" stroke="none"></circle></svg>`,
      soccer: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7.4"></circle><path d="m12 8.1 2.4 1.7-.9 2.8h-3l-.9-2.8L12 8.1Z"></path><path d="m9.5 15 2.5-1.8 2.5 1.8"></path><path d="M7.5 10.4 9.4 9"></path><path d="M16.5 10.4 14.6 9"></path></svg>`,
      basketball: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7.5"></circle><path d="M12 4.5c1.8 2.4 2.8 4.9 2.8 7.5S13.8 17.1 12 19.5"></path><path d="M12 4.5c-1.8 2.4-2.8 4.9-2.8 7.5s1 5.1 2.8 7.5"></path><path d="M4.8 9.4c2.2.8 4.6 1.1 7.2 1.1s5-.3 7.2-1.1"></path><path d="M4.8 14.6c2.2-.8 4.6-1.1 7.2-1.1s5 .3 7.2 1.1"></path></svg>`,
      baseball: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7.4"></circle><path d="M8.6 7.6c1.5 1.5 2.4 3.4 2.4 5.4s-.9 3.9-2.4 5.4"></path><path d="M15.4 7.6c-1.5 1.5-2.4 3.4-2.4 5.4s.9 3.9 2.4 5.4"></path><path d="m8 9.1 1.1.9"></path><path d="m7.4 11 1.3.8"></path><path d="m16 9.1-1.1.9"></path><path d="m16.6 11-1.3.8"></path></svg>`,
      hockey: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 6.5 8 15.8"></path><path d="M14.2 6.5 12.7 15.8"></path><path d="M7.2 16h8.6c.9 0 1.6.7 1.6 1.6v.4H6.1v-.4c0-.9.7-1.6 1.1-1.6Z"></path><path d="m16.7 7.5 1.7 2.1"></path></svg>`,
      swim: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><circle cx="8.2" cy="8.2" r="2"></circle><path d="m10.5 10.2 2.6 1.3 1.4 2.4"></path><path d="M4.5 16c1 .7 2 .7 3 0s2-.7 3 0 2 .7 3 0 2-.7 3 0 2 .7 3 0"></path><path d="M5.4 12.6 8 11l2.2 1.1"></path></svg>`,
      fitness: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 10.5h2.2v3H4.5z"></path><path d="M17.3 10.5h2.2v3h-2.2z"></path><path d="M6.7 11.2h2.2v1.6H6.7z"></path><path d="M15.1 11.2h2.2v1.6h-2.2z"></path><path d="M8.9 12h6.2"></path><path d="m10 9.2 1 2.8"></path><path d="m14 9.2-1 2.8"></path></svg>`
    };
    return icons[normalized] || icons.tennis;
  }

  function renderWeatherStatus() {
    if (!elements.weatherStatus) return;

    if (weatherState.loading) {
      elements.weatherStatus.textContent = "Loading weather";
      return;
    }

    if (weatherState.error) {
      elements.weatherStatus.textContent = weatherState.error;
      return;
    }

    if (weatherState.label) {
      elements.weatherStatus.textContent = weatherState.label;
      return;
    }

    elements.weatherStatus.textContent = "Weather off";
  }

  function normalizeCustomer(customer) {
    const tagsRaw = Array.isArray(customer?.tags) ? customer.tags : (typeof customer?.tags === "string" ? customer.tags.split(",") : []);
    const tags = tagsRaw
      .map((tag) => String(tag ?? "").trim())
      .filter(Boolean)
      .filter((tag, index, list) => list.findIndex((entry) => entry.toLowerCase() === tag.toLowerCase()) === index);

    const fieldsRaw = Array.isArray(customer?.customFields) ? customer.customFields : [];
    const customFields = fieldsRaw
      .map((field) => ({
        key: String(field?.key ?? "").trim(),
        value: String(field?.value ?? "").trim()
      }))
      .filter((field) => field.key);

    return {
      id: customer.id || createId("customer"),
      name: customer.name || "Unnamed Customer",
      sportId: customer.sportId || "",
      cell: customer.cell || "",
      email: customer.email || "",
      note: customer.note || "",
      photoUrl: normalizeCustomerPhotoUrl(customer.photoUrl),
      tags,
      customFields,
      isSample: Boolean(customer.isSample)
    };
  }

  function normalizeSport(sport) {
    return {
      id: sport.id || createId("sport"),
      name: sport.name || "Unnamed Service Type",
      iconKey: getValidSportIconKey(sport.iconKey),
      color: normalizeHexColor(sport.color, "#49dcb1"),
      customIconData: normalizeCustomIconData(sport.customIconData),
      customIconName: normalizeCustomIconName(sport.customIconName)
    };
  }

  function normalizeTask(task) {
    return {
      id: task.id || createId("task"),
      name: task.name || "Untitled Task",
      note: task.note || ""
    };
  }

  function normalizeAmountCents(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return 0;
    return Math.max(0, Math.round(number));
  }

  function normalizeLocationMode(value) {
    return String(value || "").toLowerCase() === "remote" ? "remote" : "onsite";
  }

  function normalizeAppointmentStatus(value) {
    const normalized = String(value || "").toLowerCase();
    if (normalized === "confirmed") return "confirmed";
    if (normalized === "completed") return "completed";
    if (normalized === "no_show") return "no_show";
    if (normalized === "canceled") return "canceled";
    if (normalized === "refunded") return "refunded";
    return "scheduled";
  }

  function normalizeNonNegativeMinutes(value) {
    const minutes = Number.parseInt(String(value ?? ""), 10);
    if (!Number.isFinite(minutes)) return 0;
    return Math.max(0, Math.round(minutes));
  }

  function normalizeDateKey(value) {
    if (!value) return "";

    if (value instanceof Date && Number.isFinite(value.getTime())) {
      return formatDateKey(value);
    }

    if (typeof value === "number" && Number.isFinite(value)) {
      return formatDateKey(new Date(value));
    }

    const raw = String(value ?? "").trim();
    if (!raw) return "";

    const withoutTime = raw.split(/[T\s]/)[0] || raw;
    const normalizedSeparators = withoutTime.replace(/\//g, "-").trim();
    const parsed = parseDateKey(normalizedSeparators);
    return parsed ? formatDateKey(parsed) : normalizedSeparators;
  }

  function normalizeAppointment(appointment) {
    const dateKey = normalizeDateKey(appointment?.dateKey);
    if (!appointment || !dateKey) return null;

    const entryType = appointment.entryType || "customer";
    const entryId = appointment.entryId || appointment.customerId || "";
    const entryName = appointment.entryName || "";
    const entryNote = appointment.entryNote || "";
    const startMinutes = Number(appointment.startMinutes);
    const endMinutes = Number(appointment.endMinutes);
    const hasSubject = entryId || (entryType === "task" && entryName);
    if (!hasSubject || !Number.isFinite(startMinutes) || !Number.isFinite(endMinutes)) return null;

    return {
      id: appointment.id || createId("appointment"),
      entryType,
      entryId,
      entryName,
      entryNote,
      sportId: String(appointment.sportId || "").trim(),
      dateKey,
      startMinutes,
      endMinutes,
      court: appointment.court || "",
      locationMode: normalizeLocationMode(appointment.locationMode),
      locationAddress: String(appointment.locationAddress || "").trim(),
      travelMinutes: normalizeNonNegativeMinutes(appointment.travelMinutes),
      bufferMinutes: normalizeNonNegativeMinutes(appointment.bufferMinutes),
      status: normalizeAppointmentStatus(appointment.status),
      note: appointment.note || "",
      amountCents: normalizeAmountCents(appointment.amountCents),
      isPaid: Boolean(appointment.isPaid),
      billingDocumentId: String(appointment.billingDocumentId || appointment.billingDocId || appointment.invoiceId || "").trim()
    };
  }

  function setLeftPanelMode(mode) {
    leftPanelMode = mode === "tasks" ? "tasks" : "customers";
    writeLeftPanelMode(leftPanelMode);
    renderLeftPanel();
    renderMobileDayBar();
  }

  function getActiveScheduleSelection() {
    if (leftPanelMode === "tasks") {
      if (selectedTaskId) {
        const selectedTask = tasks.find((task) => task.id === selectedTaskId);
        return selectedTask
          ? { type: "task", id: selectedTaskId, name: selectedTask.name, note: selectedTask.note || "" }
          : null;
      }

      const draftTaskName = valueOf(elements.taskName);
      if (draftTaskName) {
        return { type: "task", id: "", name: draftTaskName, note: "" };
      }

      return null;
    }
    if (!selectedCustomerId) return null;
    const selectedCustomer = customers.find((customer) => customer.id === selectedCustomerId);
    return selectedCustomer
      ? { type: "customer", id: selectedCustomerId, name: selectedCustomer.name, note: selectedCustomer.note || "" }
      : null;
  }

  function parseDraggedSelection(value) {
    if (!value) return null;
    try {
      const parsed = JSON.parse(value);
      if (parsed?.type) {
        return {
          type: parsed.type,
          id: parsed.id || "",
          name: parsed.name || "",
          note: parsed.note || ""
        };
      }
    } catch {}

    const [type, id] = value.split(":");
    if (!type || !id) return null;
    return { type, id, name: "", note: "" };
  }

  function getScheduleSubject(entryType, entryId, fallbackName = "", fallbackNote = "") {
    if (entryType === "task") {
      return tasks.find((entry) => entry.id === entryId)
        || (fallbackName ? { id: entryId || "", name: fallbackName, note: fallbackNote || "" } : null);
    }
    return customers.find((entry) => entry.id === entryId)
      || (fallbackName ? { id: entryId || "", name: fallbackName, note: fallbackNote || "" } : null);
  }

  function getAppointmentEntryMeta(appointment) {
    const subject = getScheduleSubject(appointment.entryType, appointment.entryId, appointment.entryName, appointment.entryNote);
    if (appointment.entryType === "task") {
      return {
        name: subject?.name || "Task",
        note: subject?.note || "",
        color: TASK_COLOR,
        iconMarkup: "",
        iconColor: TASK_COLOR
      };
    }

    return {
      name: subject?.name || "Unknown Customer",
      note: subject?.note || "",
      color: getCustomerColor(appointment.entryId),
      iconMarkup: "",
      iconColor: getCustomerColor(appointment.entryId)
    };
  }

  function hexToRgba(hex, alpha) {
    const normalized = hex.replace("#", "");
    const expanded = normalized.length === 3
      ? normalized.split("").map((char) => char + char).join("")
      : normalized;
    const red = Number.parseInt(expanded.slice(0, 2), 16);
    const green = Number.parseInt(expanded.slice(2, 4), 16);
    const blue = Number.parseInt(expanded.slice(4, 6), 16);
    return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
  }

  async function refreshWeather() {
    const city = weatherState.city;
    if (!city) {
      weatherState = {
        ...weatherState,
        label: "",
        loading: false,
        error: "",
        dailyByDate: {}
      };
      render();
      return;
    }

    weatherState = {
      ...weatherState,
      loading: true,
      error: "",
      label: city,
      dailyByDate: {}
    };
    renderDesktopToolbarWeather();
    renderWeatherStatus();
    renderCalendar();

    try {
      const location = await fetchWeatherLocation(city);
      maybeDefaultTimeZoneFromWeather(location.timezone);
      const dailyByDate = await fetchCalendarWeather(location);
      weatherState = {
        ...weatherState,
        loading: false,
        error: "",
        label: location.label,
        dailyByDate
      };
    } catch (error) {
      const message = String(error?.message || "").trim();
      weatherState = {
        ...weatherState,
        loading: false,
        error: message ? `Weather unavailable (${message})` : "Weather unavailable",
        label: city,
        dailyByDate: {}
      };
    }

    renderDesktopToolbarWeather();
    renderWeatherStatus();
    renderCalendar();
  }

  function maybeDefaultTimeZoneFromWeather(timezone) {
    const tz = String(timezone || "").trim();
    if (!tz || tz === "auto") return;
    if (!BRANDING?.readSettings || !BRANDING?.writeSettings) return;

    try {
      const current = BRANDING.readSettings();
      const existing = String(current?.timeZone || "").trim();
      if (existing) return;
      const result = BRANDING.writeSettings({ ...current, timeZone: tz });
      if (result?.ok) {
        try {
          BRANDING.applyBranding?.(result.settings);
        } catch {}
      }
    } catch {}
  }

  async function fetchWeatherLocation(city) {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error("Failed geocoding lookup");
    }

    const data = await response.json();
    const result = data?.results?.[0];
    if (!result) {
      throw new Error("City not found");
    }

    const region = [result.name, result.admin1, result.country].filter(Boolean).join(", ");
    return {
      latitude: result.latitude,
      longitude: result.longitude,
      timezone: result.timezone || "auto",
      label: region || city
    };
  }

  async function fetchCalendarWeather(location) {
    const pastDays = 92;
    const forecastDays = 16;
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${location.latitude}&longitude=${location.longitude}&timezone=${encodeURIComponent(location.timezone || "auto")}&daily=weather_code,temperature_2m_max,temperature_2m_min&past_days=${pastDays}&forecast_days=${forecastDays}`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error("Failed forecast lookup");
    }

    const data = await response.json();
    const daily = data?.daily;
    if (!daily?.time?.length) {
      throw new Error("No forecast data");
    }

    return daily.time.reduce((accumulator, dateKey, index) => {
      accumulator[dateKey] = {
        weatherCode: daily.weather_code?.[index],
        maxTemp: daily.temperature_2m_max?.[index],
        minTemp: daily.temperature_2m_min?.[index]
      };
      return accumulator;
    }, {});
  }

  function getWeatherIconMarkup(type) {
    const icons = {
      sunny: `
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="5.3" fill="currentColor"></circle>
          <g stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
            <line x1="12" y1="1.8" x2="12" y2="4.8"></line>
            <line x1="12" y1="19.2" x2="12" y2="22.2"></line>
            <line x1="1.8" y1="12" x2="4.8" y2="12"></line>
            <line x1="19.2" y1="12" x2="22.2" y2="12"></line>
            <line x1="4.6" y1="4.6" x2="6.8" y2="6.8"></line>
            <line x1="17.2" y1="17.2" x2="19.4" y2="19.4"></line>
            <line x1="17.2" y1="6.8" x2="19.4" y2="4.6"></line>
            <line x1="4.6" y1="19.4" x2="6.8" y2="17.2"></line>
          </g>
        </svg>
      `,
      mostlyClear: `
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <g opacity="0.98">
            <circle cx="9.2" cy="9.2" r="4.6" fill="currentColor"></circle>
            <g stroke="currentColor" stroke-width="2.0" stroke-linecap="round" opacity="0.95">
              <line x1="9.2" y1="1.9" x2="9.2" y2="4.6"></line>
              <line x1="9.2" y1="13.8" x2="9.2" y2="16.5"></line>
              <line x1="1.9" y1="9.2" x2="4.6" y2="9.2"></line>
              <line x1="13.8" y1="9.2" x2="16.5" y2="9.2"></line>
            </g>
          </g>
          <path d="M8.7 18.4h8.5a3.6 3.6 0 0 0 .15-7.2 5 5 0 0 0-9.4-1.2 3.1 3.1 0 0 0 .75 6Z" fill="currentColor" opacity="0.34"></path>
        </svg>
      `,
      partlyCloudy: `
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <g opacity="0.98">
            <circle cx="7.8" cy="8.2" r="4.2" fill="currentColor"></circle>
            <g stroke="currentColor" stroke-width="1.9" stroke-linecap="round" opacity="0.92">
              <line x1="7.8" y1="2.1" x2="7.8" y2="3.9"></line>
              <line x1="3.7" y1="8.2" x2="5.5" y2="8.2"></line>
              <line x1="10.1" y1="5.9" x2="11.4" y2="4.6"></line>
              <line x1="5.5" y1="5.9" x2="4.2" y2="4.6"></line>
            </g>
          </g>
          <path d="M8.2 18.3h9a3.7 3.7 0 0 0 .15-7.3 5.1 5.1 0 0 0-9.7-1.2A3.3 3.3 0 0 0 8.2 18.3Z" fill="currentColor"></path>
        </svg>
      `,
      cloudy: `
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7.4 18h10a4 4 0 0 0 .2-8 5.2 5.2 0 0 0-9.9-1.4A3.6 3.6 0 0 0 7.4 18Z" fill="currentColor"></path>
        </svg>
      `,
      fog: `
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7.8 13.6h8.8a3.4 3.4 0 0 0 .1-6.8 4.4 4.4 0 0 0-8.5-1.1 3 3 0 0 0-.4 7.9Z" fill="currentColor"></path>
          <g stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.72">
            <line x1="4.5" y1="16.8" x2="19.5" y2="16.8"></line>
            <line x1="6.5" y1="19.5" x2="17.5" y2="19.5"></line>
          </g>
        </svg>
      `,
      drizzle: `
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7.4 13.6h9a3.5 3.5 0 0 0 .2-7 4.5 4.5 0 0 0-8.6-1.1 3.1 3.1 0 0 0-.6 8.1Z" fill="currentColor"></path>
          <g stroke="currentColor" stroke-width="1.6" stroke-linecap="round" opacity="0.85">
            <line x1="9" y1="16.5" x2="8" y2="18.7"></line>
            <line x1="13" y1="16.5" x2="12" y2="18.7"></line>
            <line x1="17" y1="16.5" x2="16" y2="18.7"></line>
          </g>
        </svg>
      `,
      rain: `
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7.2 13.2h9.4a3.7 3.7 0 0 0 .2-7.3 4.8 4.8 0 0 0-9.2-1.2 3.2 3.2 0 0 0-.4 8.5Z" fill="currentColor"></path>
          <g stroke="currentColor" stroke-width="1.9" stroke-linecap="round">
            <line x1="8.8" y1="15.7" x2="7.6" y2="19.2"></line>
            <line x1="12.8" y1="15.7" x2="11.6" y2="19.6"></line>
            <line x1="16.8" y1="15.7" x2="15.6" y2="19.2"></line>
          </g>
        </svg>
      `,
      snow: `
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7.2 13.2h9.4a3.7 3.7 0 0 0 .2-7.3 4.8 4.8 0 0 0-9.2-1.2 3.2 3.2 0 0 0-.4 8.5Z" fill="currentColor"></path>
          <g stroke="currentColor" stroke-width="1.4" stroke-linecap="round">
            <line x1="9" y1="16.5" x2="9" y2="19.5"></line>
            <line x1="7.6" y1="18" x2="10.4" y2="18"></line>
            <line x1="8" y1="17" x2="10" y2="19"></line>
            <line x1="10" y1="17" x2="8" y2="19"></line>
            <line x1="15" y1="16.5" x2="15" y2="19.5"></line>
            <line x1="13.6" y1="18" x2="16.4" y2="18"></line>
            <line x1="14" y1="17" x2="16" y2="19"></line>
            <line x1="16" y1="17" x2="14" y2="19"></line>
          </g>
        </svg>
      `,
      storm: `
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7.2 13h9.5a3.7 3.7 0 0 0 .1-7.4 4.8 4.8 0 0 0-9.2-1.1A3.2 3.2 0 0 0 7.2 13Z" fill="currentColor"></path>
          <path d="M11 14.3h3l-1.4 2.9h2.1L11.9 22l.9-3h-2.1Z" fill="currentColor"></path>
        </svg>
      `,
      neutral: `
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="3.2" fill="currentColor"></circle>
        </svg>
      `
    };

    return icons[type] || icons.neutral;
  }

  function getWeatherVisual(code) {
    if ([0].includes(code)) return { icon: getWeatherIconMarkup("sunny"), className: "is-sunny" };
    if ([1].includes(code)) return { icon: getWeatherIconMarkup("mostlyClear"), className: "is-mostly-clear" };
    if ([2].includes(code)) return { icon: getWeatherIconMarkup("partlyCloudy"), className: "is-partly-cloudy" };
    if ([3].includes(code)) return { icon: getWeatherIconMarkup("cloudy"), className: "is-cloudy" };
    if ([45, 48].includes(code)) return { icon: getWeatherIconMarkup("fog"), className: "is-fog" };
    if ([51, 53, 55, 56, 57].includes(code)) return { icon: getWeatherIconMarkup("drizzle"), className: "is-drizzle" };
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { icon: getWeatherIconMarkup("rain"), className: "is-rain" };
    if ([71, 73, 75, 77, 85, 86].includes(code)) return { icon: getWeatherIconMarkup("snow"), className: "is-snow" };
    if ([95, 96, 99].includes(code)) return { icon: getWeatherIconMarkup("storm"), className: "is-storm" };
    return { icon: getWeatherIconMarkup("neutral"), className: "is-neutral" };
  }

  init();
})();

