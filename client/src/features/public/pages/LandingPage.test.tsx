import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { theme } from "../../../theme/theme";
import LandingPage from "./LandingPage";

class MockPreloadImage {
  decoding = "auto";
  onerror: (() => void) | null = null;
  onload: (() => void) | null = null;

  set src(_value: string) {
    queueMicrotask(() => this.onload?.());
  }

  decode() {
    return Promise.resolve();
  }

  setAttribute() {}
}

function renderLandingPage() {
  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    </ThemeProvider>,
  );
}

const PHONE = "0968 261 8158";
const EMAIL = "dclasolutions@gmail.com";
const MAIN_OFFICE = "Valencia City, Bukidnon, Philippines";
const SATELLITE_OFFICE = "Bagontaas, Valencia City, Bukidnon";

describe("LandingPage", () => {
  beforeEach(() => {
    vi.stubGlobal("Image", MockPreloadImage);
    vi.stubEnv("VITE_FORCE_CHRISTMAS", "off");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("renders every section with its id, in order", () => {
    renderLandingPage();

    const ids = ["home", "loans", "about", "activities", "apply", "faq", "contact"];
    const sections = ids.map((id) => {
      const element = document.getElementById(id);
      expect(element, `#${id}`).not.toBeNull();
      return element as HTMLElement;
    });

    sections.slice(1).forEach((section, index) => {
      expect(
        sections[index].compareDocumentPosition(section) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });
    expect(document.getElementById("contact")?.tagName).toBe("FOOTER");
    expect(
      screen.getByRole("region", { name: "DCLA at a glance" }),
    ).toBeInTheDocument();
  }, 15_000);

  it("renders the hero heading", () => {
    renderLandingPage();

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Financial support for women and growing businesses.",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Maayong adlaw!")).toBeInTheDocument();
  });

  it("links the primary navigation to the new section ids", () => {
    renderLandingPage();

    const expected = [
      ["Loans", "#loans"],
      ["How to apply", "#apply"],
      ["About us", "#about"],
      ["FAQ", "#faq"],
    ] as const;

    [
      screen.getByRole("navigation", { name: "Landing page" }),
      screen.getByRole("navigation", { name: "Footer" }),
    ].forEach((navigation) => {
      const links = within(navigation).getAllByRole("link");
      expect(links.map((link) => link.textContent)).toEqual(
        expected.map(([label]) => label),
      );
      expected.forEach(([label, href]) => {
        expect(
          within(navigation).getByRole("link", { name: label }),
        ).toHaveAttribute("href", href);
      });
    });
  });

  it("keeps Login on its current destination and points Contact DCLA at #contact", () => {
    renderLandingPage();

    expect(screen.getByRole("banner")).toHaveClass("MuiAppBar-positionSticky");
    screen.getAllByRole("link", { name: "Login" }).forEach((link) => {
      expect(link).toHaveAttribute("href", "/login");
    });
    const contactLinks = screen.getAllByRole("link", { name: "Contact DCLA" });
    expect(contactLinks.length).toBeGreaterThan(0);
    contactLinks.forEach((link) => {
      expect(link).toHaveAttribute("href", "#contact");
    });
  });

  it("opens and closes the mobile drawer with the same items", async () => {
    renderLandingPage();

    fireEvent.click(
      screen.getByRole("button", { name: "Open landing page navigation" }),
    );

    const mobileNavigation = screen.getByRole("navigation", {
      name: "Landing page mobile",
    });
    ["Loans", "How to apply", "About us", "FAQ"].forEach((label) => {
      expect(
        within(mobileNavigation).getByRole("link", { name: label }),
      ).toBeVisible();
    });
    const drawer = mobileNavigation.closest(".MuiDrawer-paper") as HTMLElement;
    expect(within(drawer).getByRole("link", { name: "Login" })).toHaveAttribute(
      "href",
      "/login",
    );
    expect(
      within(drawer).getByRole("link", { name: "Contact DCLA" }),
    ).toHaveAttribute("href", "#contact");

    fireEvent.click(
      screen.getByRole("button", { name: "Close landing page navigation" }),
    );
    await waitFor(() => {
      expect(
        screen.queryByRole("navigation", { name: "Landing page mobile" }),
      ).not.toBeInTheDocument();
    });
  }, 15_000);

  it("shows phone, email and both offices in the hero contact card", () => {
    renderLandingPage();

    const card = screen.getByTestId("hero-contact-card");
    expect(within(card).getByText(PHONE)).toBeInTheDocument();
    expect(within(card).getByText(EMAIL)).toHaveAttribute(
      "href",
      `mailto:${EMAIL}`,
    );
    expect(within(card).getByText(MAIN_OFFICE)).toBeInTheDocument();
    expect(within(card).getByText(SATELLITE_OFFICE)).toBeInTheDocument();
    expect(
      within(card).getByRole("link", { name: "Contact us now" }),
    ).toHaveAttribute("href", "tel:09682618158");
  });

  it("shows the phone number exactly twice and no office hours", () => {
    const { container } = renderLandingPage();

    const phoneMentions = screen.getAllByText(PHONE);
    expect(phoneMentions).toHaveLength(2);
    phoneMentions.forEach((element) => {
      expect(element.closest("a")).toHaveAttribute("href", "tel:09682618158");
    });
    expect(
      within(document.getElementById("contact") as HTMLElement).getByRole(
        "link",
        { name: PHONE },
      ),
    ).toBeInTheDocument();
    expect(container).not.toHaveTextContent(/office hours|placeholder/i);
  });

  it("lists all five loan types without an inquiry form", () => {
    const { container } = renderLandingPage();

    const list = screen.getByRole("list", { name: "Loan types" });
    [
      "Business capital",
      "Livelihood support",
      "Working capital",
      "Personal financial needs",
      "Other eligible needs",
    ].forEach((name) => {
      expect(within(list).getByRole("heading", { name })).toBeVisible();
    });
    expect(within(list).getAllByRole("listitem")).toHaveLength(5);
    expect(container.querySelector("form")).toBeNull();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("opens one FAQ answer at a time, first one open by default", () => {
    renderLandingPage();

    const first = screen.getByRole("button", {
      name: "Who can apply for a loan?",
    });
    const second = screen.getByRole("button", {
      name: "What documents are required?",
    });

    expect(first).toHaveAttribute("aria-expanded", "true");
    expect(second).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByText(/^DCLA serves women, small entrepreneurs/)).toBeVisible();

    fireEvent.click(second);
    expect(second).toHaveAttribute("aria-expanded", "true");
    expect(first).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByText(/^DCLA serves women, small entrepreneurs/),
    ).not.toBeVisible();

    fireEvent.click(second);
    expect(second).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.getByText(/All our contact details are at the bottom/),
    ).not.toBeVisible();
  });

  it("keeps the pooled activities gallery between About and How to apply", async () => {
    renderLandingPage();

    const gallery = screen.getByRole("region", {
      name: "DCLA activities photo gallery",
    });

    await waitFor(() => {
      expect(gallery.querySelectorAll("img")).toHaveLength(10);
    });

    expect(gallery).toHaveAttribute("data-visible-slot-count", "10");
    expect(gallery).toHaveAttribute("data-ready-buffer-target", "4");
    expect(gallery).toHaveAttribute("data-ready-count", "4");
    within(gallery)
      .getAllByRole("img")
      .forEach((image) => {
        expect(image).toHaveAttribute("decoding", "async");
        expect(image).toHaveAttribute("alt", expect.not.stringMatching(/^$/));
      });
    expect(
      screen.getByRole("heading", { name: /Out in the community/ }),
    ).toBeInTheDocument();
  });

  it("hides every seasonal element outside Christmas mode", () => {
    const { container } = renderLandingPage();

    expect(
      screen.queryByText("Malipayong Pasko ug Bag-ong Tuig!"),
    ).not.toBeInTheDocument();
    [
      "christmas-lights-navbar",
      "hero-christmas-decor",
      "hero-card-ribbon",
      "apply-christmas-decor",
      "dusk-lights",
      "footer-christmas-badge",
    ].forEach((testId) => {
      expect(screen.queryByTestId(testId)).not.toBeInTheDocument();
    });
    expect(container.firstElementChild).toHaveAttribute(
      "data-season",
      "regular",
    );
  });

  it("shows the seasonal elements when Christmas mode is forced on", () => {
    vi.stubEnv("VITE_FORCE_CHRISTMAS", "on");
    renderLandingPage();

    expect(
      screen.getByText("Malipayong Pasko ug Bag-ong Tuig!"),
    ).toBeInTheDocument();
    [
      "christmas-lights-navbar",
      "hero-christmas-decor",
      "hero-card-ribbon",
      "apply-christmas-decor",
      "dusk-lights",
      "footer-christmas-badge",
    ].forEach((testId) => {
      expect(screen.getByTestId(testId)).toBeInTheDocument();
    });
    expect(screen.getAllByTestId("parol")).toHaveLength(6);
    // Seasonal copy never adds another phone mention.
    expect(screen.getAllByText(PHONE)).toHaveLength(2);
  });
});
