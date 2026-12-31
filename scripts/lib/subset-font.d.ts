declare module "subset-font" {
  interface Options {
    targetFormat?: "sfnt" | "woff" | "woff2"
    /** Fixes a variable font's axes, each at one value. */
    variationAxes?: Record<string, number>
  }
  export default function subsetFont(font: Buffer, text: string, options?: Options): Promise<Buffer>
}
