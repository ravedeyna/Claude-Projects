// Default property labels. Blank on purpose: no personal data ships inside the app.
// People enter their own addresses on the setup page (opens on first use) or with the pencil
// button in the popup. They are stored only in Safari on this Mac and never sent anywhere.
const DEFAULT_PROPS = {
  primary:   { label: "Primary",   addr: "", zip: "" },
  secondary: { label: "Secondary", addr: "", zip: "" },
};
