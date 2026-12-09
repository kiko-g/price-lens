import { describe, expect, it } from "vitest"

import {
  claimHorizontalEdgeSwipe,
  claimHorizontalSwipe,
  shouldCloseSideMenu,
  shouldCommitEdgeSwipe,
  sideMenuWidth,
} from "@/lib/pwa/edge-swipe"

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

describe("side menu swipe", () => {
  it("claims only a leftward drag to close the open menu", () => {
    expect(claimHorizontalSwipe(-3, 2, "left")).toBeNull()
    expect(claimHorizontalSwipe(30, 2, "left")).toBe(false)
    expect(claimHorizontalSwipe(-6, 30, "left")).toBe(false)
    expect(claimHorizontalSwipe(-24, 6, "left")).toBe(true)
  })

  it("closes past 30% of the menu width or on a fast flick", () => {
    expect(shouldCloseSideMenu(0, 330, 200)).toBe(false)
    expect(shouldCloseSideMenu(60, 330, 400)).toBe(false)
    expect(shouldCloseSideMenu(100, 330, 400)).toBe(true)
    expect(shouldCloseSideMenu(40, 330, 60)).toBe(true)
  })

  it("is 85% of a phone and capped on wider screens", () => {
    expect(sideMenuWidth(390)).toBeCloseTo(331.5)
    expect(sideMenuWidth(820)).toBe(340)
  })
})
