import { createRouter, createWebHistory } from "vue-router";
import ArchitecturePage from "./pages/ArchitecturePage.vue";
import EvidencePage from "./pages/EvidencePage.vue";
import HomePage from "./pages/HomePage.vue";
import ProgressPage from "./pages/ProgressPage.vue";
import RunPage from "./pages/RunPage.vue";

const router = createRouter({
  history: createWebHistory(),
  scrollBehavior: () => ({ top: 0 }),
  routes: [
    { path: "/", name: "home", component: HomePage, meta: { title: "Orbit — a budget an agent cannot break" } },
    { path: "/architecture", name: "architecture", component: ArchitecturePage, meta: { title: "Architecture — Orbit" } },
    { path: "/run", name: "run", component: RunPage, meta: { title: "Run — Orbit" } },
    { path: "/evidence", name: "evidence", component: EvidencePage, meta: { title: "Evidence — Orbit" } },
    { path: "/progress", name: "progress", component: ProgressPage, meta: { title: "Build log — Orbit" } },
    { path: "/:pathMatch(.*)*", redirect: "/" },
  ],
});

router.afterEach((to) => {
  document.title = (to.meta.title as string | undefined) ?? "Orbit";
});

export default router;
