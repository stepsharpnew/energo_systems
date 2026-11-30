<template>
  <div class="portfolio-page">
    <a class="skip-link" href="#main-content">Перейти к содержанию</a>
    <Header @open-contact-modal="openContactModal" />
    <Navigation :nav-items="navItems" />

    <main id="main-content" tabindex="-1">
      <ProjectsShowcase :projects="portfolioProjects" full />
    </main>

    <Teleport to="body">
      <ContactModal
        v-if="contactModalRequested"
        :show="showContactModal"
        :services="servicesDetailData"
        @close="showContactModal = false"
      />
    </Teleport>
    <Footer />
  </div>
</template>

<script setup>
import { defineAsyncComponent, ref } from 'vue'
import Footer from '~/components/energy-systems/Footer.vue'
import Header from '~/components/energy-systems/Header.vue'
import Navigation from '~/components/energy-systems/Navigation.vue'
import ProjectsShowcase from '~/components/energy-systems/ProjectsShowcase.vue'
import { portfolioProjects } from '~/assets/data/portfolioProjects.js'
import { servicesDetailData } from '~/assets/data/servicesDetail.js'
import { createPageSeo } from '~/utils/pageSeo.js'
import '~/assets/styles/landing-fonts.css'

const ContactModal = defineAsyncComponent(() => import('~/components/energy-systems/ContactModal.vue'))
const contactModalRequested = ref(false)
const showContactModal = ref(false)

function openContactModal() {
  contactModalRequested.value = true
  showContactModal.value = true
}

const navItems = [
  { key: 'home', label: 'Главная', href: '/' },
  { key: 'services', label: 'Услуги', href: '/services' },
  { key: 'equipment', label: 'Оборудование', href: '/equipment' },
  { key: 'about', label: 'О нас', href: '/#about' },
  { key: 'projects', label: 'Портфолио', href: '/portfolio', featured: true },
  { key: 'clients', label: 'Клиенты', href: '/#clients' },
  { key: 'certificates', label: 'Документы', href: '/#certificates' },
  { key: 'contact', label: 'Контакты', href: '/#contact' },
]

useHead(createPageSeo({
  path: '/portfolio',
  title: 'Портфолио выполненных проектов | Энергосистемы',
  description: 'Реализованные проекты компании «Энергосистемы»: электромонтаж, инженерные сети, технологическое присоединение и электроснабжение объектов.',
  image: '/img/projects/project-5.webp',
  imageAlt: 'Транспортная развязка на М-10 из портфолио Энергосистем',
}))
</script>

<style scoped>
.portfolio-page main {
  background: #f6f8fb;
  scroll-margin-top: 70px;
}

.skip-link {
  position: fixed;
  inset: -80px auto auto 16px;
  z-index: 100;
  padding: 12px 18px;
  border-radius: 8px;
  color: #fff;
  background: #102234;
  text-decoration: none;
}

.skip-link:focus {
  top: 12px;
  outline: 3px solid #f7aa33;
}
</style>
