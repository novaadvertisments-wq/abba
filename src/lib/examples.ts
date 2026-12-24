// Day 14f: the "i" guide for each screenshot. Short words plus an example picture of the app screen to capture.
// The pictures show WHERE to go and WHAT to include (poster, time, views), not what the post looks like.
// Services without a picture yet show the words only. Add a picture here when it arrives.
import { ImageSourcePropType } from "react-native";

import { ShotKind } from "./verification";

const POSTER_AND_OWN: Record<string, ImageSourcePropType | undefined> = {
  snapchat: require("../../assets/images/examples/snapchat-poster-views.jpg"),
  whatsapp: require("../../assets/images/examples/whatsapp-poster-views.jpg"),
  instagram: require("../../assets/images/examples/instagram-poster-views.jpg"),
  // facebook: later. TikTok and X poster-views pictures: if they come
};

const PROFILE: Record<string, ImageSourcePropType | undefined> = {
  tiktok: require("../../assets/images/examples/tiktok-profile.jpg"),
  x: require("../../assets/images/examples/x-profile.jpg"),
};

const DASHBOARD: Record<string, ImageSourcePropType | undefined> = {
  instagram: require("../../assets/images/examples/instagram-dashboard.jpg"),
};

// The service id may be like "instagram_post"; the screens belong to the app.
function baseOf(service: string): string {
  return service.split("_")[0];
}

export function exampleImage(service: string, kind: ShotKind): ImageSourcePropType | undefined {
  const base = baseOf(service);
  if (kind === "dashboard") return DASHBOARD.instagram;
  if (kind === "studio") return undefined; // no example picture for TikTok Studio yet
  if (kind === "profile") return PROFILE[base];
  if (kind === "poster_post") return undefined; // no example picture for an opened post yet
  return POSTER_AND_OWN[base];
}

// A few short lines, written for the app the Nova is using.
export function guideLines(service: string, kind: ShotKind, appName: string): string[] {
  const base = baseOf(service);
  if (kind === "dashboard") {
    return [
      "Open Instagram, go to your profile and tap Professional dashboard.",
      "Open the Performance tab. Choose All content and set the time to 30 days.",
      "Make sure Views and Viewers show at the top, and Views by content type (Posts, Stories, Reels) shows below.",
      "Take a screenshot. Do not edit it.",
    ];
  }
  if (kind === "studio") {
    return [
      "Open TikTok, tap Profile, then the menu and TikTok Studio. Open Analytics.",
      "Stay on the Overview tab and choose the last 28 days.",
      "Make sure Post views shows at the top and the dates are on the screen.",
      "Take a screenshot. Do not edit it.",
    ];
  }
  if (kind === "profile") {
    return [
      `Open your ${appName} profile page.`,
      "Make sure your name, your followers and the views on your recent posts are all on the screen.",
      base === "instagram" ? "Instagram does not show views on the profile, so only your name and followers are needed here." : base === "x" ? "Show your recent posts, 3 or more is best." : "Show your recent posts, 6 or more is best. If you have fewer, show what you have.",
      "Take a screenshot. Do not edit it.",
    ];
  }
  if (kind === "poster_post") {
    return [
      "Keep the ABBA poster post up for at least 24 hours. After that you can keep it or delete it.",
      `Open the poster post on its own page in ${appName}, so the poster and the date or time it was posted are clear on the screen.`,
      "Views are not needed for this one.",
      "Take a screenshot. Do not edit it.",
    ];
  }
  const where: Record<string, string> = {
    snapchat: "Open My Story and tap the story. The time posted shows at the top and the views (the eye) at the bottom.",
    whatsapp: "Open My status and swipe up on it. The time shows at the top and Viewed by at the bottom.",
    instagram: "Open the story and tap the viewers at the bottom left. The number of viewers shows with the picture.",
    facebook: "Open the story and swipe up. The viewers show at the bottom.",
    tiktok: "Open the post and look at the views under it.",
    x: "Open the post and look at the views under it.",
  };
  const poster = kind === "poster_views";
  const what = poster ? "the ABBA poster" : "your own story (not the ABBA poster)";
  return [
    where[base] ?? "Open the views screen for it.",
    poster
      ? `The screenshot must show ${what}, how long ago it was posted (at least 23 hours) and the number of views.`
      : `The screenshot must show ${what}. It must have been up for at least 23 hours, with the time posted and the number of views showing.`,
    "Take a screenshot. Do not edit it.",
  ];
}
