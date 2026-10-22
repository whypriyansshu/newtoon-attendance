/* Newton Attendance — site configuration.
   Everything that is likely to change lives here. No rebuild needed. */
window.NA_CONFIG = {
  // Direct download of the packaged extension (served from /public/downloads).
  // Counted endpoint: records one download request, then redirects to /downloads/newton-attendance.zip.
  downloadUrl: "/api/download",
  downloadFilename: "newton-attendance.zip",

  // When a Chrome Web Store listing exists, paste its URL here.
  // The main download buttons will then open the listing instead of the ZIP,
  // and the ZIP stays available as a secondary "manual install" option.
  chromeWebStoreUrl: "",

  // Optional support links. Leave empty to hide them.
  // Examples: "mailto:you@example.com", "https://github.com/you/repo/issues"
  supportUrl: "",
  feedbackUrl: "",

  // WhatsApp community invite
  communityUrl: "https://chat.whatsapp.com/DyEgV5ypUGjETwpX91S0mN",

  // Optional: shown in the footer when set, e.g. "https://newton-attendance.vercel.app"
  siteUrl: ""
};
