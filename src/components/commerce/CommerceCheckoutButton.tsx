/** Keep the existing caller contract while offering no Web purchase action. */
export function CommerceCheckoutButton(props: Readonly<{
  priceId: number;
  locale: string;
  label: string;
  loadingLabel: string;
  errorLabel: string;
  analytics?: Readonly<Record<string, string | number>>;
  resumePath?: string;
}>) {
  void props;
  return <p lang="en" className="mt-4 text-sm">Purchases are available only in the CITYWALK iOS and Android apps.</p>;
}
