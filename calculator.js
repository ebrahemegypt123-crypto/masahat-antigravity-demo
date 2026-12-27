/**
 * دوال الحاسبة المالية الموحدة — مساحة العقار
 * الثوابت المعتمدة:
 * - استقطاع 45% من الدخل الشهري
 * - مقدم 10%
 * - مدة التمويل 25 سنة (300 شهر)
 * - ربح 5.5% مرابحة سنوية
 */

const FINANCING_CONFIG = Object.freeze({
  deductionRate: 0.45,
  downPaymentRate: 0.10,
  termYears: 25,
  termMonths: 25 * 12,
  profitRate: 0.055,
});

/**
 * حساب أقصى قسط شهري من الدخل الشهري (45% من الدخل)
 */
function calcMaxInstallment(monthlyIncome) {
  const income = Math.max(0, Number(monthlyIncome) || 0);
  return income * FINANCING_CONFIG.deductionRate;
}

/**
 * حساب أقصى مبلغ تمويل من القسط الشهري والمدة ونسبة الربح
 */
function calcMaxLoanFromInstallment(maxInstallment) {
  const { termMonths, termYears, profitRate } = FINANCING_CONFIG;
  const totalFactor = 1 + profitRate * termYears; // 2.375
  return (maxInstallment * termMonths) / totalFactor;
}

/**
 * حساب قدرة الشراء الكلية (السعر الأقصى للعقار) من الدخل الشهري
 * باستخدام أقصى قسط والمقدم والمدة والربح
 */
function calcPurchasePower(monthlyIncome) {
  const maxInstallment = calcMaxInstallment(monthlyIncome);
  const maxLoan = calcMaxLoanFromInstallment(maxInstallment);
  const loanShare = 1 - FINANCING_CONFIG.downPaymentRate; // 0.90
  return Math.round(maxLoan / loanShare);
}

/**
 * حساب القسط الشهري التقديري لعقار بسعر معين (بعد خصم المقدم 10%)
 */
function calcEstimatedInstallment(price) {
  const cleanPrice = Math.max(0, Number(price) || 0);
  const { downPaymentRate, termMonths, termYears, profitRate } = FINANCING_CONFIG;
  const loanAmount = cleanPrice * (1 - downPaymentRate);
  const totalRepayable = loanAmount * (1 + profitRate * termYears);
  return Math.round(totalRepayable / termMonths);
}

/**
 * حساب تفاصيل القدرة الشرائية والمقدم الناقص لعقار معين بناءً على الدخل الشهري
 */
function calcAffordabilityDetails(price, monthlyIncome) {
  const cleanPrice = Math.max(0, Number(price) || 0);
  const maxInstallment = Math.round(calcMaxInstallment(monthlyIncome));
  const maxLoan = calcMaxLoanFromInstallment(calcMaxInstallment(monthlyIncome));
  const purchasePower = calcPurchasePower(monthlyIncome);
  const estimatedInstallment = calcEstimatedInstallment(cleanPrice);

  const standardDownPayment = Math.round(cleanPrice * FINANCING_CONFIG.downPaymentRate);
  const loanNeeded = cleanPrice * (1 - FINANCING_CONFIG.downPaymentRate);
  const isAffordable = cleanPrice <= purchasePower;

  // المبلغ الناقص في المقدم لتغطية الفارق بين التمويل المطلوب وأقصى تمويل متاح
  const shortfall = isAffordable ? 0 : Math.max(0, Math.round(loanNeeded - maxLoan));
  const totalRequiredDownPayment = standardDownPayment + shortfall;

  return {
    isAffordable,
    purchasePower,
    maxInstallment,
    estimatedInstallment,
    standardDownPayment,
    shortfall,
    totalRequiredDownPayment,
  };
}

function formatSAR(amount) {
  return new Intl.NumberFormat('en-US').format(Math.round(amount)) + ' ر.س';
}

function formatNumber(num) {
  return new Intl.NumberFormat('en-US').format(Math.round(num));
}

