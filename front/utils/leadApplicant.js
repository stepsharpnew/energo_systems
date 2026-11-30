export const LEAD_CONSENT_VERSION = '2026-11-30'
export const leadEmailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const emptyLeadApplicant = () => ({ applicantType: 'individual', email: '', inn: '' })

export function applicantInnLength(applicantType) {
  if (applicantType === 'entrepreneur') return 12
  if (applicantType === 'company') return 10
  return 0
}

export function leadApplicantError({ applicantType, email, inn }) {
  const address = email.trim()
  if (address && (address.length > 254 || !leadEmailPattern.test(address))) {
    return 'Проверьте адрес электронной почты.'
  }
  const length = applicantInnLength(applicantType)
  if (length && (inn.length !== length || !/^\d+$/.test(inn))) {
    return `Укажите ИНН из ${length} цифр.`
  }
  return ''
}

export function getLeadApplicant({ applicantType, email, inn }) {
  return {
    applicantType,
    email: email.trim() || undefined,
    inn: applicantInnLength(applicantType) ? inn : undefined,
  }
}

export function readLeadApplicant(form) {
  return {
    applicantType: form.elements.applicantType.value,
    email: form.elements.email.value,
    inn: form.elements.inn?.value || '',
  }
}
