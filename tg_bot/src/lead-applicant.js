const LEAD_APPLICANT_TYPES = new Map([
  ["individual", { label: "Физическое лицо" }],
  ["entrepreneur", { label: "Индивидуальный предприниматель", innLength: 12 }],
  ["company", { label: "Юридическое лицо", innLength: 10 }],
]);

module.exports = { LEAD_APPLICANT_TYPES };
