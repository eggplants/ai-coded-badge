declare module 'anafanafo' {
  /** Width in pixels of `text` set in `font`, from a table of character widths. */
  export default function anafanafo(
    text: string,
    options?: {
      font?: '10px Verdana' | 'bold 10px Verdana' | '11px Verdana' | 'bold 11px Helvetica'
      /** Measure characters missing from the table as an "m" instead of throwing */
      guess?: boolean
    },
  ): number
}
