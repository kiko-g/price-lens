import { describe, expect, it } from "vitest"

import { claimHorizontalEdgeSwipe, shouldCommitEdgeSwipe } from "@/lib/pwa/edge-swipe"

describe("edge swipe back", () => {
  it("ignores a tap and a vertical move, and claims a rightward swipe", () => {
    expect(claimHorizontalEdgeSwipe(2, 1)).toBeNull()
    expect(claimHorizontalEdgeSwipe(4, 20)).toBe(false)
    expect(claimHorizontalEdgeSwipe(-30, 2)).toBe(false)
    expect(claimHorizontalEdgeSwipe(24, 6)).toBe(true)
  })

  it("commits past a third of the screen or on a fast flick", () => {
    expect(shouldCommitEdgeSwipe(0, 390, 200)).toBe(false)
    expect(shouldCommitEdgeSwipe(40, 390, 400)).toBe(false)
    expect(shouldCommitEdgeSwipe(140, 390, 400)).toBe(true)
    expect(shouldCommitEdgeSwipe(50, 390, 80)).toBe(true)
  })
})
