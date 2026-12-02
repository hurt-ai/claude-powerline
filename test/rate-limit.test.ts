import { limitsFromHookData } from "../src/segments/rate-limit";
import { formatTimeUntil } from "../src/utils/formatters";
import type { ClaudeHookData } from "../src/utils/claude";

const base: ClaudeHookData = {
  hook_event_name: "Status",
  session_id: "limits",
  transcript_path: "/path/to/limits.jsonl",
  cwd: "/test/cwd",
  model: { id: "claude-opus-4-1", display_name: "Opus" },
  workspace: { current_dir: "/test/workspace", project_dir: "/test/project" },
};

describe("limitsFromHookData", () => {
  it("takes both windows from the engine input", () => {
    const resetsIn = Math.floor(Date.now() / 1000) + 2 * 3600;
    const limits = limitsFromHookData({
      ...base,
      rate_limits: {
        five_hour: { used_percentage: 23.5, resets_at: resetsIn },
        seven_day: { used_percentage: 41.2, resets_at: resetsIn + 86400 },
      },
    });

    expect(limits?.five_hour?.utilization).toBe(23.5);
    expect(limits?.seven_day?.utilization).toBe(41.2);
    expect(limits?.seven_day_sonnet).toBeNull();
  });

  it("converts resets_at from epoch seconds to a time the segment reads as hours ahead", () => {
    const resetsIn = Math.floor(Date.now() / 1000) + 2 * 3600 + 120;
    const limits = limitsFromHookData({
      ...base,
      rate_limits: { five_hour: { used_percentage: 10, resets_at: resetsIn } },
    });

    expect(new Date(limits!.five_hour!.resets_at!).getTime()).toBe(resetsIn * 1000);
    expect(formatTimeUntil(limits!.five_hour!.resets_at)).toMatch(/^2h/);
  });

  it("accepts a single window when the engine sends only one", () => {
    const limits = limitsFromHookData({
      ...base,
      rate_limits: { seven_day: { used_percentage: 5, resets_at: 2000000000 } },
    });

    expect(limits?.five_hour).toBeNull();
    expect(limits?.seven_day?.utilization).toBe(5);
  });

  it("returns null when the input has no rate_limits, so the fallback path runs", () => {
    expect(limitsFromHookData(base)).toBeNull();
    expect(limitsFromHookData(undefined)).toBeNull();
  });

  it("returns null for malformed rate_limits instead of showing garbage", () => {
    expect(limitsFromHookData({ ...base, rate_limits: {} })).toBeNull();
    expect(
      limitsFromHookData({
        ...base,
        rate_limits: { five_hour: { used_percentage: "x", resets_at: "y" } },
      } as unknown as ClaudeHookData)
    ).toBeNull();
  });
});
