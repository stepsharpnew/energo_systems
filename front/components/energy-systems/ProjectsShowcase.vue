<template>
  <section
    id="projects"
    ref="projectsSection"
    class="projects-showcase"
    :class="{ 'projects-full': full }"
    aria-labelledby="projects-title"
  >
    <div class="projects-header">
      <template v-if="full">
        <h1 id="projects-title">Портфолио</h1>
        <p>Выполненные работы по электроснабжению, инженерным сетям и подключению объектов.</p>
      </template>
      <template v-else>
        <h2 id="projects-title">Выполненные проекты</h2>
        <NuxtLink class="projects-link" to="/portfolio">Смотреть все проекты <span aria-hidden="true">→</span></NuxtLink>
      </template>
    </div>
    <div class="projects-grid">
      <article
        v-for="project in projects"
        :key="project.id"
        :id="full ? project.id : undefined"
        class="project-card"
        :class="{ 'project-with-cover': project.image }"
      >
        <img
          v-if="project.image"
          class="project-cover"
          v-bind="imageAttrs(project.image, { sizes: '(max-width: 620px) 100vw, (max-width: 1199px) 50vw, 25vw', width: 800 })"
          alt=""
          loading="lazy"
        />
        <div class="project-meta">
          <span class="project-client">{{ project.client }}</span>
          <h2 v-if="full" class="project-name">{{ project.name }}</h2>
          <h3 v-else class="project-name">
            <NuxtLink :to="{ path: '/portfolio', hash: `#${project.id}` }">{{ project.name }}</NuxtLink>
          </h3>
          <p v-if="full" class="project-description">{{ project.description }}</p>
          <p class="project-location">
            {{ project.address }}
            <span v-if="full && project.period" class="project-period">{{ project.period }}</span>
          </p>
        </div>
      </article>
    </div>
  </section>
</template>

<script setup>
import { revealOnVisible } from '~/utils/revealOnVisible.js'
import { imageAttrs } from '~/utils/responsiveImage.js'
import '~/assets/styles/progressive-reveal.css'
const props = defineProps({ projects: { type: Array, required: true }, full: Boolean })
const projectsSection = ref(null)
let stopReveals
onMounted(() => {
  if (!props.full) stopReveals = revealOnVisible(projectsSection.value, '.project-card')
})
onBeforeUnmount(() => stopReveals?.())
</script>

<style scoped>
.projects-showcase {
  padding: clamp(50px, 7vw, 100px) 0;
}

.projects-header {
  text-align: center;
  margin-bottom: clamp(32px, 5vw, 60px);
  margin-top: clamp(20px, 4vw, 40px);
}

.projects-header :is(h1, h2) {
  font-size: clamp(30px, 4.5vw, 44px);
  line-height: 1.1;
  margin: 0 0 12px;
  color: #0f172a;
}

.projects-header p {
  margin: 0;
  color: #465871;
  font-size: clamp(16px, 2vw, 18px);
}

.projects-link {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: 44px;
  color: #a4310e;
  font-weight: 700;
  text-underline-offset: 4px;
}

.projects-link:focus-visible,
.project-name a:focus-visible {
  outline: 3px solid #a4310e;
  outline-offset: 4px;
}

.projects-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: clamp(18px, 3vw, 28px);
}

@media (min-width: 621px) {
  .projects-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 1200px) {
  .projects-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.project-card {
  background: rgba(255, 255, 255, 0.9);
  border-radius: 24px;
  box-shadow: 0 18px 40px rgba(15, 23, 42, 0.12);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.project-cover {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 4 / 3;
  object-fit: cover;
  flex-shrink: 0;
}

.project-meta {
  padding: clamp(16px, 2.5vw, 24px);
  display: flex;
  flex-direction: column;
  gap: clamp(6px, 1vw, 10px);
  flex: 1;
  overflow-wrap: anywhere;
}

.project-client {
  font-size: clamp(11px, 1.5vw, 13px);
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #a4310e;
  line-height: 1.4;
}

.project-name {
  font-size: 17px;
  margin: 0;
  color: #0f172a;
  font-weight: 700;
  line-height: 1.35;
}

.project-name a {
  color: inherit;
  text-decoration-color: #a4310e;
  text-underline-offset: 3px;
}

.project-description,
.project-location {
  margin: 0;
  color: #465871;
  font-size: 14px;
  line-height: 1.5;
}

.project-location {
  margin-top: auto;
}

.project-period {
  display: block;
  margin-top: 4px;
}

.projects-full {
  width: min(100% - clamp(32px, 6vw, 72px), 1280px);
  margin-inline: auto;
  padding-block: clamp(36px, 6vw, 80px);
}

.projects-full .projects-header {
  margin-top: 0;
  padding-left: clamp(16px, 3vw, 32px);
  border-left: 4px solid #c94218;
  text-align: left;
}

.projects-full :is(h1, h2) {
  font-family: Manrope, Arial, sans-serif;
}

.projects-full h1 {
  font-size: clamp(36px, 6vw, 68px);
  font-weight: 800;
  letter-spacing: -0.035em;
}

.projects-full .project-card {
  background: #fff;
  border: 1px solid #d8e4ed;
  border-radius: 12px;
  box-shadow: none;
  scroll-margin-top: 70px;
}

.projects-full .project-card:not(.project-with-cover) {
  border-top: 3px solid #c94218;
}

.projects-full .project-location {
  padding-top: 10px;
  border-top: 1px solid #d8e4ed;
}

@media (max-width: 992px) {
  .projects-full .project-card {
    scroll-margin-top: 12px;
  }
}
</style>
