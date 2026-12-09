import type { PageProfileInput } from "@app/shared";

export type { PageProfileInput };

export type Presence = PageProfileInput["presence"];

export const PAGE_PROFILE_DEFAULT: PageProfileInput = {
  primaryGoal: "followers",
  secondaryGoal: null,
  niche: "",
  audience: "",
  pillars: ["", "", ""],
  language: "it",
  presence: "on_camera",
  capacity: { hoursPerWeek: 4, videosPerWeek: 3, shootDays: ["lun"] },
  constraints: { bannedTopics: [], bannedClaims: [], bannedWords: [] },
  voiceSamples: [],
  brandKit: {
    primaryColor: "#4b3ad6",
    secondaryColor: "#c4f542",
    textColor: "#15140f",
    fontFamily: "Inter",
    logoUrl: null,
  },
};
