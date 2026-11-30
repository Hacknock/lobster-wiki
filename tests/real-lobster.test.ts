import { expect, test, vi } from "vitest";
import { startWiki } from "./support/wiki-harness";

const lobsterUrl = new URL("../node_modules/@hacknock/lobster/dist/lobster.js", import.meta.url).href;

const files = {
  "header.md": "# Example Wiki",
  "footer.md": "Released under the MIT License.",
  "nav.md": "- [Introduction](?page=intro)\n- [Guide](?page=guide)\n- [Missing](?page=missing)",
  "content/intro.md": "# Introduction\n\n## Setup\n\n### Install {#custom-install}\n\n![Logo](images/logo.png)",
  "content/guide.md": "# Guide\n\n## Usage\n\nSee [the docs][docs].",
  "content/links.md": "## Links\n\n[docs]: https://example.com/docs",
};

async function openWiki(search?: string, expectConsoleErrors = false) {
  const wiki = await startWiki({
    files,
    search,
    config: { title: "Example", header: "./header.md", footer: "./footer.md", tableOfContents: true, lobsterUrl },
    expectConsoleErrors,
  });
  await wiki.started;
  const entries = () =>
    Array.from(wiki.document.querySelectorAll(".lbw-toc-item a"), (link) => ({
      text: link.textContent,
      href: link.getAttribute("href"),
      className: link.parentElement?.className,
    }));
  return { ...wiki, entries };
}

test("renders the header, footer, navigation and page with lobster.js", async () => {
  const wiki = await openWiki();
  expect(wiki.document.querySelector(".lbw-header-inner > h1.lbs-heading-1")?.textContent).toBe("Example Wiki");
  expect(wiki.document.querySelector(".lbw-footer > p.lbs-paragraph")?.textContent).toBe("Released under the MIT License.");
  expect(wiki.main().querySelector("h1.lbs-heading-1")?.textContent).toBe("Introduction");
  expect(wiki.activeLabels()).toEqual(["Introduction"]);
  expect(wiki.document.title).toBe("Introduction - Example");
});

test("builds the table of contents from the headings lobster.js renders", async () => {
  const wiki = await openWiki();
  expect(wiki.entries()).toEqual([
    { text: "Setup", href: "#setup", className: "lbw-toc-item lbw-toc-level-2 lbw-toc-depth-0" },
    { text: "Install", href: "#custom-install", className: "lbw-toc-item lbw-toc-level-3 lbw-toc-depth-1" },
  ]);
  expect(wiki.main().querySelector("h2")?.id).toBe("setup");
});

test("resolves image paths from the page file", async () => {
  const wiki = await openWiki();
  expect(wiki.main().querySelector("img.lbs-image")?.getAttribute("src")).toBe(
    "https://wiki.example/docs/content/images/logo.png"
  );
});

test("renders comma-separated pages as one document", async () => {
  const wiki = await openWiki("?page=guide,links");
  expect(wiki.main().querySelector('a[href="https://example.com/docs"]')?.textContent).toBe("the docs");
  expect(wiki.entries().map((entry) => entry.text)).toEqual(["Usage", "Links"]);
  expect(wiki.document.title).toBe("Guide - Example");
});

test("renders the next page after a sidebar link is clicked", async () => {
  const wiki = await openWiki();
  wiki.click('.lbw-sidebar a[href="?page=guide"]');
  await vi.waitFor(() => expect(wiki.main().querySelector("h1")?.textContent).toBe("Guide"));
  expect(wiki.url()).toBe("?page=guide");
  expect(wiki.activeLabels()).toEqual(["Guide"]);
  expect(wiki.entries().map((entry) => entry.text)).toEqual(["Usage"]);
});

test("shows a message when lobster.js cannot fetch the page", async () => {
  const wiki = await openWiki("?page=missing", true);
  expect(wiki.main().textContent).toBe("This page could not be loaded: missing");
  expect(wiki.document.querySelectorAll(".lbw-toc-item").length).toBe(0);
  expect(wiki.consoleError).toHaveBeenCalled();
});
