import { afterEach, describe, expect, it, vi } from "vitest";
import {
  dedupeByExternalId,
  fetchSamPage,
  mapSamNotice,
  samGovAdapter,
} from "@/lib/integrations/procurement/sam/client";

describe("mapSamNotice", () => {
  it("maps notice id and agency fields", () => {
    const mapped = mapSamNotice({
      noticeId: "SAM-ABC",
      title: "A/E Services",
      organizationName: "GSA",
      naicsCode: "541310",
      classificationCode: "C211",
      type: "Solicitation",
    });
    expect(mapped.externalId).toBe("SAM-ABC");
    expect(mapped.title).toBe("A/E Services");
    expect(mapped.agency).toBe("GSA");
    expect(mapped.naics).toContain("541310");
    expect(mapped.psc).toContain("C211");
    expect(mapped.isSynthetic).toBe(false);
  });
});

describe("dedupeByExternalId", () => {
  it("keeps first occurrence of duplicate externalIds", () => {
    const items = dedupeByExternalId([
      {
        sourceId: "sam_gov",
        externalId: "X1",
        title: "First",
        agency: null,
        location: null,
        postedAt: null,
        dueAt: null,
        naics: [],
        psc: [],
        setAside: null,
        estimatedValue: null,
        summary: null,
        noticeType: null,
        solicitationNumber: null,
        sourceUrl: null,
        isSynthetic: false,
        amendmentOfExternalId: null,
        rawMetadata: {},
      },
      {
        sourceId: "sam_gov",
        externalId: "X1",
        title: "Duplicate",
        agency: null,
        location: null,
        postedAt: null,
        dueAt: null,
        naics: [],
        psc: [],
        setAside: null,
        estimatedValue: null,
        summary: null,
        noticeType: null,
        solicitationNumber: null,
        sourceUrl: null,
        isSynthetic: false,
        amendmentOfExternalId: null,
        rawMetadata: {},
      },
      {
        sourceId: "sam_gov",
        externalId: "X2",
        title: "Other",
        agency: null,
        location: null,
        postedAt: null,
        dueAt: null,
        naics: [],
        psc: [],
        setAside: null,
        estimatedValue: null,
        summary: null,
        noticeType: null,
        solicitationNumber: null,
        sourceUrl: null,
        isSynthetic: false,
        amendmentOfExternalId: null,
        rawMetadata: {},
      },
    ]);
    expect(items).toHaveLength(2);
    expect(items[0]!.title).toBe("First");
    expect(items[1]!.externalId).toBe("X2");
  });
});

describe("fetchSamPage retries", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("retries on HTTP 500 then succeeds", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce({
          status: 500,
          ok: false,
          text: async () => "err",
        })
        .mockResolvedValueOnce({
          status: 200,
          ok: true,
          json: async () => ({
            opportunitiesData: [
              { noticeId: "N1", title: "Recovered notice", organizationName: "VA" },
            ],
            totalRecords: 1,
          }),
        }),
    );

    // Speed up sleep by stubbing timers? fetchSamPage uses real sleep — mock Date/backoff via short path
    // We can't easily skip sleep without exporting it; accept short wait by mocking sleep through fake timers
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const promise = fetchSamPage("test-key", { limit: 10, offset: 0 });
    await vi.runAllTimersAsync();
    const page = await promise;
    vi.useRealTimers();

    expect(page.items).toHaveLength(1);
    expect(page.items[0]!.externalId).toBe("N1");
    expect(page.retries).toBeGreaterThanOrEqual(1);
  });

  it("returns honest empty page when API key missing via adapter", async () => {
    const prev = process.env.SAM_GOV_API_KEY;
    delete process.env.SAM_GOV_API_KEY;
    const page = await samGovAdapter.search({ keywords: "architecture" });
    expect(page.items).toEqual([]);
    expect(page.meta?.configured).toBe(false);
    expect(String(page.meta?.message || "")).toMatch(/SAM_GOV_API_KEY/i);
    if (prev !== undefined) process.env.SAM_GOV_API_KEY = prev;
  });

  it("surfaces a clear 429 rate-limit message after retries", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        status: 429,
        ok: false,
        headers: { get: () => null },
        text: async () => "rate limited",
      }),
    );
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const promise = fetchSamPage("test-key", { limit: 10, offset: 0 });
    const expectation = expect(promise).rejects.toThrow(/rate limit|429/i);
    await vi.runAllTimersAsync();
    await expectation;
    vi.useRealTimers();
  });
});
