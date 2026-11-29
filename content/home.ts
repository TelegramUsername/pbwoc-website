/**
 * Numbers shown on the home page under "So far". Updated by hand. While both are null
 * the section is left out, so the page never shows a placeholder.
 */
export const SO_FAR: { projects: number | null; organisations: number | null } = {
  projects: null,
  organisations: null,
};

export const APART = [
  {
    title: "Maintainers come first",
    body: "Project maintainers handpick their contributors, guide their journey and decide what they should contribute.",
  },
  {
    title: "Real Projects, Real Impact",
    body: "Every selected project is thoroughly reviewed to ensure you're contributing to something worth building.",
  },
  {
    title: "People Over Points",
    body: "We don't believe great developers should be measured by the number of pull requests they make. Your impact matters more than your activity.",
  },
  {
    title: "Open source rules",
    body: "Anyone, from anywhere in the world, can work on any issue in the December window. However, each project's own contribution guidelines take priority.",
  },
  {
    title: "Rewards through nominations",
    body: "Each maintainer receives a predetermined number of nomination slots, agreed upon in advance. For example: an organisation may receive five slots, while an individual project may receive one.",
  },
];

export const ROLES = [
  {
    role: "Maintainer (Mentor)",
    who: [
      "Register your organisation or project",
      "Select your contributors by reviewing their proposals",
      "Decide what they should work on",
    ],
    gets: [
      "Contributors who genuinely improve your project",
      "Moderation of spam",
      "Help with documentation, security basics and contributing guidelines",
      "Promotion on Hacker News, Reddit and LinkedIn",
      "An invitation to the Bengaluru maintainers' meetup",
      "PBWoC merchandise",
      "A short report on your project's activities during the event",
    ],
  },
  {
    role: "Contributor",
    who: [
      "Anyone 18 years of age or older by 10th January can participate",
      "Contributors are selected by maintainers after the December contribution window, based on the quality of their contributions",
    ],
    gets: [
      "A maintainer who sets goals and reviews your work",
      "Honest, written feedback",
      "A certificate listing what you shipped",
      "A PBWoC jacket and goodies if nominated",
    ],
  },
  {
    role: "Moderator",
    who: ["Point Blank volunteers"],
    gets: ["Handle obvious spam and code of conduct issues"],
  },
  {
    role: "Organisers",
    who: ["Point Blank"],
    gets: [
      "Check every project themselves",
      "Agree on contributor numbers and nomination slots with each maintainer",
      "Review the nominations",
      "Publish the final report",
    ],
  },
  {
    role: "Sponsor",
    who: ["Individuals or organisations contributing through the donation form"],
    gets: ["Featured on the site", "Fund jackets and goodies"],
  },
];
