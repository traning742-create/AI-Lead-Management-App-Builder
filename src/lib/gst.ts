export interface IndianStateOption {
  code: string;
  name: string;
}

export const INDIAN_GST_STATES: IndianStateOption[] = [
  { code: "01", name: "Jammu & Kashmir" },
  { code: "02", name: "Himachal Pradesh" },
  { code: "03", name: "Punjab" },
  { code: "04", name: "Chandigarh" },
  { code: "05", name: "Uttarakhand" },
  { code: "06", name: "Haryana" },
  { code: "07", name: "Delhi" },
  { code: "08", name: "Rajasthan" },
  { code: "09", name: "Uttar Pradesh" },
  { code: "10", name: "Bihar" },
  { code: "11", name: "Sikkim" },
  { code: "12", name: "Arunachal Pradesh" },
  { code: "13", name: "Nagaland" },
  { code: "14", name: "Manipur" },
  { code: "15", name: "Mizoram" },
  { code: "16", name: "Tripura" },
  { code: "17", name: "Meghalaya" },
  { code: "18", name: "Assam" },
  { code: "19", name: "West Bengal" },
  { code: "20", name: "Jharkhand" },
  { code: "21", name: "Odisha" },
  { code: "22", name: "Chhattisgarh" },
  { code: "23", name: "Madhya Pradesh" },
  { code: "24", name: "Gujarat" },
  { code: "26", name: "Dadra & Nagar Haveli and Daman & Diu" },
  { code: "27", name: "Maharashtra" },
  { code: "29", name: "Karnataka" },
  { code: "30", name: "Goa" },
  { code: "31", name: "Lakshadweep" },
  { code: "32", name: "Kerala" },
  { code: "33", name: "Tamil Nadu" },
  { code: "34", name: "Puducherry" },
  { code: "35", name: "Andaman & Nicobar Islands" },
  { code: "36", name: "Telangana" },
  { code: "37", name: "Andhra Pradesh" },
  { code: "38", name: "Ladakh" },
];

export function getStateNameByCode(code: string | null | undefined): string {
  if (!code) return "Unknown";
  const found = INDIAN_GST_STATES.find((s) => s.code === code.trim());
  return found ? `${found.code} - ${found.name}` : code;
}

export function round2(num: number): number {
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

export function formatINR(value: number | string | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return "₹0.00";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export interface ProformaLineInput {
  product_id?: string | null;
  item_name: string;
  description?: string | null;
  hsn_sac_code: string;
  quantity: number;
  unit: "PCS" | "KG" | "BOX" | "NOS" | "SET";
  unit_price: number;
  discount_percent: number;
  tax_rate: number;
}

export interface ComputedProformaLine extends ProformaLineInput {
  taxable_amount: number;
  cgst_amount: number;
  sgst_amount: number;
  igst_amount: number;
  line_total: number;
}

export interface ComputedProformaTotals {
  is_intra_state: boolean;
  items: ComputedProformaLine[];
  subtotal: number;
  cgst_total: number;
  sgst_total: number;
  igst_total: number;
  round_off: number;
  grand_total: number;
}

/**
 * Automated Indian GST calculation engine.
 * Intra-state (seller_state_code === buyer_state_code) -> 50/50 CGST + SGST.
 * Inter-state -> 100% IGST.
 */
export function computeProformaTaxes(
  rawItems: ProformaLineInput[],
  sellerStateCode: string,
  buyerStateCode: string
): ComputedProformaTotals {
  const isIntraState =
    sellerStateCode.trim() !== "" &&
    sellerStateCode.trim() === buyerStateCode.trim();

  const items: ComputedProformaLine[] = rawItems.map((item) => {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const price = Math.max(0, Number(item.unit_price) || 0);
    const discountPct = Math.min(100, Math.max(0, Number(item.discount_percent) || 0));
    const taxRate = Math.max(0, Number(item.tax_rate) || 0);

    const gross = qty * price;
    const discountAmt = gross * (discountPct / 100);
    const taxable_amount = round2(gross - discountAmt);

    let cgst_amount = 0;
    let sgst_amount = 0;
    let igst_amount = 0;

    if (isIntraState) {
      const halfTax = round2(taxable_amount * (taxRate / 200));
      cgst_amount = halfTax;
      sgst_amount = halfTax;
    } else {
      igst_amount = round2(taxable_amount * (taxRate / 100));
    }

    const line_total = round2(
      taxable_amount + cgst_amount + sgst_amount + igst_amount
    );

    return {
      ...item,
      quantity: qty,
      unit_price: price,
      discount_percent: discountPct,
      tax_rate: taxRate,
      taxable_amount,
      cgst_amount,
      sgst_amount,
      igst_amount,
      line_total,
    };
  });

  const subtotal = round2(items.reduce((s, i) => s + i.taxable_amount, 0));
  const cgst_total = round2(items.reduce((s, i) => s + i.cgst_amount, 0));
  const sgst_total = round2(items.reduce((s, i) => s + i.sgst_amount, 0));
  const igst_total = round2(items.reduce((s, i) => s + i.igst_amount, 0));

  const rawGrand = round2(subtotal + cgst_total + sgst_total + igst_total);
  const grand_total = Math.round(rawGrand);
  const round_off = round2(grand_total - rawGrand);

  return {
    is_intra_state: isIntraState,
    items,
    subtotal,
    cgst_total,
    sgst_total,
    igst_total,
    round_off,
    grand_total,
  };
}

export function getCurrentIndianFinancialYear(date = new Date()): string {
  const month = date.getMonth() + 1; // 1..12
  const year = date.getFullYear();
  const startYear = month >= 4 ? year : year - 1;
  const endShort = String((startYear + 1) % 100).padStart(2, "0");
  return `${startYear}-${endShort}`;
}

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];
const TENS = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
];

function twoDigitWords(n: number): string {
  if (n === 0) return "";
  if (n < 20) return ONES[n];
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? " " + ONES[n % 10] : ""}`.trim();
}

function integerToIndianWords(num: number): string {
  if (num === 0) return "Zero";
  let n = Math.floor(num);
  const parts: string[] = [];

  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  if (crore > 0) parts.push(`${integerToIndianWords(crore)} Crore`);

  const lakh = Math.floor(n / 100000);
  n %= 100000;
  if (lakh > 0) parts.push(`${twoDigitWords(lakh)} Lakh`);

  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (thousand > 0) parts.push(`${twoDigitWords(thousand)} Thousand`);

  const hundred = Math.floor(n / 100);
  n %= 100;
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`);

  if (n > 0) parts.push(twoDigitWords(n));

  return parts.join(" ").trim();
}

export function amountInWordsINR(amount: number | string | null | undefined): string {
  const num = round2(Math.max(0, Number(amount ?? 0) || 0));
  const rupees = Math.floor(num);
  const paise = Math.round((num - rupees) * 100);

  const rupeeWords = `Indian Rupees ${integerToIndianWords(rupees)}`;
  if (paise > 0) {
    return `${rupeeWords} and ${twoDigitWords(paise)} Paise Only`;
  }
  return `${rupeeWords} Only`;
}
