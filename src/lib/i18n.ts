export type Lang = "en" | "gu";

export const LANG_STORAGE_KEY = "rajkot-bus:lang:v1";

export interface Messages {
  langToggle: {
    ariaLabel: string;
    title: string;
  };
  themeToggle: {
    toLightAria: string;
    toDarkAria: string;
    lightTitle: string;
    darkTitle: string;
  };
  nav: {
    plan: string;
    stops: string;
    routes: string;
    map: string;
    primaryAria: string;
    tabletAria: string;
    mobileAria: string;
  };
  app: {
    loadingMap: string;
    loadError: (detail: string) => string;
    retry: string;
    offline: string;
    offlineHint: string;
    githubAria: string;
    githubStarTitle: string;
    githubStarBodyBefore: string;
    githubStarBodyAfter: string;
    about: string;
    aboutAria: string;
    aboutTitle: string;
    mapCaptionFallback: string;
    mapCaptionCounts: (stops: string, routes: string) => string;
    resetMapAria: string;
    footerScheduled: string;
  };
  autocomplete: {
    clear: (fieldLabel: string) => string;
    empty: string;
  };
  share: {
    button: string;
    ariaLabel: string;
    whatsapp: string;
    twitter: string;
    facebook: string;
    more: string;
    copyLink: string;
    copied: string;
  };
  plan: {
    title: string;
    departureTimeLabel: string;
    leaveNow: string;
    departAt: string;
    arriveBy: string;
    customTimeAria: string;
    origin: string;
    destination: string;
    swapAria: string;
    savedTrips: string;
    saveTrip: string;
    saved: string;
    removeSavedTrip: (label: string) => string;
    presetHome: string;
    presetWork: string;
    presetCollege: string;
    customLabelPlaceholder: string;
    save: string;
    cancel: string;
    recent: string;
    commonTrips: string;
    busiestStops: string;
    busesPerDay: string;
    noRouteTitle: string;
    noRouteBody: string;
    noArriveByTitle: string;
    noArriveByBody: (time: string) => string;
    optionsCount: (count: number) => string;
    nextDay: string;
    transferWait: (min: number) => string;
    transfersWait: (count: number, min: number) => string;
    transferAtWait: (stopName: string, min: number) => string;
    durationMin: (min: number) => string;
    tomorrow: string;
    leaveByPrefix: string;
    earlyBy: (min: number) => string;
    onTime: string;
    alreadyPassed: string;
    lastBusBadge: string;
    lastBusSoon: (waitText: string, time: string) => string;
    serviceEnded: (firstTime: string) => string;
    beforeFirstBus: (firstTime: string) => string;
    stopsCount: (count: number) => string;
    viewOnMap: string;
    remindBefore: (min: number) => string;
    reminderSet: (time: string) => string;
    reminderCancelAria: string;
    filterAll: string;
    filterDirect: string;
    filterBrts: string;
    sortFewestStops: string;
    showAllBuses: string;
    noDirectTitle: string;
    noDirectBody: string;
    noBrtsTitle: string;
    noBrtsBody: string;
    walkToStop: (min: number, dist: string, stopName: string) => string;
    walkFromStop: (min: number, dist: string, stopName: string) => string;
    walkShort: (min: number, dist: string) => string;
    fromYou: (dist: string, min: number) => string;
  };
  stops: {
    title: string;
    back: string;
    nearMe: string;
    locating: string;
    geoUnsupported: string;
    geoChecking: string;
    geoSortedFar: (distance: string) => string;
    geoSortedNear: string;
    geoDenied: string;
    walkFromYou: (dist: string, min: number) => string;
    searchPlaceholder: (count: string) => string;
    searchAria: string;
    nearestStops: string;
    stopHeader: string;
    distanceHeader: string;
    busesPerDay: string;
    removeSaved: string;
    saveStop: string;
    fromHere: string;
    toHere: string;
    map: string;
    routesOnMap: (count: number) => string;
    routesServing: (count: number) => string;
    all: string;
    noDepartures: (filter: "ALL" | "BRTS" | "RMTS") => string;
    serviceEnded: (firstTime: string) => string;
    stopsLeft: (count: number) => string;
    tomorrow: string;
    remindAria: (route: string, min: number) => string;
    cancelReminderAria: (route: string) => string;
    noMatch: (query: string) => string;
  };
  routes: {
    title: string;
    back: string;
    map: string;
    print: string;
    printAria: string;
    printTitle: string;
    printDeparturesHeading: string;
    printStopsHeading: string;
    printFooterNote: string;
    printHourLabel: string;
    printTimesLabel: string;
    searchPlaceholder: string;
    searchAria: string;
    all: string;
    frequent: string;
    perDay: (count: number) => string;
    noMatch: string;
    trips: (count: number) => string;
    headway: (min: number) => string;
    toDirection: (headsign: string) => string;
    directionFallback: (dir: number) => string;
    tomorrowFirstTrips: string;
    nextFromTerminus: string;
    stopsCount: (count: number) => string;
    totalDuration: (min: number) => string;
    offsetMin: (min: number) => string;
    runningNowHeading: () => string;
    runningNowCount: (count: number) => string;
    betweenStops: (fromName: string, toName: string) => string;
    departedPrev: (stopName: string, time: string, agoMin: number) => string;
    nextStopEta: (stopName: string, min: number, time?: string) => string;
    reachesTerminus: (stopName: string, min: number, time: string) => string;
    busNearBadge: (min: number) => string;
    otherDirRunning: (count: number) => string;
    noBusThisDir: string;
    switchToActiveDir: (count: number) => string;
    noBusAnyDir: string;
    stopHoverArrives: (min: number, time: string) => string;
    stopHoverDeparted: (agoMin: number, time: string) => string;
  };
  map: {
    ariaLabel: string;
    webglDisabled: string;
    initError: string;
    snapping: string;
    roadPath: string;
    directLine: string;
    switchDetailTitle: string;
    minimal: string;
    detailed: string;
    majorHub: string;
    stop: string;
    busesPerDay: (count: string) => string;
    startLabel: string;
    endLabel: string;
    boardLabel: string;
    alightLabel: string;
    transferLabel: string;
    waitApprox: (min: number) => string;
    viewDepartures: string;
    myLocationAria: string;
    myLocationTitle: string;
    myLocationDenied: string;
    myLocationFar: (dist: string) => string;
    youAreHere: string;
    walkToStopPopup: (min: number, dist: string) => string;
    walkToBoardPopup: (min: number, dist: string, stopName: string) => string;
    brtsCorridorAria: string;
    brtsCorridorTitle: string;
    brtsCorridorCaption: (stops: number) => string;
    stopRoutesCaption: (stopName: string, count: number) => string;
    stopRoutesLegend: (count: number) => string;
    simToggleLabel: string;
    simToggleAria: string;
    simToggleTitle: () => string;
    simLegend: (count: number) => string;
    simWarning: string;
    simPopupTo: (headsign: string) => string;
    simPopupSegment: (fromName: string, toName: string) => string;
    simPopupDepartedPrev: (stopName: string, time: string, agoMin: number) => string;
    simPopupNextStop: (stopName: string, min: number, time?: string) => string;
    simPopupReachesDest: (stopName: string, min: number, time: string) => string;
    simPopupDisclaimer: () => string;
    simPopupViewRoute: string;
    simBackToAllBuses: string;
    stopHoverArrives: (min: number, time: string) => string;
    stopHoverDeparted: (agoMin: number, time: string) => string;
  };
  live: {
    liveArrivalsTitle: string;
    liveBadge: string;
    scheduledHeading: string;
    scheduleTag: string;
    checkingLive: string;
    liveNoBuses: string;
    liveUnavailable: string;
    updatedAt: (time: string) => string;
    refreshAria: string;
    retry: string;
    etaMin: (min: number) => string;
    etaDueNow: string;
    chartrFrequencyTitle: string;
    chartrHeadway: (min: number) => string;
    gpsOnRoute: (count: number) => string;
    gpsChecking: string;
    gpsNoBuses: string;
    gpsUnavailable: string;
    gpsLastKnown: string;
    gpsStaleTag: string;
    viewBusesOnMap: string;
    mapLiveCount: (count: number) => string;
    mapLiveEmpty: string;
    mapLiveUnavailable: string;
    mapLiveLastKnown: string;
    mapLiveChecking: string;
    busPopupStale: string;
    busPopupLive: string;
    acLabel: string;
    nonAcLabel: string;
  };
  reminders: {
    noteInApp: string;
    noteBlocked: string;
    setBanner: (route: string, min: number, time: string) => string;
    firedTitle: (route: string) => string;
    firedBody: (stopName: string, min: number, depTime: string) => string;
    dismissAria: string;
    viewStop: string;
  };
  install: {
    title: string;
    androidBody: string;
    iosBody: string;
    button: string;
    dismissAria: string;
  };
  about: {
    closeDialogAria: string;
    close: string;
    subtitle: string;
    summary: string;
    appLink: string;
    currentDeployment: string;
    copy: string;
    copied: string;
    openLinkAria: string;
    githubTitle: string;
    star: string;
    githubSubtitle: (repoLabel: string) => string;
    gtfsTitle: string;
    routes: string;
    brtsRmtsParen: string;
    stops: string;
    dailyTrips: string;
    feedWindow: string;
    liveGps: string;
    scheduledOnly: string;
    by: string;
    licenseLabel: (license: string) => string;
  };
}

const en: Messages = {
  langToggle: {
    ariaLabel: "Switch language to Gujarati",
    title: "Switch to ગુજરાતી",
  },
  themeToggle: {
    toLightAria: "Switch to light mode",
    toDarkAria: "Switch to dark mode",
    lightTitle: "Light mode",
    darkTitle: "Dark mode",
  },
  nav: {
    plan: "Plan",
    stops: "Stops",
    routes: "Routes",
    map: "Map",
    primaryAria: "Primary navigation",
    tabletAria: "Tablet navigation",
    mobileAria: "Mobile navigation",
  },
  app: {
    loadingMap: "Loading map…",
    loadError: (detail) => `Could not load Rajkot bus data: ${detail}`,
    retry: "Retry",
    offline: "Offline",
    offlineHint: "Saved timetable works offline. Uncached map tiles need internet.",
    githubAria: "View source code and give it a star on GitHub",
    githubStarTitle: "Star on GitHub",
    githubStarBodyBefore: "Finding this useful? Give ",
    githubStarBodyAfter: " a star.",
    about: "About",
    aboutAria: "About Rajkot Bus and project links",
    aboutTitle: "About & project links",
    mapCaptionFallback: "Rajkot · RMTS & BRTS",
    mapCaptionCounts: (stops, routes) => `${stops} stops · ${routes} routes`,
    resetMapAria: "Reset map view",
    footerScheduled: "GTFS schedule · Live ETAs & GPS when online",
  },
  autocomplete: {
    clear: (fieldLabel) => `Clear ${fieldLabel}`,
    empty: "No matching stop found",
  },
  share: {
    button: "Share",
    ariaLabel: "Share link or post to social media",
    whatsapp: "WhatsApp",
    twitter: "X (Twitter)",
    facebook: "Facebook",
    more: "More apps…",
    copyLink: "Copy link",
    copied: "Copied",
  },
  plan: {
    title: "Plan",
    departureTimeLabel: "Departure time",
    leaveNow: "Leave now",
    departAt: "Depart at",
    arriveBy: "Arrive by",
    customTimeAria: "Target time",
    origin: "Origin stop",
    destination: "Destination stop",
    swapAria: "Swap origin and destination",
    savedTrips: "Saved trips",
    saveTrip: "Save",
    saved: "Saved",
    removeSavedTrip: (label) => `Remove saved trip ${label}`,
    presetHome: "Home",
    presetWork: "Work",
    presetCollege: "College",
    customLabelPlaceholder: "Custom label (optional)",
    save: "Save",
    cancel: "Cancel",
    recent: "Recent",
    commonTrips: "Common trips",
    busiestStops: "Busiest stops",
    busesPerDay: "buses / day",
    noRouteTitle: "No route found (up to 2 transfers)",
    noRouteBody: "Try a major hub nearby such as Trikon Baug or Madhapar Chowk.",
    noArriveByTitle: "No bus arrives before this time",
    noArriveByBody: (time) => `No scheduled trip reaches your destination by ${time}. Try a later time.`,
    optionsCount: (count) => `${count} option${count === 1 ? "" : "s"}`,
    nextDay: "Next day",
    transferWait: (min) => `${min}m wait`,
    transfersWait: (count, min) => `${count} transfers · ${min}m wait`,
    transferAtWait: (stopName, min) => `Transfer at ${stopName} · ${min}m wait`,
    durationMin: (min) => `${min} min`,
    tomorrow: "Tomorrow",
    leaveByPrefix: "Catch",
    earlyBy: (min) => `${min}m early`,
    onTime: "Right on time",
    alreadyPassed: "Passed",
    lastBusBadge: "Last bus",
    lastBusSoon: (waitText, time) =>
      waitText === "Now"
        ? `Last bus tonight leaving now (${time})`
        : `Last bus tonight in ${waitText} (${time})`,
    serviceEnded: (firstTime) => `No more buses today — first bus tomorrow at ${firstTime}`,
    beforeFirstBus: (firstTime) => `First bus today at ${firstTime}`,
    stopsCount: (count) => `${count} stop${count === 1 ? "" : "s"}`,
    viewOnMap: "View route on map",
    remindBefore: (min) => `Remind ${min}m before`,
    reminderSet: (time) => `Reminder set · ${time}`,
    reminderCancelAria: "Cancel reminder",
    filterAll: "All",
    filterDirect: "Direct only",
    filterBrts: "BRTS only",
    sortFewestStops: "Fewest stops",
    showAllBuses: "Show all buses",
    noDirectTitle: "No direct bus on this route",
    noDirectBody: "Try showing 1-transfer trips to reach your destination.",
    noBrtsTitle: "No BRTS bus on this route",
    noBrtsBody: "BRTS (B1/B2) runs along the Madhapar Chowk ↔ Gondal Chowk corridor.",
    walkToStop: (min, dist, stopName) => `Walk ${min} min (${dist}) to ${stopName}`,
    walkFromStop: (min, dist, stopName) => `Then walk ${min} min (${dist}) to ${stopName}`,
    walkShort: (min, dist) => `${min} min walk (${dist})`,
    fromYou: (dist, min) => `${dist} away · ~${min} min walk`,
  },
  stops: {
    title: "Stops",
    back: "Stops",
    nearMe: "Near me",
    locating: "Locating…",
    geoUnsupported: "Geolocation isn't supported in this browser.",
    geoChecking: "Checking location…",
    geoSortedFar: (distance) => `Sorted by distance (nearest stop is ${distance} away).`,
    geoSortedNear: "Sorted by distance from you.",
    geoDenied: "Location access denied. Showing busiest stops.",
    walkFromYou: (dist, min) => `${dist} · ~${min} min walk`,
    searchPlaceholder: (count) => `Search ${count} stops`,
    searchAria: "Search stops",
    nearestStops: "Nearest stops",
    stopHeader: "Stop",
    distanceHeader: "distance",
    busesPerDay: "buses / day",
    removeSaved: "Remove saved stop",
    saveStop: "Save stop",
    fromHere: "From here",
    toHere: "To here",
    map: "Map",
    routesOnMap: (count) => `${count} route${count === 1 ? "" : "s"} on map`,
    routesServing: (count) => `${count} route${count === 1 ? "" : "s"}`,
    all: "All",
    noDepartures: (filter) =>
      filter === "ALL" ? "No departures listed." : `No ${filter} departures listed.`,
    serviceEnded: (firstTime) => `No more buses today — first bus tomorrow at ${firstTime}`,
    stopsLeft: (count) => `${count} stop${count === 1 ? "" : "s"} left`,
    tomorrow: "Tomorrow",
    remindAria: (route, min) => `Remind me ${min} minutes before ${route}`,
    cancelReminderAria: (route) => `Cancel reminder for ${route}`,
    noMatch: (query) => `No stops match “${query}”.`,
  },
  routes: {
    title: "Routes",
    back: "Routes",
    map: "Map",
    print: "Print",
    printAria: "Print or save offline PDF timetable",
    printTitle: "Print / Save PDF timetable",
    printDeparturesHeading: "Scheduled departures from terminus",
    printStopsHeading: "Ordered stop list",
    printFooterNote: "Scheduled Rajkot RMTS/BRTS times · Save as PDF for offline reference",
    printHourLabel: "Hour",
    printTimesLabel: "Departures",
    searchPlaceholder: "Route or stop (e.g. B1, R83, Gondal)",
    searchAria: "Search routes",
    all: "All",
    frequent: "Frequent",
    perDay: (count) => `${count}/day`,
    noMatch: "No routes match your search.",
    trips: (count) => `${count} trips`,
    headway: (min) => `~${min}m headway`,
    toDirection: (headsign) => `To ${headsign}`,
    directionFallback: (dir) => `Direction ${dir}`,
    tomorrowFirstTrips: "Tomorrow's first trips",
    nextFromTerminus: "Next departures from terminus",
    stopsCount: (count) => `${count} stop${count === 1 ? "" : "s"}`,
    totalDuration: (min) => `~${min} min total`,
    offsetMin: (min) => `+${min}m`,
    runningNowHeading: () => "Scheduled running (estimate)",
    runningNowCount: (count) => `${count} active`,
    betweenStops: (fromName, toName) => `${fromName} → ${toName}`,
    departedPrev: (stopName, time, agoMin) =>
      agoMin <= 0 ? `Just left ${stopName} (${time})` : `Left ${stopName} at ${time} (${agoMin}m ago)`,
    nextStopEta: (stopName, min, time) =>
      min <= 0
        ? `Arriving at ${stopName}${time ? ` (${time})` : ""}`
        : `Next: ${stopName} in ~${min}m${time ? ` (${time})` : ""}`,
    reachesTerminus: (stopName, min, time) =>
      min <= 0
        ? `At ${stopName} (${time})`
        : `Reaches ${stopName} in ~${min}m (${time})`,
    busNearBadge: (min) => (min <= 0 ? "Bus here" : `Bus ~${min}m`),
    otherDirRunning: (count) => `${count} in reverse direction`,
    noBusThisDir: "No buses running in this direction right now.",
    switchToActiveDir: (count) => `View ${count} running in reverse →`,
    noBusAnyDir: "No buses currently on this route.",
    stopHoverArrives: (min, time) =>
      min <= 0 ? `Bus arriving now (${time})` : `Bus reaches in ~${min}m (${time})`,
    stopHoverDeparted: (agoMin, time) =>
      agoMin <= 0 ? `Bus just departed (${time})` : `Bus departed ${agoMin}m ago (${time})`,
  },
  map: {
    ariaLabel: "Rajkot bus stops and routes map",
    webglDisabled:
      "WebGL is disabled in this browser. Search, stops, and schedules still work normally.",
    initError:
      "Map couldn't initialize here. Search, stops, and schedules still work normally.",
    snapping: "Snapping…",
    roadPath: "Road path",
    directLine: "Direct line",
    switchDetailTitle: "Switch map detail",
    minimal: "Minimal",
    detailed: "Detailed",
    majorHub: "Major hub",
    stop: "Stop",
    busesPerDay: (count) => `${count} buses/day`,
    startLabel: "Start:",
    endLabel: "End:",
    boardLabel: "Board:",
    alightLabel: "Alight:",
    transferLabel: "Transfer:",
    waitApprox: (min) => `Wait ~${min} min`,
    viewDepartures: "View departures",
    myLocationAria: "Show my location on map",
    myLocationTitle: "My location",
    myLocationDenied: "Location access denied",
    myLocationFar: (dist) => `You're ${dist} from Rajkot`,
    youAreHere: "You are here",
    walkToStopPopup: (min, dist) => `~${min} min walk (${dist}) from you`,
    walkToBoardPopup: (min, dist, stopName) => `Walk ${min} min (${dist}) to ${stopName}`,
    brtsCorridorAria: "Toggle full BRTS corridor map",
    brtsCorridorTitle: "Show full BRTS corridor (B1 & B2)",
    brtsCorridorCaption: (stops) => `BRTS corridor · B1 & B2 (${stops} stops)`,
    stopRoutesCaption: (stopName, count) =>
      `${stopName} · ${count} route${count === 1 ? "" : "s"}`,
    stopRoutesLegend: (count) => `${count} serving route${count === 1 ? "" : "s"}`,
    simToggleLabel: "Schedule buses",
    simToggleAria: "Toggle running buses on map",
    simToggleTitle: () => "Show schedule-estimated buses on map (not live GPS)",
    simLegend: (count) => `${count} running`,
    simWarning: "Estimated from schedule · not live GPS",
    simPopupTo: (headsign) => `To ${headsign}`,
    simPopupSegment: (fromName, toName) => `${fromName} → ${toName}`,
    simPopupDepartedPrev: (stopName, time, agoMin) =>
      agoMin <= 0 ? `Just departed ${stopName} (${time})` : `Departed ${stopName} at ${time} (${agoMin}m ago)`,
    simPopupNextStop: (stopName, min, time) =>
      min <= 0
        ? `Arriving at ${stopName}${time ? ` (${time})` : ""}`
        : `Next: ${stopName} in ~${min}m${time ? ` (${time})` : ""}`,
    simPopupReachesDest: (stopName, min, time) =>
      min <= 0
        ? `At ${stopName} (${time})`
        : `Reaches ${stopName} in ~${min}m (${time})`,
    simPopupDisclaimer: () => "Estimated from schedule",
    simPopupViewRoute: "View route",
    simBackToAllBuses: "All buses",
    stopHoverArrives: (min, time) =>
      min <= 0 ? `Bus arriving now (${time})` : `Bus reaches in ~${min}m (${time})`,
    stopHoverDeparted: (agoMin, time) =>
      agoMin <= 0 ? `Bus just departed (${time})` : `Bus departed ${agoMin}m ago (${time})`,
  },
  live: {
    liveArrivalsTitle: "Live arrivals (Chartr)",
    liveBadge: "LIVE",
    scheduledHeading: "Scheduled departures (timetable)",
    scheduleTag: "Schedule",
    checkingLive: "Checking live arrivals…",
    liveNoBuses: "Live board connected — no tracked buses reporting right now. Scheduled times below.",
    liveUnavailable: "Live arrivals unavailable right now — showing scheduled times.",
    updatedAt: (time) => `Updated ${time}`,
    refreshAria: "Refresh live arrivals",
    retry: "Retry",
    etaMin: (min) => (min <= 0 ? "Now" : `${min} min`),
    etaDueNow: "Arriving",
    chartrFrequencyTitle: "Chartr frequency estimate",
    chartrHeadway: (min) => `~${min} min freq`,
    gpsOnRoute: (count) => `Chartr live GPS: ${count} bus${count === 1 ? "" : "es"} on this direction`,
    gpsChecking: "Checking Chartr live GPS…",
    gpsNoBuses: "Chartr live GPS online — no buses reporting positions right now.",
    gpsUnavailable: "Chartr live GPS unavailable — scheduled times shown.",
    gpsLastKnown: "Chartr live GPS interrupted — showing last known positions.",
    gpsStaleTag: "Last known",
    viewBusesOnMap: "View on map",
    mapLiveCount: (count) => `Chartr GPS · ${count} live bus${count === 1 ? "" : "es"}`,
    mapLiveEmpty: "Chartr GPS · no buses reporting",
    mapLiveUnavailable: "Chartr live GPS offline",
    mapLiveLastKnown: "Chartr GPS · last known",
    mapLiveChecking: "Locating Chartr GPS buses…",
    busPopupStale: "Last reported position (stale)",
    busPopupLive: "Live GPS position (Chartr)",
    acLabel: "AC",
    nonAcLabel: "Non-AC",
  },
  reminders: {
    noteInApp: "Reminders fire while Rajkot Bus stays open.",
    noteBlocked: "Notifications blocked — alert will appear inside the app while open.",
    setBanner: (route, min, time) =>
      `Reminder set for ${route} (${min}m before, at ${time}). Keep app open.`,
    firedTitle: (route) => `Bus ${route} departing soon`,
    firedBody: (stopName, min, depTime) =>
      `Leaves ${stopName} in ~${min} min (${depTime}).`,
    dismissAria: "Dismiss reminder notice",
    viewStop: "View stop",
  },
  install: {
    title: "Install Rajkot Bus",
    androidBody: "Add to your home screen for quick offline timetable access.",
    iosBody: "Tap Share, then “Add to Home Screen” for quick offline access.",
    button: "Install",
    dismissAria: "Dismiss install tip",
  },
  about: {
    closeDialogAria: "Close about dialog",
    close: "Close",
    subtitle: "RMTS & BRTS city transit guide",
    summary:
      "Minimal, offline-ready route planner and schedule guide for Rajkot's RMTS & BRTS city buses, with live ETAs and GPS positions via Chartr when online. No accounts or ads.",
    appLink: "App link",
    currentDeployment: "Current deployment",
    copy: "Copy",
    copied: "Copied",
    openLinkAria: "Open app link in new tab",
    githubTitle: "Source code on GitHub",
    star: "Star",
    githubSubtitle: (repoLabel) => `${repoLabel} · give it a star if useful`,
    gtfsTitle: "Schedule data (GTFS)",
    routes: "Routes",
    brtsRmtsParen: "(BRTS & RMTS)",
    stops: "Stops",
    dailyTrips: "Daily trips",
    feedWindow: "Feed window",
    liveGps: "Live bus GPS",
    scheduledOnly: "Chartr PIS ETAs & GPS (when online)",
    by: "By",
    licenseLabel: (license) => `${license} License`,
  },
};

const gu: Messages = {
  langToggle: {
    ariaLabel: "ભાષા અંગ્રેજી (English) કરો",
    title: "Switch to English",
  },
  themeToggle: {
    toLightAria: "લાઇટ મોડ ચાલુ કરો",
    toDarkAria: "ડાર્ક મોડ ચાલુ કરો",
    lightTitle: "લાઇટ મોડ",
    darkTitle: "ડાર્ક મોડ",
  },
  nav: {
    plan: "પ્લાન",
    stops: "સ્ટોપ",
    routes: "રૂટ",
    map: "નકશો",
    primaryAria: "મુખ્ય નેવિગેશન",
    tabletAria: "ટેબ્લેટ નેવિગેશન",
    mobileAria: "મોબાઇલ નેવિગેશન",
  },
  app: {
    loadingMap: "નકશો લોડ થઈ રહ્યો છે…",
    loadError: (detail) => `રાજકોટ બસ ડેટા લોડ થઈ શક્યો નથી: ${detail}`,
    retry: "ફરી પ્રયત્ન",
    offline: "ઓફલાઇન",
    offlineHint: "સાચવેલ સમયપત્રક ઓફલાઇન ચાલે છે. નવા નકશા ટાઇલ્સ માટે ઇન્ટરનેટ જરૂરી છે.",
    githubAria: "સોર્સ કોડ જુઓ અને GitHub પર સ્ટાર આપો",
    githubStarTitle: "GitHub પર સ્ટાર આપો",
    githubStarBodyBefore: "આ એપ ઉપયોગી લાગી? ",
    githubStarBodyAfter: " ને સ્ટાર આપો.",
    about: "વિશે",
    aboutAria: "Rajkot Bus વિશે અને પ્રોજેક્ટ લિંક્સ",
    aboutTitle: "વિશે અને પ્રોજેક્ટ લિંક્સ",
    mapCaptionFallback: "રાજકોટ · RMTS અને BRTS",
    mapCaptionCounts: (stops, routes) => `${stops} સ્ટોપ · ${routes} રૂટ`,
    resetMapAria: "નકશો રીસેટ કરો",
    footerScheduled: "GTFS સમયપત્રક · ઉપલબ્ધ હોય ત્યારે લાઇવ માહિતી",
  },
  autocomplete: {
    clear: (fieldLabel) => `${fieldLabel} સાફ કરો`,
    empty: "મેળ ખાતું કોઈ સ્ટોપ મળ્યું નથી",
  },
  share: {
    button: "શેર",
    ariaLabel: "લિંક અથવા સોશિયલ મીડિયા પર શેર કરો",
    whatsapp: "WhatsApp",
    twitter: "X (Twitter)",
    facebook: "Facebook",
    more: "વધુ એપ્સ…",
    copyLink: "લિંક કોપી",
    copied: "કોપી થયું",
  },
  plan: {
    title: "પ્લાન",
    departureTimeLabel: "સમય પસંદગી",
    leaveNow: "હમણાં ઉપડો",
    departAt: "આ સમયે ઉપડો",
    arriveBy: "આ સમયે પહોંચો",
    customTimeAria: "પસંદ કરેલ સમય",
    origin: "શરૂઆતનું સ્ટોપ",
    destination: "જવાનું સ્ટોપ",
    swapAria: "શરૂઆત અને જવાનું સ્ટોપ બદલો",
    savedTrips: "સાચવેલી મુસાફરી",
    saveTrip: "સાચવો",
    saved: "સાચવેલ",
    removeSavedTrip: (label) => `સાચવેલી મુસાફરી ${label} દૂર કરો`,
    presetHome: "ઘર",
    presetWork: "ઓફિસ",
    presetCollege: "કોલેજ",
    customLabelPlaceholder: "પોતાનું નામ (મરજિયાત)",
    save: "સાચવો",
    cancel: "રદ કરો",
    recent: "તાજેતરના",
    commonTrips: "સામાન્ય મુસાફરી",
    busiestStops: "સૌથી વ્યસ્ત સ્ટોપ",
    busesPerDay: "બસ / દિવસ",
    noRouteTitle: "કોઈ રૂટ મળ્યો નથી (2-બદલી સુધી)",
    noRouteBody: "નજીકના મુખ્ય સ્ટોપ જેમ કે ત્રિકોણ બાગ અથવા માધાપર ચોક થી પ્રયત્ન કરો.",
    noArriveByTitle: "આ સમય પહેલાં કોઈ બસ પહોંચતી નથી",
    noArriveByBody: (time) => `${time} સુધીમાં પહોંચે તેવી કોઈ બસ મળી નથી. મોડો સમય પસંદ કરો.`,
    optionsCount: (count) => `${count} ${count === 1 ? "વિકલ્પ" : "વિકલ્પો"}`,
    nextDay: "બીજા દિવસે",
    transferWait: (min) => `${min} મિ. રાહ`,
    transfersWait: (count, min) => `${count}-બદલી · ${min} મિ. રાહ`,
    transferAtWait: (stopName, min) => `${stopName} પર બદલી · ${min} મિ. રાહ`,
    durationMin: (min) => `${min} મિનિટ`,
    tomorrow: "આવતીકાલે",
    leaveByPrefix: "પકડો",
    earlyBy: (min) => `${min} મિ. વહેલું`,
    onTime: "બરાબર સમયે",
    alreadyPassed: "નીકળી ગઈ",
    lastBusBadge: "છેલ્લી બસ",
    lastBusSoon: (waitText, time) =>
      waitText === "હમણાં"
        ? `આજની છેલ્લી બસ હમણાં (${time})`
        : `આજની છેલ્લી બસ ${waitText}માં (${time})`,
    serviceEnded: (firstTime) => `આજે વધુ બસ નથી — આવતીકાલે પહેલી બસ ${firstTime} વાગ્યે`,
    beforeFirstBus: (firstTime) => `આજે પહેલી બસ ${firstTime} વાગ્યે`,
    stopsCount: (count) => `${count} સ્ટોપ`,
    viewOnMap: "નકશા પર રૂટ જુઓ",
    remindBefore: (min) => `${min} મિ. પહેલાં યાદ અપાવો`,
    reminderSet: (time) => `યાદ સેટ · ${time}`,
    reminderCancelAria: "યાદ રદ કરો",
    filterAll: "બધા",
    filterDirect: "ફક્ત સીધી",
    filterBrts: "ફક્ત BRTS",
    sortFewestStops: "ઓછા સ્ટોપ",
    showAllBuses: "બધી બસો બતાવો",
    noDirectTitle: "આ રૂટ પર સીધી બસ નથી",
    noDirectBody: "પહોંચવા માટે 1-બદલી વાળી બસો જુઓ.",
    noBrtsTitle: "આ રૂટ પર BRTS બસ નથી",
    noBrtsBody: "BRTS (B1/B2) ફક્ત માધાપર ચોક ↔ ગોંડલ ચોક રૂટ પર ચાલે છે.",
    walkToStop: (min, dist, stopName) => `${stopName} સુધી ${min} મિ. ચાલો (${dist})`,
    walkFromStop: (min, dist, stopName) => `પછી ${stopName} સુધી ${min} મિ. ચાલો (${dist})`,
    walkShort: (min, dist) => `${min} મિ. ચાલવું (${dist})`,
    fromYou: (dist, min) => `${dist} દૂર · ~${min} મિ. ચાલવું`,
  },
  stops: {
    title: "સ્ટોપ",
    back: "સ્ટોપ",
    nearMe: "મારી નજીક",
    locating: "શોધી રહ્યું છે…",
    geoUnsupported: "આ બ્રાઉઝરમાં લોકેશન સપોર્ટ નથી.",
    geoChecking: "લોકેશન ચકાસી રહ્યું છે…",
    geoSortedFar: (distance) => `અંતર મુજબ ગોઠવેલ (સૌથી નજીકનું સ્ટોપ ${distance} દૂર છે).`,
    geoSortedNear: "તમારાથી અંતર મુજબ ગોઠવેલ.",
    geoDenied: "લોકેશનની પરવાનગી નથી મળી. સૌથી વ્યસ્ત સ્ટોપ બતાવી રહ્યા છીએ.",
    walkFromYou: (dist, min) => `${dist} · ~${min} મિ. ચાલવું`,
    searchPlaceholder: (count) => `${count} સ્ટોપ શોધો`,
    searchAria: "સ્ટોપ શોધો",
    nearestStops: "નજીકના સ્ટોપ",
    stopHeader: "સ્ટોપ",
    distanceHeader: "અંતર",
    busesPerDay: "બસ / દિવસ",
    removeSaved: "સાચવેલ સ્ટોપ દૂર કરો",
    saveStop: "સ્ટોપ સાચવો",
    fromHere: "અહીંથી",
    toHere: "અહીં સુધી",
    map: "નકશો",
    routesOnMap: (count) => `નકશા પર ${count} રૂટ`,
    routesServing: (count) => `${count} રૂટ`,
    all: "બધા",
    noDepartures: (filter) =>
      filter === "ALL"
        ? "કોઈ ઉપડતી બસ નોંધાયેલ નથી."
        : `કોઈ ${filter} બસ નોંધાયેલ નથી.`,
    serviceEnded: (firstTime) => `આજે વધુ બસ નથી — આવતીકાલે પહેલી બસ ${firstTime} વાગ્યે`,
    stopsLeft: (count) => `${count} સ્ટોપ બાકી`,
    tomorrow: "આવતીકાલે",
    remindAria: (route, min) => `${route} માટે ${min} મિનિટ પહેલાં યાદ અપાવો`,
    cancelReminderAria: (route) => `${route} ની યાદ રદ કરો`,
    noMatch: (query) => `“${query}” સાથે મેળ ખાતું કોઈ સ્ટોપ નથી.`,
  },
  routes: {
    title: "રૂટ",
    back: "રૂટ",
    map: "નકશો",
    print: "પ્રિન્ટ",
    printAria: "ઓફલાઇન PDF સમયપત્રક પ્રિન્ટ કે સેવ કરો",
    printTitle: "પ્રિન્ટ / PDF સેવ કરો",
    printDeparturesHeading: "શરૂઆતના સ્ટેશનથી નિયત સમયપત્રક",
    printStopsHeading: "ક્રમબદ્ધ સ્ટોપની યાદી",
    printFooterNote: "રાજકોટ RMTS/BRTS નિયત સમય · ઓફલાઇન ઉપયોગ માટે PDF તરીકે સાચવો",
    printHourLabel: "કલાક",
    printTimesLabel: "ઉપડવાનો સમય",
    searchPlaceholder: "રૂટ કે સ્ટોપ (દા.ત. B1, R83, Gondal)",
    searchAria: "રૂટ શોધો",
    all: "બધા",
    frequent: "વધુ ફેરા",
    perDay: (count) => `${count}/દિવસ`,
    noMatch: "તમારી શોધ મુજબ કોઈ રૂટ મળ્યો નથી.",
    trips: (count) => `${count} ફેરા`,
    headway: (min) => `દર ~${min} મિ. એ`,
    toDirection: (headsign) => `${headsign} તરફ`,
    directionFallback: (dir) => `દિશા ${dir}`,
    tomorrowFirstTrips: "આવતીકાલની પહેલી બસો",
    nextFromTerminus: "શરૂઆતના સ્ટેશનથી આગામી બસો",
    stopsCount: (count) => `${count} સ્ટોપ`,
    totalDuration: (min) => `કુલ ~${min} મિનિટ`,
    offsetMin: (min) => `+${min} મિ.`,
    runningNowHeading: () => "સમયપત્રક અંદાજ (ચાલુ)",
    runningNowCount: (count) => `${count} ચાલુ`,
    betweenStops: (fromName, toName) => `${fromName} → ${toName}`,
    departedPrev: (stopName, time, agoMin) =>
      agoMin <= 0
        ? `${stopName} થી હમણાં ઉપડી (${time})`
        : `${stopName} થી ${time} વાગ્યે ઉપડી (${agoMin} મિ. પહેલાં)`,
    nextStopEta: (stopName, min, time) =>
      min <= 0
        ? `${stopName} પર પહોંચી${time ? ` (${time})` : ""}`
        : `આગળ: ${stopName} (~${min} મિ.${time ? `, ${time}` : ""})`,
    reachesTerminus: (stopName, min, time) =>
      min <= 0
        ? `${stopName} પર (${time})`
        : `${stopName} ~${min} મિ.માં પહોંચશે (${time})`,
    busNearBadge: (min) => (min <= 0 ? "બસ અહીં" : `બસ ~${min} મિ.`),
    otherDirRunning: (count) => `સામી દિશામાં ${count}`,
    noBusThisDir: "હાલમાં આ દિશામાં કોઈ બસ ચાલતી નથી.",
    switchToActiveDir: (count) => `સામી દિશાની ${count} બસ જુઓ →`,
    noBusAnyDir: "હાલમાં આ રૂટ પર કોઈ બસ ચાલુ નથી.",
    stopHoverArrives: (min, time) =>
      min <= 0 ? `બસ હમણાં પહોંચી (${time})` : `બસ ~${min} મિ.માં પહોંચશે (${time})`,
    stopHoverDeparted: (agoMin, time) =>
      agoMin <= 0 ? `બસ હમણાં ઉપડી (${time})` : `બસ ${agoMin} મિ. પહેલાં ઉપડી (${time})`,
  },
  map: {
    ariaLabel: "રાજકોટ બસ સ્ટોપ અને રૂટનો નકશો",
    webglDisabled:
      "આ બ્રાઉઝરમાં WebGL બંધ છે. શોધ, સ્ટોપ અને સમયપત્રક સામાન્ય રીતે કામ કરશે.",
    initError:
      "અહીં નકશો લોડ થઈ શક્યો નથી. શોધ, સ્ટોપ અને સમયપત્રક સામાન્ય રીતે કામ કરશે.",
    snapping: "રસ્તા મુજબ ગોઠવાય છે…",
    roadPath: "રસ્તા મુજબ",
    directLine: "સીધી રેખા",
    switchDetailTitle: "નકશાની વિગત બદલો",
    minimal: "સાદો",
    detailed: "વિગતવાર",
    majorHub: "મુખ્ય સ્ટોપ",
    stop: "સ્ટોપ",
    busesPerDay: (count) => `${count} બસ/દિવસ`,
    startLabel: "શરૂઆત:",
    endLabel: "અંત:",
    boardLabel: "બેસવાનું:",
    alightLabel: "ઉતરવાનું:",
    transferLabel: "બદલી:",
    waitApprox: (min) => `~${min} મિ. રાહ`,
    viewDepartures: "સમયપત્રક જુઓ",
    myLocationAria: "નકશા પર મારું લોકેશન બતાવો",
    myLocationTitle: "મારું લોકેશન",
    myLocationDenied: "લોકેશન પરવાનગી નકારાઈ",
    myLocationFar: (dist) => `તમે રાજકોટથી ${dist} દૂર છો`,
    youAreHere: "તમે અહીં છો",
    walkToStopPopup: (min, dist) => `તમારાથી ~${min} મિ. ચાલવું (${dist})`,
    walkToBoardPopup: (min, dist, stopName) => `${stopName} સુધી ${min} મિ. ચાલો (${dist})`,
    brtsCorridorAria: "આખો BRTS કોરિડોર નકશા પર બતાવો",
    brtsCorridorTitle: "આખો BRTS કોરિડોર બતાવો (B1 અને B2)",
    brtsCorridorCaption: (stops) => `BRTS કોરિડોર · B1 અને B2 (${stops} સ્ટોપ)`,
    stopRoutesCaption: (stopName, count) => `${stopName} · ${count} રૂટ`,
    stopRoutesLegend: (count) => `આ સ્ટોપના ${count} રૂટ`,
    simToggleLabel: "સમયપત્રક બસો",
    simToggleAria: "નકશા પર ચાલતી બસો બતાવો/છુપાવો",
    simToggleTitle: () => "સમયપત્રક આધારે બસો બતાવો (લાઇવ GPS નહીં)",
    simLegend: (count) => `${count} ચાલુ`,
    simWarning: "સમયપત્રક આધારે અંદાજ · લાઈવ GPS નથી",
    simPopupTo: (headsign) => `${headsign} તરફ`,
    simPopupSegment: (fromName, toName) => `${fromName} → ${toName}`,
    simPopupDepartedPrev: (stopName, time, agoMin) =>
      agoMin <= 0
        ? `${stopName} થી હમણાં ઉપડી (${time})`
        : `${stopName} થી ${time} વાગ્યે ઉપડી (${agoMin} મિ. પહેલાં)`,
    simPopupNextStop: (stopName, min, time) =>
      min <= 0
        ? `${stopName} પર પહોંચી${time ? ` (${time})` : ""}`
        : `આગળ: ${stopName} (~${min} મિ.${time ? `, ${time}` : ""})`,
    simPopupReachesDest: (stopName, min, time) =>
      min <= 0
        ? `${stopName} પર (${time})`
        : `${stopName} ~${min} મિ.માં પહોંચશે (${time})`,
    simPopupDisclaimer: () => "સમયપત્રક આધારે અંદાજ",
    simPopupViewRoute: "રૂટ જુઓ",
    simBackToAllBuses: "બધી બસો",
    stopHoverArrives: (min, time) =>
      min <= 0 ? `બસ હમણાં પહોંચી (${time})` : `બસ ~${min} મિ.માં પહોંચશે (${time})`,
    stopHoverDeparted: (agoMin, time) =>
      agoMin <= 0 ? `બસ હમણાં ઉપડી (${time})` : `બસ ${agoMin} મિ. પહેલાં ઉપડી (${time})`,
  },
  live: {
    liveArrivalsTitle: "લાઇવ બસ આવક (Chartr)",
    liveBadge: "લાઇવ",
    scheduledHeading: "નિયત સમયપત્રક મુજબ ઉપડતી બસો",
    scheduleTag: "સમયપત્રક",
    checkingLive: "લાઇવ બસો તપાસી રહ્યા છીએ…",
    liveNoBuses: "લાઇવ બોર્ડ જોડાયેલ છે — અત્યારે કોઈ બસ ટ્રેક થઈ રહી નથી. નીચે નિયત સમય મુજબ બસો છે.",
    liveUnavailable: "અત્યારે લાઇવ માહિતી મળી નથી — નિયત સમયપત્રક બતાવી રહ્યા છીએ.",
    updatedAt: (time) => `અપડેટ ${time}`,
    refreshAria: "લાઇવ માહિતી રિફ્રેશ કરો",
    retry: "ફરી પ્રયત્ન",
    etaMin: (min) => (min <= 0 ? "હમણાં" : `${min} મિ.`),
    etaDueNow: "આવી રહી છે",
    chartrFrequencyTitle: "Chartr અંદાજિત આવર્તન",
    chartrHeadway: (min) => `~${min} મિ. એ`,
    gpsOnRoute: (count) => `Chartr લાઇવ GPS: આ દિશામાં ${count} બસ`,
    gpsChecking: "Chartr લાઇવ GPS તપાસી રહ્યા છે…",
    gpsNoBuses: "Chartr લાઇવ GPS ચાલુ છે — અત્યારે કોઈ બસ પોતાની સ્થિતિ મોકલી નથી.",
    gpsUnavailable: "Chartr લાઇવ GPS ઉપલબ્ધ નથી — નિયત સમયપત્રક બતાવી રહ્યા છીએ.",
    gpsLastKnown: "Chartr લાઇવ GPS અટક્યું છે — છેલ્લે નોંધાયેલી સ્થિતિ બતાવી રહ્યા છીએ.",
    gpsStaleTag: "છેલ્લી સ્થિતિ",
    viewBusesOnMap: "નકશા પર જુઓ",
    mapLiveCount: (count) => `Chartr GPS · ${count} લાઇવ બસ`,
    mapLiveEmpty: "Chartr GPS · કોઈ બસ રિપોર્ટ નથી",
    mapLiveUnavailable: "Chartr લાઇવ GPS બંધ",
    mapLiveLastKnown: "Chartr GPS · છેલ્લી સ્થિતિ",
    mapLiveChecking: "Chartr GPS બસો શોધી રહ્યા છે…",
    busPopupStale: "છેલ્લે નોંધાયેલી સ્થિતિ (જૂની)",
    busPopupLive: "લાઇવ GPS સ્થિતિ (Chartr)",
    acLabel: "AC",
    nonAcLabel: "નોન-AC",
  },
  reminders: {
    noteInApp: "Rajkot Bus ખુલ્લી હોય ત્યાં સુધી રીમાઇન્ડર આવશે.",
    noteBlocked: "નોટિફિકેશન બંધ છે — એપ ખુલ્લી હશે ત્યારે અહીં સૂચના આવશે.",
    setBanner: (route, min, time) =>
      `${route} માટે યાદ સેટ (${min} મિ. પહેલાં, ${time} વાગ્યે). એપ ખુલ્લી રાખો.`,
    firedTitle: (route) => `બસ ${route} જલ્દી ઉપડશે`,
    firedBody: (stopName, min, depTime) =>
      `${stopName} થી ~${min} મિ.માં (${depTime}) ઉપડશે.`,
    dismissAria: "સૂચના બંધ કરો",
    viewStop: "સ્ટોપ જુઓ",
  },
  install: {
    title: "Rajkot Bus ઇન્સ્ટોલ કરો",
    androidBody: "ઝડપી ઓફલાઇન સમયપત્રક માટે હોમ સ્ક્રીન પર ઉમેરો.",
    iosBody: "ઓફલાઇન ઉપયોગ માટે Share દબાવી “Add to Home Screen” પસંદ કરો.",
    button: "ઇન્સ્ટોલ",
    dismissAria: "સૂચના બંધ કરો",
  },
  about: {
    closeDialogAria: "વિશે વિન્ડો બંધ કરો",
    close: "બંધ કરો",
    subtitle: "RMTS અને BRTS શહેર બસ માર્ગદર્શિકા",
    summary:
      "રાજકોટની RMTS અને BRTS બસો માટે સરળ, ઓફલાઇન-તૈયાર રૂટ પ્લાનર અને સમયપત્રક, ઓનલાઇન હોય ત્યારે Chartr દ્વારા લાઇવ ETA અને GPS સ્થિતિ સાથે. કોઈ એકાઉન્ટ કે જાહેરાત નથી.",
    appLink: "એપ લિંક",
    currentDeployment: "હાલની લિંક",
    copy: "કોપી",
    copied: "કોપી થયું",
    openLinkAria: "એપ લિંક નવી ટેબમાં ખોલો",
    githubTitle: "GitHub પર સોર્સ કોડ",
    star: "સ્ટાર",
    githubSubtitle: (repoLabel) => `${repoLabel} · ઉપયોગી લાગે તો સ્ટાર આપો`,
    gtfsTitle: "સમયપત્રક ડેટા (GTFS)",
    routes: "રૂટ",
    brtsRmtsParen: "(BRTS અને RMTS)",
    stops: "સ્ટોપ",
    dailyTrips: "દૈનિક ફેરા",
    feedWindow: "ડેટા સમયગાળો",
    liveGps: "લાઇવ બસ GPS",
    scheduledOnly: "Chartr PIS ETA અને GPS (ઉપલબ્ધ હોય ત્યારે)",
    by: "બનાવનાર:",
    licenseLabel: (license) => `${license} લાઇસન્સ`,
  },
};

export const MESSAGES: Record<Lang, Messages> = { en, gu };

export function getMessages(lang: Lang): Messages {
  return MESSAGES[lang];
}
