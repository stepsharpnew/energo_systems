<template>
  <div ref="fields" class="lead-applicant" :class="{ 'lead-applicant--dark': dark }">
    <label class="lead-applicant__field">
      <span class="lead-applicant__label">Email <span class="lead-applicant__hint">Рекомендуем указать</span></span>
      <input v-model.trim="email" name="email" type="email" autocomplete="email" maxlength="254"
        :pattern="leadEmailPattern.source" spellcheck="false" placeholder="name@company.ru">
    </label>
    <label class="lead-applicant__field">
      <span class="lead-applicant__label">Кто подаёт заявку</span>
      <select v-model="applicantType" name="applicantType" @change="inn = ''">
        <option value="individual">Физическое лицо</option>
        <option value="entrepreneur">ИП</option>
        <option value="company">Юридическое лицо</option>
      </select>
    </label>
    <label v-if="innLength" class="lead-applicant__field lead-applicant__field--inn">
      <span class="lead-applicant__label">ИНН <span class="lead-applicant__hint">{{ innLength }} цифр · обязательно</span></span>
      <input v-model="inn" name="inn" type="text" inputmode="numeric" :maxlength="innLength"
        :pattern="`[0-9]{${innLength}}`" required>
    </label>
  </div>
</template>

<script setup>
import { applicantInnLength, emptyLeadApplicant, leadEmailPattern } from '~/utils/leadApplicant.js'

defineProps({ dark: Boolean })
const email = defineModel('email', { type: String, default: '' })
const applicantType = defineModel('applicantType', { type: String, default: 'individual' })
const inn = defineModel('inn', { type: String, default: '' })
const innLength = computed(() => applicantInnLength(applicantType.value))
const fields = ref(null)
let form

function reset() {
  const defaults = emptyLeadApplicant()
  email.value = defaults.email
  applicantType.value = defaults.applicantType
  inn.value = defaults.inn
}

onMounted(() => {
  form = fields.value?.closest('form')
  form?.addEventListener('reset', reset)
})
onBeforeUnmount(() => form?.removeEventListener('reset', reset))
</script>

<style scoped>
.lead-applicant {
  --lead-ink: #23252a;
  --lead-muted: #626970;
  --lead-line: #d9dfe3;
  --lead-surface: #fff;
  --lead-accent: #b86a00;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-column: 1 / -1;
  gap: 12px 16px;
  min-width: 0;
  width: 100%;
  color: var(--lead-ink);
}
.lead-applicant--dark {
  --lead-ink: #f1f5f9;
  --lead-muted: #b0b9c9;
  --lead-line: #485164;
  --lead-surface: #202a3d;
  --lead-accent: #ff9a72;
  color-scheme: dark;
}
.lead-applicant[hidden] { display: none; }
.lead-applicant__field { display: grid; align-content: start; gap: 7px; min-width: 0; }
.lead-applicant__field--inn { grid-column: 2; }
.lead-applicant__label { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; font-size: 13px; font-weight: 600; line-height: 1.5; }
.lead-applicant__hint { color: var(--lead-muted); font-size: 11px; font-weight: 400; }
.lead-applicant :is(input, select) {
  display: block;
  width: 100%;
  min-width: 0;
  min-height: 44px;
  padding: 10px 12px;
  border: 1px solid var(--lead-line);
  border-radius: 10px;
  background: var(--lead-surface);
  color: var(--lead-ink);
  font: inherit;
  font-size: 14px;
  line-height: 1.5;
}
.lead-applicant select { appearance: auto; cursor: pointer; }
.lead-applicant input::placeholder { color: var(--lead-muted); opacity: 1; }
.lead-applicant :is(input, select):focus-visible { outline: 2px solid var(--lead-accent); outline-offset: 3px; }
@media (max-width: 700px) {
  .lead-applicant { grid-template-columns: minmax(0, 1fr); }
  .lead-applicant__field--inn { grid-column: 1; }
}
</style>
