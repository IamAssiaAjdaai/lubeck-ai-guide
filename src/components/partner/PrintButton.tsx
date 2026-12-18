"use client";

export function PrintButton() {
  return <button className="button-secondary min-h-11 px-4" onClick={() => window.print()} type="button">Print or save as PDF</button>;
}
