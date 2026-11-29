/**
 * All copy for the public landing page. Components read from here so the
 * text lives in one place.
 */

export const brandName = "DCLA Business Solutions";

export const contactDetails = {
  phone: "0968 261 8158",
  phoneHref: "tel:09682618158",
  email: "dclasolutions@gmail.com",
  emailHref: "mailto:dclasolutions@gmail.com",
  mainOffice: "Valencia City, Bukidnon, Philippines",
  satelliteOffice: "Bagontaas, Valencia City, Bukidnon",
} as const;

export type NavLink = { label: string; href: `#${string}` };

/** Shared by the navbar and the footer. */
export const navLinks: readonly NavLink[] = [
  { label: "Loans", href: "#loans" },
  { label: "How to apply", href: "#apply" },
  { label: "About us", href: "#about" },
  { label: "FAQ", href: "#faq" },
];

export const navbarContent = {
  homeLabel: `${brandName} home`,
  login: "Login",
  contact: "Contact DCLA",
  contactHref: "#contact",
  openMenu: "Open landing page navigation",
  closeMenu: "Close landing page navigation",
} as const;

export const seasonalGreetings = {
  bar: "Malipayong Pasko ug Bag-ong Tuig!",
  ribbon: "Malipayong Pasko!",
  footerBadge: "Malipayong Pasko ug Bag-ong Tuig gikan sa DCLA!",
} as const;

export const heroContent = {
  greeting: "Maayong adlaw!",
  eyebrow: "Serving Valencia City, Bukidnon since 2024",
  titleLead: "Financial support for women and growing",
  titleEmphasis: "businesses.",
  description:
    "DCLA Business Solutions provides accessible financial assistance to women, small entrepreneurs, market vendors, and working individuals who need support for livelihood, business, and other eligible financial needs.",
  primaryCta: { label: "See how to apply", href: "#apply" },
  secondaryCta: { label: "What we lend for", href: "#loans" },
} as const;

export const contactCardContent = {
  label: "Contact DCLA",
  title: "Have questions about our loan services?",
  description:
    "Get in touch with us directly to discuss eligible financial needs, lending terms, and the assessment process.",
  phoneLabel: "Phone",
  emailLabel: "Email",
  mainOfficeLabel: "Main location",
  satelliteOfficeLabel: "Satellite office",
  cta: "Contact us now",
} as const;

export type FactIcon = "calendar" | "pin" | "people";

export const factsContent = {
  label: "DCLA at a glance",
  items: [
    {
      icon: "calendar",
      title: "Since 2024",
      text: "Providing accessible financial assistance",
    },
    {
      icon: "pin",
      title: "2 offices",
      text: "Valencia City and Bagontaas, Bukidnon",
    },
    {
      icon: "people",
      title: "For women & entrepreneurs",
      text: "Market vendors, small business owners and working individuals",
    },
  ] as const satisfies readonly { icon: FactIcon; title: string; text: string }[],
};

export const loansContent = {
  title: "What we lend for",
  subline: "Para asa ang imong loan?",
  intro:
    "Whatever your purpose, our team is ready to discuss how DCLA can help.",
  helpLead: "Not sure which fits? ",
  helpLink: "Contact DCLA",
  helpTail: " and we will help guide the conversation.",
} as const;

export const loanTypes = [
  {
    name: "Business capital",
    description:
      "Support for small business owners who need additional funds for operations, inventory, or growth.",
  },
  {
    name: "Livelihood support",
    description:
      "Financial assistance for livelihood activities and income-generating opportunities.",
  },
  {
    name: "Working capital",
    description:
      "Support for micro-entrepreneurs who need funds to maintain or expand daily business operations.",
  },
  {
    name: "Personal financial needs",
    description:
      "Assistance for other eligible personal financial needs, subject to applicable lending terms.",
  },
  {
    name: "Other eligible needs",
    description:
      "For qualified financial needs that may be considered based on DCLA's lending policies and assessment.",
  },
] as const;

export const aboutContent = {
  missionTitle: "Our mission",
  mission:
    "To provide accessible and responsible financial assistance that helps women, small entrepreneurs, and working individuals support their livelihood, business activities, and everyday financial needs while promoting responsible borrowing, financial discipline, and consistent repayment.",
  visionTitle: "Our vision",
  vision:
    "To become a trusted financial services brand known for professional service, transparent transactions, responsible collection practices, and meaningful support for women, small entrepreneurs, families, and the communities we serve.",
  title: "Taga-Valencia, para sa Valencia.",
  subline: "From Valencia, for Valencia.",
  story:
    "DCLA Business Solutions began its lending operations in 2024 with the goal of providing accessible financial assistance to women, small entrepreneurs, and individuals seeking support for their financial and livelihood needs. Based in Valencia City, Bukidnon, with a satellite office in Bagontaas, DCLA builds relationships with clients through personalized service, clear payment arrangements, and responsible financial practices.",
} as const;

export const coreValues = [
  {
    name: "Trust",
    description:
      "Long-term relationships through honesty, reliability, and consistent service.",
  },
  {
    name: "Transparency",
    description:
      "Clear loan terms, payment arrangements, and open communication.",
  },
  {
    name: "Accountability",
    description:
      "Responsible borrowing, consistent repayment, and financial discipline.",
  },
  {
    name: "Empowerment",
    description:
      "Support for women and small entrepreneurs pursuing livelihood and business opportunities.",
  },
] as const;

export const galleryContent = {
  title: "Out in the community",
  subline: "Uban sa komunidad",
  description:
    "A glimpse into the activities, client engagement, and community initiatives of DCLA Business Solutions.",
  regionLabel: "DCLA activities photo gallery",
} as const;

export type ApplyStep = { title: string; description?: string };

export const applyContent = {
  title: "How to apply",
  subline: "Unsaon pag-apply?",
  prepareTitle: "What to prepare",
  note: "These are general requirements. Our team will confirm the exact documents needed for your application.",
} as const;

export const applySteps: readonly ApplyStep[] = [
  {
    title: "Apply / Inquire",
    description: "Reach out with basic details about your financial need.",
  },
  { title: "Assessment" },
  { title: "Approval" },
  { title: "Loan release" },
];

export const requirements = [
  "Valid government-issued identification",
  "Proof of income or source of funds",
  "Basic personal or business information",
  "Other documents as required by DCLA",
] as const;

export const faqContent = {
  title: "Common questions",
  subline: "Mga kasagarang pangutana",
  lead: "Wala diri ang imong pangutana? ",
  link: "Reach out to us",
} as const;

export const faqItems = [
  {
    question: "Who can apply for a loan?",
    answer:
      "DCLA serves women, small entrepreneurs, market vendors, and working individuals who need support for livelihood, business, and other eligible financial needs.",
  },
  {
    question: "What documents are required?",
    answer:
      "Generally: a valid government-issued ID, proof of income or source of funds, basic personal or business information, and other documents as required by DCLA. Our team will confirm the exact documents for your application.",
  },
  {
    question: "What types of financial needs can DCLA support?",
    answer:
      "Business capital, livelihood support, working capital, personal financial needs, and other eligible needs, subject to assessment.",
  },
  {
    question: "How can I contact DCLA?",
    answer:
      "Call, text or email us, or visit our main office in Valencia City or our satellite office in Bagontaas. All our contact details are at the bottom of this page.",
  },
] as const;

export const footerContent = {
  title: "Anhi lang sa opisina, or tawag lang.",
  tagline: "Empowering women. Building businesses. Changing lives.",
  getInTouchTitle: "Get in touch",
  getInTouchText: "Call or text the number above, or email us:",
  visitTitle: "Visit us",
  mainOfficeLabel: "Main office",
  satelliteOfficeLabel: "Satellite office",
  exploreTitle: "Explore",
  exploreLabel: "Footer",
  rights: "DCLA Business Solutions. All rights reserved.",
  backToTop: "Back to top ↑",
} as const;
