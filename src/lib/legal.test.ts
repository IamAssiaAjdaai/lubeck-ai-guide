import { describe, expect, it } from "vitest";

import { getLegalOperator, isValidLegalPhone, legalPhoneHref, legalRobots } from "@/lib/legal";

describe("legal operator configuration", () => {
  it.each(["CITYWALK_LEGAL_REGISTER_NAME", "CITYWALK_LEGAL_REGISTER_NUMBER"])("rejects a partial register pair: %s", (field) => {
    const operator = getLegalOperator({
      CITYWALK_LEGAL_ENTITY_TYPE: "individual",
      CITYWALK_LEGAL_OPERATOR_NAME: "Synthetic Operator",
      CITYWALK_LEGAL_OPERATOR_STREET_ADDRESS: "Synthetic Street 1",
      CITYWALK_LEGAL_OPERATOR_POSTAL_CITY: "12345 Synthetic City",
      CITYWALK_LEGAL_OPERATOR_COUNTRY: "Germany",
      [field]: "Synthetic registration",
    });
    expect(operator.isConfigured).toBe(false);
    expect(legalRobots(operator).index).toBe(false);
  });
  it("fails closed when the public operator identity is missing", () => {
    const operator = getLegalOperator({});

    expect(operator.isConfigured).toBe(false);
    expect(operator.missingRequiredFields).toEqual([
      "operator type",
      "operator name",
      "street address",
      "postal code and city",
      "country",
    ]);
    expect(legalRobots(operator)).toEqual({ index: false, follow: false });
  });

  it("accepts a complete individual operator identity", () => {
    const operator = getLegalOperator({
      CITYWALK_LEGAL_ENTITY_TYPE: "individual",
      CITYWALK_LEGAL_OPERATOR_NAME: "Example Operator",
      CITYWALK_LEGAL_OPERATOR_STREET_ADDRESS: "Example Street 1",
      CITYWALK_LEGAL_OPERATOR_POSTAL_CITY: "12345 Example City",
      CITYWALK_LEGAL_OPERATOR_COUNTRY: "Germany",
    });

    expect(operator.isConfigured).toBe(true);
    expect(operator.missingRequiredFields).toEqual([]);
    expect(legalRobots(operator)).toEqual({ index: false, follow: false });
    expect(operator.publicationApproved).toBe(false);
  });

  it("requires a representative for a company operator", () => {
    const incomplete = getLegalOperator({
      CITYWALK_LEGAL_ENTITY_TYPE: "company",
      CITYWALK_LEGAL_OPERATOR_NAME: "Example GmbH",
      CITYWALK_LEGAL_OPERATOR_STREET_ADDRESS: "Example Street 1",
      CITYWALK_LEGAL_OPERATOR_POSTAL_CITY: "12345 Example City",
      CITYWALK_LEGAL_OPERATOR_COUNTRY: "Germany",
    });

    expect(incomplete.isConfigured).toBe(false);
    expect(incomplete.missingRequiredFields).toContain("legal representative");

    const complete = getLegalOperator({
      CITYWALK_LEGAL_ENTITY_TYPE: "company",
      CITYWALK_LEGAL_OPERATOR_NAME: "Example GmbH",
      CITYWALK_LEGAL_OPERATOR_STREET_ADDRESS: "Example Street 1",
      CITYWALK_LEGAL_OPERATOR_POSTAL_CITY: "12345 Example City",
      CITYWALK_LEGAL_OPERATOR_COUNTRY: "Germany",
      CITYWALK_LEGAL_REPRESENTATIVE: "Example Person",
    });

    expect(complete.isConfigured).toBe(true);
  });

  it("normalizes empty optional register and VAT values away", () => {
    const operator = getLegalOperator({
      CITYWALK_LEGAL_ENTITY_TYPE: "individual",
      CITYWALK_LEGAL_OPERATOR_NAME: "Example Operator",
      CITYWALK_LEGAL_OPERATOR_STREET_ADDRESS: "Example Street 1",
      CITYWALK_LEGAL_OPERATOR_POSTAL_CITY: "12345 Example City",
      CITYWALK_LEGAL_OPERATOR_COUNTRY: "Germany",
      CITYWALK_LEGAL_REGISTER_NAME: "   ",
      CITYWALK_LEGAL_REGISTER_NUMBER: "",
      CITYWALK_LEGAL_VAT_ID: " ",
    });

    expect(operator).not.toHaveProperty("registerName");
    expect(operator).not.toHaveProperty("registerNumber");
    expect(operator).not.toHaveProperty("vatId");
  });
});

describe("optional legal phone", () => {
  const complete = {
    CITYWALK_LEGAL_ENTITY_TYPE: "individual",
    CITYWALK_LEGAL_OPERATOR_NAME: "Synthetic Operator",
    CITYWALK_LEGAL_OPERATOR_STREET_ADDRESS: "Synthetic Street 1",
    CITYWALK_LEGAL_OPERATOR_POSTAL_CITY: "12345 Synthetic City",
    CITYWALK_LEGAL_OPERATOR_COUNTRY: "Germany",
  };

  it("keeps the current behaviour when the phone is unset or blank", () => {
    for (const phone of [undefined, "", "   "]) {
      const operator = getLegalOperator({ ...complete, CITYWALK_LEGAL_PHONE: phone });
      expect(operator.isConfigured).toBe(true);
      expect(operator.missingRequiredFields).toEqual([]);
      expect(operator).not.toHaveProperty("phone");
    }
  });

  it("exposes a valid international phone number, trimmed", () => {
    const operator = getLegalOperator({ ...complete, CITYWALK_LEGAL_PHONE: "  +49 451 0000000 " });
    expect(operator.isConfigured).toBe(true);
    expect(operator.phone).toBe("+49 451 0000000");
  });

  it("fails closed on a malformed phone number without echoing it", () => {
    const operator = getLegalOperator({ ...complete, CITYWALK_LEGAL_PHONE: "0451 0000000" });
    expect(operator.isConfigured).toBe(false);
    expect(operator).not.toHaveProperty("phone");
    expect(operator.missingRequiredFields).toEqual(["valid phone number (international format, e.g. +49 451 1234567)"]);
    expect(operator.missingRequiredFields.join(" ")).not.toContain("0451 0000000");
  });

  it.each([
    ["+49 451 0000000", true],
    ["+49 (0)451 000-0000", true],
    ["+49/451/0000000", true],
    ["+4945100000000000", false],
    ["+49 12", false],
    ["0451 0000000", false],
    ["+49 451 0000000 ext. 2", false],
    ["tel:+494510000000", false],
  ])("validates %j as %s", (value, valid) => {
    expect(isValidLegalPhone(value)).toBe(valid);
  });

  it("builds a dialable tel: link from the displayed number", () => {
    expect(legalPhoneHref("+49 (0)451 000-0000")).toBe("tel:+4904510000000");
    expect(legalPhoneHref("+49 451 0000000")).toBe("tel:+494510000000");
  });
});

it("rejects draft identity placeholders even when the approval flag is set", () => {
  const operator = getLegalOperator({
    CITYWALK_LEGAL_ENTITY_TYPE: "individual",
    CITYWALK_LEGAL_OPERATOR_NAME: "[FULL LEGAL NAME OF THE PROPRIETOR]",
    CITYWALK_LEGAL_OPERATOR_STREET_ADDRESS: "[BUSINESS STREET ADDRESS]",
    CITYWALK_LEGAL_OPERATOR_POSTAL_CITY: "[POSTAL CODE AND CITY]",
    CITYWALK_LEGAL_OPERATOR_COUNTRY: "Germany",
    CITYWALK_LEGAL_PUBLICATION_APPROVED: "1",
  });
  expect(operator.isConfigured).toBe(false);
  expect(operator.missingRequiredFields).toEqual(["operator name", "street address", "postal code and city"]);
});
