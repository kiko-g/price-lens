import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import sharp from "sharp"
import { renderBrandMark } from "../src/lib/brand/render-mark"
import { getLinceMarkDefaults } from "../src/lib/brand/mark"

// to-ico does not publish a TypeScript declaration.
const toIco: (images: Buffer[]) => Promise<Buffer> = require("to-ico")
const root = process.cwd()
const publicDir = join(root, "public")
const sizes = [
  [16, "favicon-16x16.png"],
  [32, "favicon-32x32.png"],
  [180, "apple-touch-icon.png"],
  [192, "android-chrome-192x192.png"],
  [512, "android-chrome-512x512.png"],
] as const

async function main() {
  const mark = await renderBrandMark(getLinceMarkDefaults(), { tile: true })
  await Promise.all(["favicon.svg", "lince-mark.svg"].map((name) => writeFile(join(publicDir, name), mark)))
  await mkdir(join(publicDir, "icons"), { recursive: true })
  const icons = await Promise.all(
    sizes.map(async ([size, name]) => {
      const png = await sharp(Buffer.from(mark), { density: 576 }).resize(size).png().toBuffer()
      await writeFile(join(publicDir, "icons", name), png)
      return png
    }),
  )
  await writeFile(join(publicDir, "favicon.ico"), await toIco(icons.slice(0, 2)))

  for (const [width, height, path] of [
    [1200, 630, "public/og.jpg"],
    [1024, 500, "mobile/android-twa/play-listing/feature-graphic.png"],
  ] as const) {
    const size = Math.round(height * 0.38)
    const margin = Math.round(width * 0.08)
    const art = `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="#171717"/>
      <g font-family="DejaVu Sans,sans-serif" fill="#f5f3ee">
        <text x="${margin}" y="${height * 0.49}" font-size="${height * 0.2}" font-weight="bold">Lince</text>
        <text x="${margin}" y="${height * 0.65}" font-size="${height * 0.052}">Compara preços de supermercado.</text>
        <text x="${margin}" y="${height * 0.74}" font-size="${height * 0.052}" fill="#ff996c">Descobre o que baixou.</text>
      </g></svg>`
    const logo = await sharp(Buffer.from(mark), { density: 576 }).resize(size).png().toBuffer()
    await sharp(Buffer.from(art))
      .composite([{ input: logo, left: width - margin - size, top: Math.round((height - size) / 2) }])
      .toFile(join(root, path))
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
