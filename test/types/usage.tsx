/**
 * Type tests: compiled against the BUILT declarations through the package's
 * own export map (self-reference by name), as a site would see them.
 */
import SiteClientDefault, { SiteClient, PLATFORM_NAME, SiteApiError, type DealCard, type GiveawayCard, type KlaviyoPerson, type SiteFile } from "lp-sdk";
import { createSiteClient } from "lp-sdk/server";
import { DashImage as DashImageFromSubpath, type DashImageData } from "lp-sdk/react/DashImage";
import { DashVideo as DashVideoFromSubpath } from "lp-sdk/react/DashVideo";
import { DashImage, DashVideo, LpImage, LpImageManifest, type ImageManifest } from "lp-sdk/react";
import { LpInsights, revalidateLocalPlug } from "lp-sdk/next";
import { buildSrcSet, maskKey } from "lp-sdk/utils";
import { createMedia } from "lp-sdk/media";
import generated from "lp-sdk/react/manifest.generated.js";

const lps = new SiteClient({ key: "lps-site-public-key-test-PLACEHOLDER0000000000", klaviyo: { publicKey: "", listId: "" } });
const same: typeof SiteClient = SiteClientDefault;
void same;
const server = createSiteClient();

async function calls() {
  const { content } = await lps.content.list({ section: "home" });
  const title: string | undefined = content[0]?.data.title;
  const file: SiteFile | null = await lps.files.get("hero");
  const deals: DealCard[] = (await lps.deals.list()).deals;
  const cards: GiveawayCard[] = (await lps.giveaways.list({ entry_token: "t" })).giveaways;
  const person: KlaviyoPerson = { email: "a@example.test" };
  await lps.klaviyo.entered(person, { id: cards[0].id });
  await lps.leads.submit({ name: "x" }, { honeypot: "" });
  await lps.forms.submit("contact", { email: "x" }, { meta: { page: "/" } });
  await server.categories.gallery("flower");
  lps.insights.init({ autoPageviews: false, autoClicks: true });
  const kind: "public" | "secret" = lps.kind;
  await revalidateLocalPlug();
  // @ts-expect-error: list() takes an options object, not a string
  await lps.content.list("home");
  // @ts-expect-error: unknown module
  lps.cart;
  return [title, file, deals, kind, PLATFORM_NAME, maskKey(lps.key), buildSrcSet([])];
}
void calls;

const err = new SiteApiError("x", { status: 404 });
const status: number | undefined = err.status;
void status;

const data: DashImageData = { url: "/a.png", variants_ready: true, variants: { webp: [{ width: 320, url: "/a-320.webp" }] } };
const manifest: ImageManifest = generated;
const { imageOf } = createMedia(manifest);

export const ui = (
  <LpImageManifest manifest={manifest}>
    <DashImage image={data} alt="" sizes="100vw" priority fill className="x" />
    <DashImage src="/logo.png" alt="" width={120} height={40} noBlur data-test="1" />
    <DashImage image="https://cdn.example.test/a.png" alt="" fallbackSrc="/f.png" />
    <DashImage image={imageOf("/hero.webp")} alt="" />
    <DashImageFromSubpath src="/x.png" alt="" />
    <LpImage src="/x.png" alt="" />
    <DashVideo video={{ url: "/v.mp4", renditions: [{ height: 720, url: "/v-720.mp4" }] }} autoPlay muted loop playsInline />
    <DashVideoFromSubpath src="/v.mp4" fragment="#t=1" />
    <LpInsights client={lps} />
    {/* @ts-expect-error: priority is a boolean */}
    <DashImage src="/x.png" priority="yes" />
    {/* @ts-expect-error: LpInsights needs a client */}
    <LpInsights />
  </LpImageManifest>
);
