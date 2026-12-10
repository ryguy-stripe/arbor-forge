import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import NotFound from "@/app/not-found";
import { AppFrame } from "@/components/AppFrame";
import { SandBand } from "@/components/SandBand";

type El = ReactElement<{ children?: unknown; footer?: boolean; height?: string }>;

describe("404 page", () => {
  it("is the tan pixel scene in a full-height frame", () => {
    const el = NotFound() as El;
    expect(el.type).toBe(SandBand);
    const frame = el.props.children as El;
    expect(frame.type).toBe(AppFrame);
    expect(frame.props.footer).toBe(false);
    expect(frame.props.height).toBe("fill");
  });
});
