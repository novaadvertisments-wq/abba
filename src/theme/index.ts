// ABBA design system: one place that defines how the whole app looks.
// Mist lilac look: the photo wallpaper shows clearly, smoky see-through lilac-black cards, white text, one silver accent. Money is always sky blue (the constant is still called gold).
// Change a value here and every screen updates.

export const colors = {
  background: "#000000", // behind the wallpaper
  surface: "rgba(18, 15, 28, 0.72)", // cards: smoky lilac-black, see-through so the wallpaper shows
  surfaceSolid: "#17141F", // pop-up sheets and menus: solid, never see-through
  surfaceRaised: "rgba(52, 46, 72, 0.80)", // text boxes and chips sitting on a card
  skeleton: "rgba(255, 255, 255, 0.10)", // the shapes shown while loading
  border: "rgba(228, 220, 255, 0.22)",
  borderStrong: "rgba(255, 255, 255, 0.24)",
  text: "#FFFFFF", // main text: white, for strong contrast
  textMuted: "#DAD6E8", // softer text
  textFaint: "#ABA5C4", // hints inside text boxes
  icon: "#FFFFFF", // simple white icons
  iconMuted: "rgba(255, 255, 255, 0.55)", // icons that are not active
  accent: "#D9DCE3", // buttons and highlights: silver
  onAccent: "#14121C", // text and icons placed on top of the accent
  danger: "#FF8A80", // errors only
  dangerBg: "#3C1412",
  tabBar: "rgba(12, 10, 20, 0.92)", // the floating bottom bar
  scrim: "rgba(0, 0, 0, 0.6)", // dark layer behind a sheet or over a banner
  scrimStrong: "rgba(0, 0, 0, 0.92)", // dark layer behind a full-size picture
  chipText: "#E6E3F0", // text inside small info chips
};

// Shadows are written as boxShadow strings, never the old shadow and elevation props.
export const shadows = {
  floating: "0 4px 12px rgba(0, 0, 0, 0.5)",
};

// The recognisable colour of each service, used for its little logo tile.
export const serviceColors = {
  snapchat: { bg: "#FFFC00", fg: "#000000" },
  whatsapp: { bg: "#25D366", fg: "#FFFFFF" },
  instagram: { bg: "#E1306C", fg: "#FFFFFF" },
  tiktok: { bg: "#000000", fg: "#FFFFFF", edge: "#25F4EE" },
  x: { bg: "#000000", fg: "#FFFFFF", edge: "#6B7075" },
  facebook: { bg: "#1877F2", fg: "#FFFFFF" },
  bundle: { bg: "#D9DCE3", fg: "#14121C" },
} as const;

// Day 9e: meaning colours. No green, no confetti, red only for errors.
// Colour is never the only signal: every coloured thing also has words.

// Nova tiers (rings around profile pictures and tier labels).
export const tiers = {
  spark: { label: "Spark", color: "#FFE27A" },
  glow: { label: "Glow", color: "#FFB347" },
  blaze: { label: "Blaze", color: "#FF6FAE" },
  radiant: { label: "Radiant", color: "#B388FF" },
  supernova: { label: "Supernova", color: "#D9DCE3" },
};
export type TierName = keyof typeof tiers;

// What state an offer or a deal is in.
export const statusColors = {
  open: "#D9DCE3", // open, silver
  waiting: "#FFB347", // waiting for someone, amber
  agreed: "#8CD0FF", // deal agreed, sky blue (money colour)
  closed: "#8A9496", // closed or declined, grey
};
export type StatusKind = keyof typeof statusColors;

// Money is always sky blue. (Still named gold so nothing else had to change; change this one line to recolour all money.)
export const gold = "#8CD0FF";

// A colour for each kind of business.
export const categoryColors: Record<string, string> = {
  food: "#FFB347",
  fashion: "#FF8FC0",
  beauty: "#C9A7FF",
  events: "#9B7BFF",
  tech: "#7CC4FF",
  retail: "#FFE27A",
  services: "#E3B5FF",
  education: "#9DB8FF",
  other: "#A3ADAF",
};

// A very faint wash of colour over each tab's wallpaper.
export const tabTint = {
  auth: "transparent",
  home: "rgba(228, 220, 255, 0.07)", // lilac
  campaigns: "rgba(255, 179, 71, 0.07)", // amber
  verify: "rgba(179, 136, 255, 0.07)", // violet
  profile: "rgba(255, 111, 174, 0.06)", // pink
};

// Colours for the opening animation.
export const palette = {
  light: "#D9DCE3",
  black: "#000000",
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const radius = {
  sm: 8,
  md: 14,
  lg: 20,
  pill: 999,
};

// The ABBA font: Bricolage Grotesque. One font file per weight.
export const fonts = {
  regular: "BricolageGrotesque_400Regular",
  medium: "BricolageGrotesque_500Medium",
  semibold: "BricolageGrotesque_600SemiBold",
  bold: "BricolageGrotesque_700Bold",
  extrabold: "BricolageGrotesque_800ExtraBold",
};
export function fontFor(weight?: string | number): string {
  const w = Number(weight ?? 400);
  if (w >= 800) return fonts.extrabold;
  if (w >= 700) return fonts.bold;
  if (w >= 600) return fonts.semibold;
  if (w >= 500) return fonts.medium;
  return fonts.regular;
}

export const typography = {
  title: { fontSize: 30, fontWeight: "700" as const, letterSpacing: -0.5 },
  heading: { fontSize: 20, fontWeight: "700" as const },
  body: { fontSize: 16, fontWeight: "400" as const },
  label: { fontSize: 14, fontWeight: "600" as const },
  caption: { fontSize: 13, fontWeight: "400" as const },
};

// The ABBA logo files (white versions are for black backgrounds,
// black versions are for white backgrounds).
export const logo = {
  markWhite: require("../../assets/images/abba-mark-white.png"),
  markBlack: require("../../assets/images/abba-mark-black.png"),
  wordmarkWhite: require("../../assets/images/abba-wordmark-white.png"),
  wordmarkBlack: require("../../assets/images/abba-wordmark-black.png"),
};

// The full-screen ABBA poster picture (the Nova's details are drawn on top of it).
export const posterThumb = require("../../assets/images/poster-thumb.jpg");
export const posterTemplate = require("../../assets/images/poster-template.jpg");

// Shapes of the logo images (width / height) so we can size them correctly.
export const logoRatio = {
  mark: 399 / 333,
  wordmark: 624 / 141,
};

// Background wallpapers: one for each part of the app. They are already dark
// and quiet, so they only ever act as a background.
export const art = {
  auth: require("../assets/graffiti/pano-lighthouse.jpg"), // login, welcome and sign-up (wide picture)
  // Photographs from Pixabay (18 Nov 2026), resized for the phone. Credits are in artCredit below.
  home: require("../assets/graffiti/photo-boat.jpg"), // a canoe with the Ghana flag
  campaigns: require("../assets/graffiti/photo-castle.jpg"), // Elmina Castle
  verify: require("../assets/graffiti/photo-mosque.jpg"), // Larabanga Mosque
  profile: require("../assets/graffiti/photo-harbour.jpg"), // fishing boats at the harbour
};
export type ArtName = keyof typeof art;

// How much black goes over each picture so the words stay easy to read.
export const artVeil: Record<ArtName, number> = {
  auth: 0.28,
  home: 0.28,
  campaigns: 0.28,
  verify: 0.28,
  profile: 0.3,
};

// The small credit shown at the very bottom of each picture. The wide login pictures are the owner's own.
export const artCredit: Partial<Record<ArtName, string>> = {
  home: "Photo by JD8727 on Pixabay",
  campaigns: "Photo by Afrikit-Africa on Pixabay",
  verify: "Photo by Afrikit-Africa on Pixabay",
  profile: "Photo by Afrikit-Africa on Pixabay",
};

// The first picture of the opening animation (the second one is art.auth).
export const splashFirst = require("../assets/graffiti/splash-wide-1.jpg"); // wide, Kwame Nkrumah Memorial
export const splashSecond = require("../assets/graffiti/splash-wide-2.jpg"); // wide, lighthouse

// A soft dark halo for text that sits directly on the graffiti.
export const textOnArt = {
  textShadowColor: "#000000",
  textShadowRadius: 8,
  textShadowOffset: { width: 0, height: 1 },
};
