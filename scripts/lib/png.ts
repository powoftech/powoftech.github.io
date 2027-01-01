import { crc32, deflateSync } from "node:zlib"

function chunk(type: string, content: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, "latin1"), content])
  const length = Buffer.alloc(4)
  length.writeUInt32BE(content.length)
  const checksum = Buffer.alloc(4)
  checksum.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, checksum])
}

/** Four bytes for each pixel: red, green, blue and alpha. */
export interface Picture {
  width: number
  height: number
  data: Uint8Array
}

/** Packs a picture into a PNG file. */
export function packPng({ width, height, data }: Picture): Buffer {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  // Eight bits for each channel, and all four of them.
  header.set([8, 6], 8)

  // Each row says what it is compared with. Like the row above it, clouds compress best.
  const stride = width * 4
  const rows = Buffer.alloc((stride + 1) * height)
  for (let row = 0; row < height; row++) {
    rows[row * (stride + 1)] = 2
    for (let at = 0; at < stride; at++) {
      const above = row > 0 ? data[(row - 1) * stride + at]! : 0
      rows[row * (stride + 1) + 1 + at] = data[row * stride + at]! - above
    }
  }
  return Buffer.concat([
    Buffer.from("\x89PNG\r\n\x1a\n", "latin1"),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(rows, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ])
}
