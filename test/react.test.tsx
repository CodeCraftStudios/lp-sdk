// @vitest-environment jsdom
import React from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { DashImage, LpImage } from "../src/react/DashImage.js";
import { DashVideo, LpVideo } from "../src/react/DashVideo.js";
import { LpImageManifest } from "../src/react/ImageManifest.js";
import * as reactIndex from "../src/react/index.js";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const file = {
  url: "https://cdn.example.test/store.jpg",
  lqip: "data:image/webp;base64,AAAA",
  variants_ready: true,
  variants: {
    webp: [
      { width: 1920, url: "https://cdn.example.test/store-1920.webp" },
      { width: 320, url: "https://cdn.example.test/store-320.webp" },
      { width: 1024, url: "https://cdn.example.test/store-1024.webp" },
      { width: 640, url: "https://cdn.example.test/store-640.webp" },
    ],
  },
};

const manifest = {
  "/images/hero.webp": { w: 1600, h: 900, widths: [320, 640, 1024, 1600], lqip: "data:image/webp;base64,BBBB" },
};

function html(el: React.ReactElement): string {
  return renderToStaticMarkup(el);
}

function attr(markup: string, name: string): string | null {
  const m = new RegExp(`\\s${name}="([^"]*)"`).exec(markup);
  return m ? m[1].replace(/&amp;/g, "&") : null;
}

let container: HTMLDivElement | null = null;
function mount(el: React.ReactElement): HTMLDivElement {
  container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(el));
  (container as any)._root = root;
  return container;
}
afterEach(() => {
  if (container) {
    act(() => (container as any)._root.unmount());
    container.remove();
    container = null;
  }
  delete process.env.NEXT_PUBLIC_ASSET_PREFIX;
});

describe("DashImage", () => {
  it("builds a sorted srcset, a >=1024 src, default sizes and lazy loading", () => {
    const out = html(<DashImage image={file} alt="Storefront" />);
    expect(attr(out, "srcSet") ?? attr(out, "srcset")).toBe(
      "https://cdn.example.test/store-320.webp 320w, https://cdn.example.test/store-640.webp 640w, " +
        "https://cdn.example.test/store-1024.webp 1024w, https://cdn.example.test/store-1920.webp 1920w"
    );
    expect(attr(out, "src")).toBe("https://cdn.example.test/store-1024.webp");
    expect(attr(out, "sizes")).toBe("100vw");
    expect(attr(out, "loading")).toBe("lazy");
    expect(attr(out, "decoding")).toBe("async");
    expect(attr(out, "alt")).toBe("Storefront");
    expect(out).toContain("background-image:url(&quot;data:image/webp;base64,AAAA&quot;)");
    expect(out).not.toMatch(/fetchpriority/i);
  });

  it("priority = eager + fetchpriority high; custom sizes pass through", () => {
    const out = html(<DashImage image={file} alt="" priority sizes="(min-width:1024px) 50vw, 100vw" />);
    expect(attr(out, "loading")).toBe("eager");
    expect(out).toMatch(/fetchpriority="high"/i);
    expect(attr(out, "sizes")).toBe("(min-width:1024px) 50vw, 100vw");
  });

  it("tops the ladder with the original when it is wider than every variant", () => {
    const out = html(<DashImage image={{ ...file, width: 4000 }} alt="" />);
    expect(attr(out, "srcSet") ?? attr(out, "srcset")).toMatch(/store\.jpg 4000w$/);
  });

  it("a bare src renders as a drop-in <img> with no srcset", () => {
    const out = html(<DashImage src="https://cdn.example.test/logo.svg" alt="Logo" width={120} height={40} />);
    expect(attr(out, "src")).toBe("https://cdn.example.test/logo.svg");
    expect(attr(out, "srcSet") ?? attr(out, "srcset")).toBeNull();
    expect(attr(out, "width")).toBe("120");
    expect(out).not.toContain("background-image");
  });

  it("accepts a URL string as image, upgrades protocol-relative URLs", () => {
    expect(attr(html(<DashImage image="//cdn.example.test/a.png" alt="" />), "src")).toBe("https://cdn.example.test/a.png");
  });

  it("renders nothing without a url", () => {
    expect(html(<DashImage image={null} alt="" />)).toBe("");
    expect(html(<DashImage image={{ url: "" }} alt="" />)).toBe("");
  });

  it("forwards attributes it does not consume", () => {
    const out = html(<DashImage src="/x.png" alt="" id="hero" title="t" data-test="y" aria-hidden="true" draggable={false} />);
    expect(attr(out, "id")).toBe("hero");
    expect(attr(out, "title")).toBe("t");
    expect(attr(out, "data-test")).toBe("y");
    expect(attr(out, "aria-hidden")).toBe("true");
    expect(attr(out, "draggable")).toBe("false");
  });

  it("fill covers the parent and drops width/height", () => {
    const out = html(<DashImage src="/x.png" alt="" fill width={10} height={10} />);
    expect(out).toContain("position:absolute");
    expect(attr(out, "width")).toBeNull();
  });

  it("upgrades a committed src from the manifest prop", () => {
    const out = html(<DashImage src="/images/hero.webp" alt="" manifest={manifest} />);
    expect(attr(out, "srcSet") ?? attr(out, "srcset")).toBe(
      "/_gen/img/images/hero-webp-320.webp 320w, /_gen/img/images/hero-webp-640.webp 640w, " +
        "/_gen/img/images/hero-webp-1024.webp 1024w, /_gen/img/images/hero-webp-1600.webp 1600w"
    );
    expect(attr(out, "src")).toBe("/_gen/img/images/hero-webp-1024.webp");
    expect(out).toContain("BBBB");
  });

  it("upgrades from <LpImageManifest> (no call-site change) and applies the asset prefix", () => {
    process.env.NEXT_PUBLIC_ASSET_PREFIX = "https://cdn.example.test/sites/abc/";
    const out = html(
      <LpImageManifest manifest={manifest}>
        <DashImage src="/images/hero.webp" alt="" />
        <DashImage image={{ url: "/images/hero.webp", lqip: "data:image/webp;base64,OWN" }} alt="" />
      </LpImageManifest>
    );
    expect(out).toContain("https://cdn.example.test/sites/abc/_gen/img/images/hero-webp-640.webp 640w");
    expect(out).toContain("OWN"); // the caller's own LQIP wins
  });

  it("leaves a path the manifest does not know alone", () => {
    const out = html(<DashImage src="/brand/logo.svg" alt="" manifest={manifest} />);
    expect(attr(out, "src")).toBe("/brand/logo.svg");
    expect(attr(out, "srcSet") ?? attr(out, "srcset")).toBeNull();
  });

  it("never re-cuts a platform file that already has variants", () => {
    const out = html(<DashImage image={{ ...file, url: "/images/hero.webp" }} alt="" manifest={manifest} />);
    expect(out).toContain("store-640.webp");
    expect(out).not.toContain("_gen");
  });

  it("falls back to the original, then to fallbackSrc, on load errors", () => {
    const el = mount(<DashImage image={file} alt="" fallbackSrc="/fallback.png" />);
    const img = () => el.querySelector("img")!;
    expect(img().getAttribute("srcset")).toContain("320w");
    act(() => {
      img().dispatchEvent(new Event("error"));
    });
    expect(img().getAttribute("srcset")).toBeNull();
    expect(img().getAttribute("src")).toBe("https://cdn.example.test/store.jpg");
    expect(img().style.backgroundImage).toBe("");
    act(() => {
      img().dispatchEvent(new Event("error"));
    });
    expect(img().getAttribute("src")).toBe("/fallback.png");
  });

  it("clears the blur once loaded and calls onLoad", () => {
    let loaded = 0;
    const el = mount(<DashImage image={file} alt="" onLoad={() => loaded++} />);
    const img = el.querySelector("img")!;
    expect(img.style.backgroundImage).toContain("AAAA");
    act(() => {
      img.dispatchEvent(new Event("load"));
    });
    expect(loaded).toBe(1);
    expect(el.querySelector("img")!.style.backgroundImage).toBe("");
  });

  it("LpImage is the same component", () => {
    expect(LpImage).toBe(DashImage);
    expect(reactIndex.DashImage).toBe(DashImage);
  });
});

describe("DashVideo", () => {
  const video = {
    url: "https://cdn.example.test/hero.mp4",
    poster: "https://cdn.example.test/hero.webp",
    poster_lqip: "data:image/webp;base64,CCCC",
    renditions: [
      { height: 1080, url: "https://cdn.example.test/hero-1080.mp4" },
      { height: 640, url: "https://cdn.example.test/hero-640.mp4" },
      { height: 2160, url: "https://cdn.example.test/hero-2160.mp4" },
    ],
  };

  it("plays the tallest rendition within maxHeight, with poster and lqip", () => {
    const out = html(<DashVideo video={video} muted loop playsInline />);
    expect(attr(out, "src")).toBe("https://cdn.example.test/hero-1080.mp4");
    expect(attr(out, "poster")).toBe("https://cdn.example.test/hero.webp");
    expect(out).toContain("CCCC");
    expect(attr(html(<DashVideo video={video} maxHeight={700} />), "src")).toBe("https://cdn.example.test/hero-640.mp4");
    expect(attr(html(<DashVideo video={video} maxHeight={100} />), "src")).toBe("https://cdn.example.test/hero-640.mp4");
  });

  it("is lazy by default (preload=metadata) but not when autoplaying or told otherwise", () => {
    expect(attr(html(<DashVideo src="/v.mp4" />), "preload")).toBe("metadata");
    expect(attr(html(<DashVideo src="/v.mp4" autoPlay muted />), "preload")).toBeNull();
    expect(attr(html(<DashVideo src="/v.mp4" preload="auto" />), "preload")).toBe("auto");
  });

  it("bare src, fragment, and no src at all", () => {
    expect(attr(html(<DashVideo src="/hero/backdrop.mp4" fragment="#t=3.2" />), "src")).toBe("/hero/backdrop.mp4#t=3.2");
    expect(attr(html(<DashVideo video="//cdn.example.test/x.mp4" />), "src")).toBe("https://cdn.example.test/x.mp4");
    expect(attr(html(<DashVideo />), "src")).toBeNull();
  });

  it("falls back from a failing rendition to the original url", () => {
    const el = mount(<DashVideo video={video} />);
    const v = () => el.querySelector("video")!;
    expect(v().getAttribute("src")).toBe("https://cdn.example.test/hero-1080.mp4");
    act(() => {
      v().dispatchEvent(new Event("error"));
    });
    expect(v().getAttribute("src")).toBe("https://cdn.example.test/hero.mp4");
  });

  it("forwards the ref and LpVideo is the same component", () => {
    const ref = React.createRef<HTMLVideoElement>();
    mount(<DashVideo ref={ref} src="/v.mp4" />);
    expect(ref.current).toBeInstanceOf(HTMLVideoElement);
    expect(LpVideo).toBe(DashVideo);
  });
});
