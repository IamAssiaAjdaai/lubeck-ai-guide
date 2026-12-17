// Minimal typing for the only qrcode API CITYWALK uses (server-side SVG, #516).
// Kept local so no @types package is needed.
declare module "qrcode" {
  type SvgOptions = Readonly<{
    type: "svg";
    errorCorrectionLevel?: "L" | "M" | "Q" | "H";
    margin?: number;
    width?: number;
  }>;
  const QRCode: { toString(text: string, options: SvgOptions): Promise<string> };
  export default QRCode;
}
