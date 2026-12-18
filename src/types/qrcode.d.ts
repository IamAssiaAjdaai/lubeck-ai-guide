// Minimal typing for the qrcode API CITYWALK uses (server-side SVG #516, modules #491).
// Kept local so no @types package is needed.
declare module "qrcode" {
  type SvgOptions = Readonly<{
    type: "svg";
    errorCorrectionLevel?: "L" | "M" | "Q" | "H";
    margin?: number;
    width?: number;
  }>;
  type Modules = Readonly<{ size: number; data: Uint8Array }>;
  const QRCode: {
    toString(text: string, options: SvgOptions): Promise<string>;
    create(text: string, options: Pick<SvgOptions, "errorCorrectionLevel">): Readonly<{ modules: Modules }>;
  };
  export default QRCode;
}
